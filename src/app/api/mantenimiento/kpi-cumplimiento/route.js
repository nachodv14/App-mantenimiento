import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables, ensureRecurrentSchedules } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const tipo = (searchParams.get('tipo') || 'AUTONOMO').toUpperCase();
    const planta = searchParams.get('planta');
    const mes = parseInt(searchParams.get('mes') || (new Date().getMonth() + 1), 10);
    const anio = parseInt(searchParams.get('anio') || new Date().getFullYear(), 10);
    const sector = searchParams.get('sector') || 'TODOS'; // 'TODOS' | 'PLANTA' | 'COMERCIO'

    // Códigos de máquinas comerciales para SL1 y SL2
    const COMERCIO_CODES_SL1 = ['R39', 'R40', 'R43', 'R44', 'S09', 'S14'];
    const COMERCIO_CODES_SL2 = ['P12', 'Q03', 'Q07', 'G09', 'X103', 'X30', 'X53', 'X58', 'X54'];

    // Asegurar que las reglas recurrentes estén instanciadas para el cálculo de KPIs
    await ensureRecurrentSchedules(planta, anio, mes, tipo);

    let sqlQuery = `
      SELECT 
        COUNT(DISTINCT p.id_programacion) as total_equipos,
        SUM(CASE WHEN d.estado_programado = 1 THEN 1 ELSE 0 END) as total_programadas,
        SUM(CASE WHEN d.estado_programado = 1 AND e.estado_cumplimiento = 1 AND (e.es_reprogramado = 0 OR e.es_reprogramado IS NULL) THEN 1 ELSE 0 END) as total_cumplidas,
        SUM(CASE WHEN d.estado_programado = 1 AND e.es_reprogramado = 1 THEN 1 ELSE 0 END) as total_reprogramadas,
        SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 THEN 1 ELSE 0 END) as total_postergadas,
        SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Carencia de personal' THEN 1 ELSE 0 END) as postergadas_carencia_personal,
        SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Necesidad productiva' THEN 1 ELSE 0 END) as postergadas_necesidad_productiva,
        SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Maquina sin uso' THEN 1 ELSE 0 END) as postergadas_maquina_sin_uso
      FROM mto_programacion_mes p
      JOIN mto_detalles_programacion_semanal d ON p.id_programacion = d.id_programacion
      LEFT JOIN mto_registro_ejecucion e ON d.id_detalle = e.id_detalle
      WHERE p.tipo_mantenimiento = $1
        AND p.anio = $2
        AND p.mes = $3
    `;

    const params = [tipo, anio, mes];
    let pIndex = 4;

    if (planta && planta !== 'Todas') {
      sqlQuery += ` AND p.ubicacion_planta = $${pIndex}`;
      params.push(planta);
      pIndex++;

      // Filtro de Comercio vs Planta Industrial para SL1 y SL2
      if (planta === 'SL1') {
        const inCodes = COMERCIO_CODES_SL1.map(c => `'${c}'`).join(',');
        const likeCodes = COMERCIO_CODES_SL1.map(c => `UPPER(p.nombre_equipo) LIKE '%${c}%'`).join(' OR ');
        const notLikeCodes = COMERCIO_CODES_SL1.map(c => `UPPER(p.nombre_equipo) NOT LIKE '%${c}%'`).join(' AND ');

        if (sector === 'PLANTA') {
          sqlQuery += ` AND (UPPER(p.codigo_equipo) NOT IN (${inCodes}) AND ${notLikeCodes})`;
        } else if (sector === 'COMERCIO') {
          sqlQuery += ` AND (UPPER(p.codigo_equipo) IN (${inCodes}) OR ${likeCodes})`;
        }
      } else if (planta === 'SL2') {
        const inCodes = COMERCIO_CODES_SL2.map(c => `'${c}'`).join(',');
        const likeCodes = COMERCIO_CODES_SL2.map(c => `UPPER(p.nombre_equipo) LIKE '%${c}%'`).join(' OR ');
        const notLikeCodes = COMERCIO_CODES_SL2.map(c => `UPPER(p.nombre_equipo) NOT LIKE '%${c}%'`).join(' AND ');

        if (sector === 'PLANTA') {
          sqlQuery += ` AND (UPPER(p.codigo_equipo) NOT IN (${inCodes}) AND ${notLikeCodes})`;
        } else if (sector === 'COMERCIO') {
          sqlQuery += ` AND (UPPER(p.codigo_equipo) IN (${inCodes}) OR ${likeCodes})`;
        }
      }
    }

    const res = await query(sqlQuery, params);
    const row = res.rows[0] || {};

    const total_equipos = parseInt(row.total_equipos || 0, 10);
    const total_programadas = parseInt(row.total_programadas || 0, 10);
    const total_cumplidas = parseInt(row.total_cumplidas || 0, 10);
    const total_reprogramadas = parseInt(row.total_reprogramadas || 0, 10);
    const total_postergadas = parseInt(row.total_postergadas || 0, 10);

    const postergadas_carencia_personal = parseInt(row.postergadas_carencia_personal || 0, 10);
    const postergadas_necesidad_productiva = parseInt(row.postergadas_necesidad_productiva || 0, 10);
    const postergadas_maquina_sin_uso = parseInt(row.postergadas_maquina_sin_uso || 0, 10);

    const porcentaje_cumplimiento = total_programadas > 0
      ? Math.round((total_cumplidas / total_programadas) * 100)
      : 0;

    const porcentaje_reprogramado = total_programadas > 0
      ? Math.round((total_reprogramadas / total_programadas) * 100)
      : 0;

    const porcentaje_postergado = total_programadas > 0
      ? Math.round((total_postergadas / total_programadas) * 100)
      : 0;

    // Preventivos: 100% verde, si es < 100% rojo. Autónomos: >= 90% verde.
    const umbral_verde = tipo === 'PREVENTIVO' ? 100 : 90;
    const es_exitoso = porcentaje_cumplimiento >= umbral_verde;
    const estado_color = es_exitoso ? 'verde' : 'rojo';

    // Indicador de reprogramados: < 25% verde, >= 25% rojo
    const estado_reprogramado = porcentaje_reprogramado < 25 ? 'verde' : 'rojo';

    // Desglose de motivos de postergación
    const desglose_postergados = [
      { motivo: 'Carencia de personal', cantidad: postergadas_carencia_personal },
      { motivo: 'Necesidad productiva', cantidad: postergadas_necesidad_productiva },
      { motivo: 'Maquina sin uso', cantidad: postergadas_maquina_sin_uso }
    ];

    return NextResponse.json({
      success: true,
      tipo,
      anio,
      mes,
      planta: planta || 'Todas',
      kpis: {
        total_equipos,
        total_programadas,
        total_cumplidas,
        total_reprogramadas,
        total_postergadas,
        porcentaje_cumplimiento,
        porcentaje_reprogramado,
        porcentaje_postergado,
        desglose_postergados,
        umbral_verde,
        estado_color,
        estado_reprogramado
      }
    });

  } catch (error) {
    console.error('Error al calcular KPI cumplimiento:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
