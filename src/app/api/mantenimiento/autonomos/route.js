import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables, ensureRecurrentSchedules } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const planta = searchParams.get('planta');
    const mes = parseInt(searchParams.get('mes') || (new Date().getMonth() + 1), 10);
    const anio = parseInt(searchParams.get('anio') || new Date().getFullYear(), 10);
    const frecuencia = searchParams.get('frecuencia');
    const sector = searchParams.get('sector') || 'TODOS'; // 'TODOS' | 'PLANTA' | 'COMERCIO'

    // Códigos de máquinas comerciales para SL1 y SL2
    const COMERCIO_CODES_SL1 = ['R39', 'R40', 'R43', 'R44', 'S09', 'S14'];
    const COMERCIO_CODES_SL2 = ['P12', 'Q03', 'Q07', 'G09', 'X103', 'X30', 'X53', 'X58', 'X54'];

    // Asegurar que las reglas recurrentes ('Programadas para siempre') estén instanciadas en este mes
    await ensureRecurrentSchedules(planta, anio, mes, 'AUTONOMO');

    let sqlQuery = `
      SELECT 
        p.id_programacion,
        p.tipo_mantenimiento,
        p.id_equipo,
        p.codigo_equipo,
        p.nombre_equipo,
        p.ubicacion_planta,
        p.anio,
        p.mes,
        p.frecuencia,
        p.id_regla_recurrente,
        d.id_detalle,
        d.semana_numero,
        d.rango_fechas_semana,
        d.estado_programado,
        e.id_ejecucion,
        e.estado_cumplimiento,
        FORMAT(e.fecha_ejecucion_real, 'yyyy-MM-dd') as fecha_ejecucion_real,
        e.es_reprogramado,
        FORMAT(e.fecha_reprogramada, 'yyyy-MM-dd') as fecha_reprogramada,
        e.es_postergado,
        e.motivo_postergacion,
        e.observaciones,
        e.id_rpmto001_asociado,
        e.usuario_registro,
        cat.nro_registro as nro_registro_db
      FROM mto_programacion_mes p
      JOIN mto_detalles_programacion_semanal d ON p.id_programacion = d.id_programacion
      LEFT JOIN mto_registro_ejecucion e ON d.id_detalle = e.id_detalle
      OUTER APPLY (
        SELECT TOP 1 nro_registro
        FROM mto_programas_catalogo c
        WHERE c.activo = 1
          AND UPPER(c.tipo_mantenimiento) = 'AUTONOMO'
          AND (
            UPPER(LTRIM(RTRIM(c.codigo_maquina))) = UPPER(LTRIM(RTRIM(p.codigo_equipo)))
            OR UPPER(LTRIM(RTRIM(c.codigo_maquina))) = UPPER(LTRIM(RTRIM(LEFT(p.nombre_equipo, CHARINDEX(' ', p.nombre_equipo + ' ') - 1))))
          )
          AND UPPER(LTRIM(RTRIM(c.frecuencia))) = UPPER(LTRIM(RTRIM(p.frecuencia)))
      ) cat
      WHERE p.tipo_mantenimiento = 'AUTONOMO'
        AND p.anio = $1
        AND p.mes = $2
    `;

    const params = [anio, mes];
    let pIndex = 3;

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

    if (frecuencia && frecuencia !== 'TODAS') {
      sqlQuery += ` AND p.frecuencia = $${pIndex}`;
      params.push(frecuencia);
      pIndex++;
    }

    sqlQuery += ` ORDER BY p.ubicacion_planta, p.nombre_equipo, d.semana_numero ASC`;

    const result = await query(sqlQuery, params);

    // Agrupar por id_programacion
    const map = new Map();

    result.rows.forEach(row => {
      if (!map.has(row.id_programacion)) {
        map.set(row.id_programacion, {
          id_programacion: row.id_programacion,
          tipo_mantenimiento: row.tipo_mantenimiento,
          id_equipo: row.id_equipo,
          codigo_equipo: row.codigo_equipo,
          nombre_equipo: row.nombre_equipo,
          ubicacion_planta: row.ubicacion_planta,
          anio: row.anio,
          mes: row.mes,
          frecuencia: row.frecuencia,
          id_regla_recurrente: row.id_regla_recurrente,
          nro_registro_db: row.nro_registro_db || null,
          semanas: [],
          semanas_programadas: 0,
          semanas_cumplidas: 0,
          porcentaje_cumplimiento: 0
        });
      }

      const prog = map.get(row.id_programacion);
      const programada = row.estado_programado === 1 || row.estado_programado === true;
      const cumplida = (row.estado_cumplimiento === 1) && programada;

      if (programada) {
        prog.semanas_programadas += 1;
        if (cumplida) {
          prog.semanas_cumplidas += 1;
        }
      }

      prog.semanas.push({
        id_detalle: row.id_detalle,
        semana_numero: row.semana_numero,
        rango_fechas_semana: row.rango_fechas_semana,
        estado_programado: programada ? 1 : 0,
        id_ejecucion: row.id_ejecucion,
        estado_cumplimiento: row.estado_cumplimiento || 0,
        fecha_ejecucion_real: row.fecha_ejecucion_real,
        es_reprogramado: row.es_reprogramado ? 1 : 0,
        fecha_reprogramada: row.fecha_reprogramada,
        es_postergado: row.es_postergado ? 1 : 0,
        motivo_postergacion: row.motivo_postergacion || null,
        observaciones: row.observaciones || '',
        id_rpmto001_asociado: row.id_rpmto001_asociado,
        usuario_registro: row.usuario_registro
      });
    });

    const data = Array.from(map.values()).map(prog => {
      prog.porcentaje_cumplimiento = prog.semanas_programadas > 0
        ? Math.round((prog.semanas_cumplidas / prog.semanas_programadas) * 100)
        : 0;
      return prog;
    });

    return NextResponse.json({ success: true, data });

  } catch (error) {
    console.error('Error al obtener autónomos:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
