import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

// Códigos base de equipos con horómetro acordados por planta
const HOROMETRO_EQUIPOS_CONFIG = {
  CBA: ['S02', 'S03', 'S04', 'S15', 'S17', 'T01', 'P01', 'P03'],
  SL1: ['S09', 'S14', 'S16', 'SA02', 'AU01', 'SEC02', 'P09', 'P08', 'AGUA CRUDA'],
  SL2: ['S08', 'S10', 'S17', 'SA04', 'SEC03', 'P05', 'P06'],
  RAM: ['S05', 'S06', 'S07', 'T02', 'SEC01', 'P04'],
  PIL: ['S11', 'T03'],
  PY:  ['S13', 'P13', 'FUS01', 'SEC03'],
  RIV: ['S12', 'P11']
};

/**
 * Normaliza y formatea la descripción del origen/tipo de mantenimiento
 * Ej: "Checklist 250 HS", "Checklist 1000 HS", "Checklist Semanal", "Service 250 HS", "Carga Manual"
 */
function formatearOrigenTipo(rawNature, tipoMtoRealizado, esReset, fuente) {
  if (esReset || tipoMtoRealizado) {
    return tipoMtoRealizado ? `🔧 ${tipoMtoRealizado}` : '🔧 Mantenimiento / Service';
  }

  if (fuente === 'MANUAL') return '✋ Carga Manual';

  const str = (rawNature || '').toUpperCase();

  if (str.includes('1000') || str.includes('1000HS')) return '📋 Checklist 1000 HS';
  if (str.includes('250') || str.includes('250HS')) return '📋 Checklist 250 HS';
  if (str.includes('8000') || str.includes('8000HS')) return '📋 Checklist 8000 HS';
  if (str.includes('3000') || str.includes('3000HS')) return '📋 Checklist 3000 HS';
  if (str.includes('2000') || str.includes('2000HS')) return '📋 Checklist 2000 HS';
  if (str.includes('400') || str.includes('400HS')) return '📋 Checklist 400 HS';
  if (str.includes('200') || str.includes('200HS')) return '📋 Checklist 200 HS';
  if (str.includes('SEMANAL')) return '📋 Checklist Semanal';
  if (str.includes('DIARIO')) return '📋 Checklist Diario';
  if (str.includes('QUINCENAL')) return '📋 Checklist Quincenal';
  if (str.includes('MENSUAL')) return '📋 Checklist Mensual';
  if (str.includes('SEMESTRAL')) return '📋 Checklist Semestral';
  if (str.includes('ANUAL')) return '📋 Checklist Anual';

  return rawNature ? `📋 ${rawNature}` : '📋 Checklist';
}

/**
 * GET /api/mantenimiento/horometros?planta=RAM
 */
export async function GET(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const planta = searchParams.get('planta') || 'Todas';

    // 1. Obtener todas las máquinas activas
    let machQuery = `
      SELECT id, name, plant, is_active, sector
      FROM machines
      WHERE is_active = 1
    `;
    const machParams = [];
    if (planta && planta !== 'Todas') {
      machQuery += ` AND plant = $1`;
      machParams.push(planta);
    }
    machQuery += ` ORDER BY plant, name ASC`;

    const machRes = await query(machQuery, machParams);

    // Asegurar tabla mto_horometro_equipos y poblarla desde HOROMETRO_EQUIPOS_CONFIG si está vacía
    await query(`
      IF OBJECT_ID('mto_horometro_equipos', 'U') IS NULL
      CREATE TABLE mto_horometro_equipos (
        machine_id UNIQUEIDENTIFIER PRIMARY KEY,
        activo BIT NOT NULL DEFAULT 1,
        fecha_creacion DATETIME DEFAULT GETDATE()
      )
    `);

    const countEquiposRes = await query(`SELECT COUNT(*) as cnt FROM mto_horometro_equipos`);
    if ((countEquiposRes.rows[0]?.cnt || 0) === 0) {
      const allActiveMach = await query(`SELECT id, name, plant FROM machines WHERE is_active = 1`);
      for (const m of allActiveMach.rows) {
        const pConfig = HOROMETRO_EQUIPOS_CONFIG[m.plant] || [];
        const mNameUpper = (m.name || '').toUpperCase();
        const matches = pConfig.some(code => {
          const cUpper = code.toUpperCase();
          return (
            mNameUpper.startsWith(cUpper + ' ') ||
            mNameUpper === cUpper ||
            mNameUpper.includes(' ' + cUpper + ' ') ||
            mNameUpper.includes(cUpper)
          );
        });
        if (matches) {
          await query(
            `IF NOT EXISTS (SELECT 1 FROM mto_horometro_equipos WHERE machine_id = $1)
             INSERT INTO mto_horometro_equipos (machine_id, activo) VALUES ($1, 1)`,
            [m.id]
          );
        }
      }
    }

    const activeEquiposRes = await query(`SELECT machine_id FROM mto_horometro_equipos WHERE activo = 1`);
    const activeEquiposSet = new Set(activeEquiposRes.rows.map(r => r.machine_id));

    // 2. Filtrar únicamente aquellas máquinas configuradas con horómetro
    const relevantMachines = machRes.rows.filter(m => activeEquiposSet.has(m.id));
    const availableMachines = machRes.rows
      .filter(m => !activeEquiposSet.has(m.id))
      .map(m => ({ id: m.id, name: m.name, plant: m.plant, sector: m.sector }));

    // 3. Obtener TODAS las lecturas combinando:
    // a) mto_horometros_registros (manuales, históricas o reseteos de service)
    // b) mto_checklist_respuestas (respuestas directas de checklist)
    const lecturasQuery = `
      SELECT 
        'MANUAL' as fuente,
        hr.id_registro as id_lectura,
        hr.machine_id,
        hr.fecha_lectura as fecha_ejecucion,
        hr.horometro_valor,
        hr.temperatura_ambiente,
        hr.hs_unidad_hse,
        hr.hs_filtro_hfi,
        hr.usuario_registro as operator_name,
        COALESCE(hr.tipo_mantenimiento_realizado, 'Carga Manual') as nature,
        hr.observaciones as observaciones_generales,
        hr.fecha_creacion,
        hr.origen,
        hr.tipo_mantenimiento_realizado,
        hr.es_service_reset,
        m.name as machine_name,
        m.plant as machine_plant
      FROM mto_horometros_registros hr
      JOIN machines m ON hr.machine_id = m.id
      WHERE hr.horometro_valor IS NOT NULL
        ${planta !== 'Todas' ? 'AND m.plant = $1' : ''}

      UNION ALL

      SELECT 
        'CHECKLIST' as fuente,
        cr.id_respuesta as id_lectura,
        t.machine_id,
        cr.fecha_ejecucion,
        cr.horometro_valor,
        cr.temperatura_ambiente,
        cr.hs_unidad_hse,
        cr.hs_filtro_hfi,
        COALESCE(u.full_name, 'Operario') as operator_name,
        COALESCE(t.nature, 'Checklist Preventivo') as nature,
        cr.observaciones_generales,
        cr.fecha_creacion,
        'CHECKLIST' as origen,
        CASE 
          WHEN UPPER(t.nature) LIKE '%1000%' THEN 'MTO 1000HS'
          WHEN UPPER(t.nature) LIKE '%250%' THEN 'MTO 250HS'
          WHEN UPPER(t.nature) LIKE '%8000%' THEN 'MTO 8000HS'
          WHEN UPPER(t.nature) LIKE '%3000%' THEN 'MTO 3000HS'
          WHEN UPPER(t.nature) LIKE '%2000%' THEN 'MTO 2000HS'
          WHEN UPPER(t.nature) LIKE '%400%' THEN 'MTO 400HS'
          WHEN UPPER(t.nature) LIKE '%200%' THEN 'MTO 200HS'
          ELSE NULL 
        END as tipo_mantenimiento_realizado,
        CASE 
          WHEN UPPER(t.nature) LIKE '%250%' OR UPPER(t.nature) LIKE '%1000%' OR UPPER(t.nature) LIKE '%2000%' OR UPPER(t.nature) LIKE '%3000%' OR UPPER(t.nature) LIKE '%8000%' OR UPPER(t.nature) LIKE '%200%' OR UPPER(t.nature) LIKE '%400%' THEN 1
          ELSE 0
        END as es_service_reset,
        m.name as machine_name,
        m.plant as machine_plant
      FROM mto_checklist_respuestas cr
      JOIN tasks t ON cr.task_id = t.id
      JOIN machines m ON t.machine_id = m.id
      LEFT JOIN users u ON t.operator_id = u.id
      WHERE cr.horometro_valor IS NOT NULL
        ${planta !== 'Todas' ? 'AND m.plant = $1' : ''}
        AND NOT EXISTS (
          SELECT 1 FROM mto_horometros_registros sub_hr 
          WHERE sub_hr.id_respuesta_checklist = cr.id_respuesta
        )

      ORDER BY fecha_ejecucion DESC, fecha_creacion DESC
    `;

    const lecturasRes = await query(lecturasQuery, planta !== 'Todas' ? [planta] : []);

    // Agrupar lecturas por machine_id
    const lecturasPorMaquina = new Map();
    lecturasRes.rows.forEach(r => {
      const mId = r.machine_id;
      if (!lecturasPorMaquina.has(mId)) {
        lecturasPorMaquina.set(mId, []);
      }
      lecturasPorMaquina.get(mId).push(r);
    });

    // 4. Catálogo de frecuencias preventivas de mantenimiento
    const progRes = await query(`
      SELECT codigo_maquina, frecuencia, nro_registro, tipo_mantenimiento
      FROM mto_programas_catalogo
      WHERE activo = 1 AND (frecuencia LIKE '%HS%' OR frecuencia LIKE '%HORA%')
    `);

    // Construir resumen estructurado por máquina
    const equiposSummary = relevantMachines.map(m => {
      const mLecturas = lecturasPorMaquina.get(m.id) || [];
      const mCode = (m.name.split(' - ')[0] || m.name.split(' ')[0] || '').trim().toUpperCase();

      const ultimaLectura = mLecturas[0] || null;
      const anteultimaLectura = mLecturas[1] || null;

      // ---------------------------------------------------------------------
      // CÁLCULO PRECISO DE HS POR DÍA (Promedio móvil ponderado o por lecturas)
      // ---------------------------------------------------------------------
      let deltaHoras = null;
      let diasEntreLecturas = null;
      let promedioHsDia = null;

      if (ultimaLectura && anteultimaLectura) {
        const hActual = parseFloat(ultimaLectura.horometro_valor);
        const hAnterior = parseFloat(anteultimaLectura.horometro_valor);
        if (!isNaN(hActual) && !isNaN(hAnterior) && hActual >= hAnterior) {
          deltaHoras = parseFloat((hActual - hAnterior).toFixed(2));
          const fAct = new Date(ultimaLectura.fecha_ejecucion);
          const fAnt = new Date(anteultimaLectura.fecha_ejecucion);
          const diffMs = Math.abs(fAct.getTime() - fAnt.getTime());
          diasEntreLecturas = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
          promedioHsDia = parseFloat((deltaHoras / diasEntreLecturas).toFixed(2));
        }
      }

      // Si tenemos más de 2 lecturas en la historia reciente, calcular también sobre ventana extendida si las últimas fueron en el mismo día
      if (promedioHsDia === null && mLecturas.length >= 2) {
        const hPrimero = parseFloat(mLecturas[0].horometro_valor);
        const hUltimo = parseFloat(mLecturas[mLecturas.length - 1].horometro_valor);
        const fPrimero = new Date(mLecturas[0].fecha_ejecucion);
        const fUltimo = new Date(mLecturas[mLecturas.length - 1].fecha_ejecucion);
        const diffDias = Math.max(1, Math.round(Math.abs(fPrimero.getTime() - fUltimo.getTime()) / (1000 * 60 * 60 * 24)));
        if (!isNaN(hPrimero) && !isNaN(hUltimo) && hPrimero >= hUltimo && diffDias > 0) {
          promedioHsDia = parseFloat(((hPrimero - hUltimo) / diffDias).toFixed(2));
        }
      }

      // ---------------------------------------------------------------------
      // CÁLCULO DE HORAS RESTANTES PARA EL PRÓXIMO SERVICIO
      // ---------------------------------------------------------------------
      const catProgs = progRes.rows.filter(p => p.codigo_maquina.toUpperCase() === mCode);
      const frecuenciasHs = catProgs.map(p => p.frecuencia);

      // Extraer números de horas de las frecuencias (ej: ["250 HS", "1000 HS"] -> [250, 1000])
      const targetHours = [];
      frecuenciasHs.forEach(f => {
        const match = f.match(/(\d+)\s*HS/i);
        if (match) {
          const val = parseInt(match[1], 10);
          if (!isNaN(val) && val > 0 && !targetHours.includes(val)) {
            targetHours.push(val);
          }
        }
      });
      targetHours.sort((a, b) => a - b);

      // Buscar si en el historial hubo algún registro marcado como service basado en horas (250HS/1000HS/etc.)
      // Nota: Preventivo Semanal / Mensual / etc. NO debe reiniciar el contador de horas.
      const isHourBasedService = (l) => {
        const tipo = (l.tipo_mantenimiento_realizado || '').toUpperCase();
        const nat = (l.nature || '').toUpperCase();
        if (tipo.includes('SEMANAL') || tipo.includes('MENSUAL') || tipo.includes('TRIMESTRAL') || tipo.includes('SEMESTRAL') || tipo.includes('ANUAL')) {
          return false;
        }
        const hasHsInTipo = /\d+\s*HS/i.test(tipo) || ['250', '1000', '2000', '3000', '8000'].some(h => tipo.includes(h));
        const hasHsInNat = /\d+\s*HS/i.test(nat) || ['250', '1000', '2000', '3000', '8000'].some(h => nat.includes(h));
        if (hasHsInTipo || hasHsInNat) return true;
        // Si es carga manual antigua con es_service_reset = 1 y sin tipo explícito no-horario
        return (l.es_service_reset === 1 || l.es_service_reset === true) && !tipo;
      };
      const serviceRecord = mLecturas.find(isHourBasedService);

      const horometroActual = ultimaLectura ? parseFloat(ultimaLectura.horometro_valor) : null;

      let hsPostUltimoService = null;
      let proximoServiceHoras = null;
      let hsFaltantes = null;
      let proximoServiceNombre = null;
      let diasEstimadosParaService = null;
      let estadoSemaforo = 'NORMAL'; // 'NORMAL' (verde) | 'ALERTA' (amarillo) | 'VENCIDO' (rojo) | 'SIN_DATOS'

      if (horometroActual !== null) {
        if (serviceRecord) {
          // Si hay un service registrado en el historial:
          const hsService = parseFloat(serviceRecord.horometro_valor);
          hsPostUltimoService = parseFloat(Math.max(0, horometroActual - hsService).toFixed(2));

          // Determinar qué ciclo corresponde según el programa de la máquina
          // Solo usar 250 hs por defecto para autoelevadores (S/SA) si no tienen programa explícito
          const isAutoelevador = /^(S|SA)\d+/i.test(mCode) || (m.name || '').toUpperCase().includes('AUTOELEVADOR');
          const cicloBase = targetHours.length > 0 ? targetHours[0] : (isAutoelevador ? 250 : null);
          if (cicloBase) {
            proximoServiceHoras = cicloBase;
            hsFaltantes = parseFloat((cicloBase - hsPostUltimoService).toFixed(2));
            proximoServiceNombre = `${cicloBase} HS`;
          }
        } else if (targetHours.length > 0) {
          // Si aún no se registró el reset explícito, calcular respecto al múltiplo más cercano
          const primerIntervalo = targetHours[0];
          const resto = horometroActual % primerIntervalo;
          hsPostUltimoService = parseFloat(resto.toFixed(2));
          hsFaltantes = parseFloat((primerIntervalo - resto).toFixed(2));
          proximoServiceHoras = primerIntervalo;
          proximoServiceNombre = `${primerIntervalo} HS`;
        }

        // Semáforo según hsFaltantes:
        if (hsFaltantes !== null) {
          if (hsFaltantes <= 0) {
            estadoSemaforo = 'VENCIDO'; // Rojo (vencido o en cero)
          } else if (hsFaltantes <= 50) {
            estadoSemaforo = 'ALERTA'; // Amarillo (próximo a vencer en menos de 50 hs)
          } else {
            estadoSemaforo = 'NORMAL'; // Verde
          }

          if (promedioHsDia && promedioHsDia > 0 && hsFaltantes > 0) {
            diasEstimadosParaService = Math.round(hsFaltantes / promedioHsDia);
          }
        }
      }

      return {
        id: m.id,
        name: m.name,
        code: mCode,
        plant: m.plant,
        sector: m.sector,
        total_registros: mLecturas.length,
        ultimo_horometro: horometroActual,
        ultima_fecha: ultimaLectura ? ultimaLectura.fecha_ejecucion : null,
        ultimo_operador: ultimaLectura ? ultimaLectura.operator_name : null,
        temperatura_ambiente: ultimaLectura ? ultimaLectura.temperatura_ambiente : null,
        hs_unidad_hse: ultimaLectura ? ultimaLectura.hs_unidad_hse : null,
        hs_filtro_hfi: ultimaLectura ? ultimaLectura.hs_filtro_hfi : null,
        frecuencias_mto: frecuenciasHs,
        delta_horas_reciente: deltaHoras,
        promedio_hs_dia: promedioHsDia,

        // Cálculos de cuenta regresiva y service
        hs_post_service: hsPostUltimoService,
        hs_faltantes_servicio: hsFaltantes,
        proximo_service_nombre: proximoServiceNombre,
        proximo_service_horas: proximoServiceHoras,
        dias_estimados_service: diasEstimadosParaService,
        estado_semaforo: estadoSemaforo,

        // Historial formateado con descripción precisa de la tarea realizada
        historial_reciente: mLecturas.map(l => ({
          id_lectura: l.id_lectura,
          fuente: l.fuente,
          origen: l.origen,
          fecha: l.fecha_ejecucion,
          horometro: parseFloat(l.horometro_valor),
          operador: l.operator_name,
          naturaleza: l.nature,
          tipo_origen_formateado: formatearOrigenTipo(l.nature, l.tipo_mantenimiento_realizado, l.es_service_reset, l.fuente),
          es_service_reset: !!l.es_service_reset,
          tipo_mantenimiento_realizado: l.tipo_mantenimiento_realizado,
          hs_unidad_hse: l.hs_unidad_hse,
          hs_filtro_hfi: l.hs_filtro_hfi,
          observaciones: l.observaciones_generales
        }))
      };
    });

    return NextResponse.json({
      success: true,
      planta,
      total_equipos: equiposSummary.length,
      equipos: equiposSummary,
      availableMachines,
      ultimas_lecturas_globales: lecturasRes.rows.slice(0, 30)
    });

  } catch (error) {
    console.error('Error al obtener horómetros:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/mantenimiento/horometros
 * Permite registrar una lectura manual / histórica o marcar un service reset
 */
export async function POST(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();

    if (body.action === 'add_equipo') {
      if (!body.machine_id) return NextResponse.json({ error: 'machine_id requerido' }, { status: 400 });
      await query(`
        IF EXISTS (SELECT 1 FROM mto_horometro_equipos WHERE machine_id = $1)
          UPDATE mto_horometro_equipos SET activo = 1 WHERE machine_id = $1
        ELSE
          INSERT INTO mto_horometro_equipos (machine_id, activo) VALUES ($1, 1)
      `, [body.machine_id]);
      return NextResponse.json({ success: true, message: 'Equipo agregado a Horómetros' });
    }

    if (body.action === 'remove_equipo') {
      if (!body.machine_id) return NextResponse.json({ error: 'machine_id requerido' }, { status: 400 });
      await query(`UPDATE mto_horometro_equipos SET activo = 0 WHERE machine_id = $1`, [body.machine_id]);
      return NextResponse.json({ success: true, message: 'Equipo quitado de Horómetros' });
    }

    const {
      machine_id,
      fecha_lectura,
      horometro_valor,
      temperatura_ambiente,
      hs_unidad_hse,
      hs_filtro_hfi,
      usuario_registro,
      observaciones,
      tipo_mantenimiento_realizado, // ej: 'MTO 250HS', 'MTO 1000HS', 'MTO 8000HS', 'Semanal'
      es_service_reset
    } = body;

    if (!machine_id || !fecha_lectura || horometro_valor === undefined || horometro_valor === null || isNaN(parseFloat(horometro_valor))) {
      return NextResponse.json({ error: 'La máquina, fecha y valor numérico de horómetro son obligatorios.' }, { status: 400 });
    }

    const ins = await query(`
      INSERT INTO mto_horometros_registros (
        machine_id,
        fecha_lectura,
        horometro_valor,
        temperatura_ambiente,
        hs_unidad_hse,
        hs_filtro_hfi,
        origen,
        usuario_registro,
        observaciones,
        tipo_mantenimiento_realizado,
        es_service_reset
      )
      OUTPUT INSERTED.id_registro
      VALUES ($1, $2, $3, $4, $5, $6, 'MANUAL', $7, $8, $9, $10)
    `, [
      machine_id,
      fecha_lectura,
      parseFloat(horometro_valor),
      temperatura_ambiente ? parseFloat(temperatura_ambiente) : null,
      hs_unidad_hse ? parseFloat(hs_unidad_hse) : null,
      hs_filtro_hfi ? parseFloat(hs_filtro_hfi) : null,
      usuario_registro || 'Supervisor',
      observaciones || null,
      tipo_mantenimiento_realizado || null,
      es_service_reset ? 1 : 0
    ]);

    return NextResponse.json({
      success: true,
      id_registro: ins.rows[0].id_registro,
      message: 'Lectura de horómetro registrada correctamente.'
    });

  } catch (error) {
    console.error('Error al registrar horómetro manual:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * PUT /api/mantenimiento/horometros
 * Permite editar o corregir un valor de horómetro o tipo de service
 */
export async function PUT(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();

    if (body.action === 'add_equipo') {
      if (!body.machine_id) return NextResponse.json({ error: 'machine_id requerido' }, { status: 400 });
      await query(`
        IF EXISTS (SELECT 1 FROM mto_horometro_equipos WHERE machine_id = $1)
          UPDATE mto_horometro_equipos SET activo = 1 WHERE machine_id = $1
        ELSE
          INSERT INTO mto_horometro_equipos (machine_id, activo) VALUES ($1, 1)
      `, [body.machine_id]);
      return NextResponse.json({ success: true, message: 'Equipo agregado a Horómetros' });
    }

    if (body.action === 'remove_equipo') {
      if (!body.machine_id) return NextResponse.json({ error: 'machine_id requerido' }, { status: 400 });
      await query(`UPDATE mto_horometro_equipos SET activo = 0 WHERE machine_id = $1`, [body.machine_id]);
      return NextResponse.json({ success: true, message: 'Equipo quitado de Horómetros' });
    }

    const {
      id_lectura,
      fuente, // 'MANUAL' | 'CHECKLIST'
      horometro_valor,
      fecha_lectura,
      hs_unidad_hse,
      hs_filtro_hfi,
      observaciones,
      tipo_mantenimiento_realizado,
      es_service_reset
    } = body;

    if (!id_lectura || horometro_valor === undefined || horometro_valor === null || isNaN(parseFloat(horometro_valor))) {
      return NextResponse.json({ error: 'Faltan parámetros requeridos para la corrección.' }, { status: 400 });
    }

    const valNum = parseFloat(horometro_valor);

    if (fuente === 'MANUAL') {
      await query(`
        UPDATE mto_horometros_registros
        SET horometro_valor = $1,
            fecha_lectura = COALESCE($2, fecha_lectura),
            hs_unidad_hse = $3,
            hs_filtro_hfi = $4,
            observaciones = $5,
            tipo_mantenimiento_realizado = COALESCE($6, tipo_mantenimiento_realizado),
            es_service_reset = COALESCE($7, es_service_reset),
            fecha_modificacion = CURRENT_TIMESTAMP
        WHERE id_registro = $8
      `, [
        valNum,
        fecha_lectura || null,
        hs_unidad_hse ? parseFloat(hs_unidad_hse) : null,
        hs_filtro_hfi ? parseFloat(hs_filtro_hfi) : null,
        observaciones || null,
        tipo_mantenimiento_realizado || null,
        es_service_reset !== undefined ? (es_service_reset ? 1 : 0) : null,
        id_lectura
      ]);
    } else {
      // Viene de mto_checklist_respuestas
      await query(`
        UPDATE mto_checklist_respuestas
        SET horometro_valor = $1,
            hs_unidad_hse = COALESCE($2, hs_unidad_hse),
            hs_filtro_hfi = COALESCE($3, hs_filtro_hfi),
            observaciones_generales = COALESCE($4, observaciones_generales)
        WHERE id_respuesta = $5
      `, [
        valNum,
        hs_unidad_hse ? parseFloat(hs_unidad_hse) : null,
        hs_filtro_hfi ? parseFloat(hs_filtro_hfi) : null,
        observaciones || null,
        id_lectura
      ]);
    }

    return NextResponse.json({
      success: true,
      message: 'Valor de horómetro actualizado correctamente.'
    });

  } catch (error) {
    console.error('Error al actualizar horómetro:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * DELETE /api/mantenimiento/horometros?id=1&fuente=MANUAL
 */
export async function DELETE(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const fuente = searchParams.get('fuente') || 'MANUAL';

    if (!id) {
      return NextResponse.json({ error: 'ID de lectura no proporcionado.' }, { status: 400 });
    }

    if (fuente === 'MANUAL') {
      await query(`DELETE FROM mto_horometros_registros WHERE id_registro = $1`, [id]);
    } else {
      await query(`UPDATE mto_checklist_respuestas SET horometro_valor = NULL WHERE id_respuesta = $1`, [id]);
    }

    return NextResponse.json({
      success: true,
      message: 'Lectura eliminada correctamente.'
    });

  } catch (error) {
    console.error('Error al eliminar horómetro:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
