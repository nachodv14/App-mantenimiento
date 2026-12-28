import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initBoardTables } from '@/lib/annualBoardDb';
import { initMantenimientoTables } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

function getDefaultBusinessDays(yearMonthStr) {
  const [yearStr, monthStr] = yearMonthStr.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  if (isNaN(year) || isNaN(month)) return 20;

  const daysInMonth = new Date(year, month, 0).getDate();
  let count = 0;
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month - 1, day);
    const dayOfWeek = d.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) count++;
  }
  return count;
}

function isFailureTask(t) {
  const nat = (t.nature || '').toLowerCase();
  const ttype = (t.task_type || '').toLowerCase();
  return (nat.includes('falla') || nat.includes('correctiv') || ttype.includes('correctiv') || ttype.includes('falla')) &&
         !nat.includes('preventiv') &&
         !ttype.includes('ausentismo') &&
         !ttype.includes('no productivo');
}

function timeToMins(str) {
  if (!str) return -1;
  const [h, m] = str.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return -1;
  return h * 60 + m;
}

function calculateProductiveDowntime(faultStart, faultEnd, prodStartStr, prodEndStr) {
  if (!prodStartStr || !prodEndStr) return 0;
  if (!faultStart || !faultEnd) return 0;
  const dStart = faultStart instanceof Date ? faultStart : new Date(faultStart);
  const dEnd = faultEnd instanceof Date ? faultEnd : new Date(faultEnd);
  if (isNaN(dStart.getTime()) || isNaN(dEnd.getTime())) return 0;
  if (dStart >= dEnd) return 0;

  const ps = timeToMins(prodStartStr);
  const pe = timeToMins(prodEndStr);
  if (ps < 0 || pe < 0) return 0;

  const getProductiveSegmentsForDay = () => {
    if (ps <= pe) {
      return [[ps, pe]];
    } else {
      return [[0, pe], [ps, 1440]];
    }
  };
  const prodSegments = getProductiveSegmentsForDay();

  const getArgMidnight = (d) => {
    const argTime = d.getTime() - (3 * 60 * 60 * 1000);
    const argDate = new Date(argTime);
    argDate.setUTCHours(24, 0, 0, 0);
    return new Date(argDate.getTime() + (3 * 60 * 60 * 1000));
  };

  const getArgMins = (d) => {
    const argTime = d.getTime() - (3 * 60 * 60 * 1000);
    const argDate = new Date(argTime);
    return argDate.getUTCHours() * 60 + argDate.getUTCMinutes() + argDate.getUTCSeconds() / 60;
  };

  let totalDowntime = 0;
  let currentStart = new Date(dStart);

  while (currentStart < dEnd) {
    let currentDayEnd = getArgMidnight(currentStart);
    let currentSegmentEnd = currentDayEnd < dEnd ? currentDayEnd : dEnd;

    const startMins = getArgMins(currentStart);
    const endMins = getArgMins(currentSegmentEnd);
    const actualEndMins = (endMins === 0 && currentSegmentEnd > currentStart) ? 1440 : endMins;

    for (const [pStart, pEnd] of prodSegments) {
      const overlapStart = Math.max(startMins, pStart);
      const overlapEnd = Math.min(actualEndMins, pEnd);
      if (overlapStart < overlapEnd) {
        totalDowntime += (overlapEnd - overlapStart);
      }
    }
    currentStart = currentDayEnd;
  }
  return Math.round(totalDowntime);
}

function mergeIntervals(rawIntervals) {
  if (!rawIntervals || rawIntervals.length === 0) return [];
  const valid = rawIntervals
    .filter(i => i.start && i.end && i.start < i.end)
    .map(i => ({
      start: i.start instanceof Date ? i.start : new Date(i.start),
      end: i.end instanceof Date ? i.end : new Date(i.end),
      taskId: i.taskId
    }))
    .filter(i => !isNaN(i.start.getTime()) && !isNaN(i.end.getTime()) && i.start < i.end)
    .sort((a, b) => a.start - b.start);

  if (valid.length === 0) return [];

  const merged = [];
  let curStart = valid[0].start;
  let curEnd = valid[0].end;
  let curIds = [valid[0].taskId];

  for (let idx = 1; idx < valid.length; idx++) {
    const nextI = valid[idx];
    if (nextI.start <= curEnd) {
      if (nextI.end > curEnd) curEnd = nextI.end;
      if (!curIds.includes(nextI.taskId)) curIds.push(nextI.taskId);
    } else {
      merged.push({ start: curStart, end: curEnd, taskIds: [...curIds] });
      curStart = nextI.start;
      curEnd = nextI.end;
      curIds = [nextI.taskId];
    }
  }
  merged.push({ start: curStart, end: curEnd, taskIds: [...curIds] });
  return merged;
}

export async function GET(request) {
  try {
    await initBoardTables();
    await initMantenimientoTables();

    const { searchParams } = new URL(request.url);
    const plant = searchParams.get('plant');
    const boardScope = searchParams.get('scope') || 'PLANTA'; // 'PLANTA' o 'COMERCIO'
    const year = parseInt(searchParams.get('year') || new Date().getFullYear().toString(), 10);

    if (!plant) {
      return NextResponse.json({ error: 'Falta parámetro plant' }, { status: 400 });
    }

    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);

    // Días hábiles
    const dbDaysRes = await query(
      `SELECT year_month, business_days FROM monthly_business_days WHERE plant = $1 AND year_month IN (SELECT value FROM string_split($2, ','))`,
      [plant, months.join(',')]
    );
    const savedDaysMap = {};
    dbDaysRes.rows.forEach(r => { savedDaysMap[r.year_month] = r.business_days; });
    const monthlyDaysBreakdown = {};
    months.forEach(ym => {
      monthlyDaysBreakdown[ym] = savedDaysMap[ym] !== undefined ? savedDaysMap[ym] : getDefaultBusinessDays(ym);
    });

    // Filtros de máquinas según planta y scope
    const COMERCIO_CODES_SL1 = ['R39', 'R40', 'R43', 'R44', 'S09', 'S14'];
    const COMERCIO_CODES_SL2 = ['P12', 'Q03', 'Q07', 'G09', 'X103', 'X30', 'X53', 'X58', 'X54'];

    let machWhere = 'plant = $1 AND is_active = 1';
    let machParams = [plant];

    if (plant === 'SL1') {
      if (boardScope === 'COMERCIO') {
        machWhere = `plant = 'SL1' AND (${COMERCIO_CODES_SL1.map(c => `UPPER(name) LIKE '%${c}%'`).join(' OR ')}) AND is_active = 1`;
        machParams = [];
      } else {
        machWhere = `plant = 'SL1' AND NOT (${COMERCIO_CODES_SL1.map(c => `UPPER(name) LIKE '%${c}%'`).join(' OR ')}) AND is_active = 1`;
        machParams = [];
      }
    } else if (plant === 'SL2') {
      if (boardScope === 'COMERCIO') {
        machWhere = `(plant = 'SL2' OR plant = 'SL1') AND (${COMERCIO_CODES_SL2.map(c => `UPPER(name) LIKE '%${c}%'`).join(' OR ')}) AND is_active = 1`;
        machParams = [];
      } else {
        machWhere = `plant = 'SL2' AND NOT (${COMERCIO_CODES_SL2.map(c => `UPPER(name) LIKE '%${c}%'`).join(' OR ')}) AND is_active = 1`;
        machParams = [];
      }
    }

    const machinesRes = await query(
      `SELECT id, name, sector, productive_start, productive_end, plant FROM machines WHERE ${machWhere} ORDER BY name ASC`,
      machParams
    );
    const machines = machinesRes.rows;
    const machineConfigMap = {};
    machines.forEach(m => { machineConfigMap[m.id] = m; });

    // Tareas del año completo
    const startDateStr = `${year}-01-01`;
    const endDateStr = `${year}-12-31`;

    let tasksWhere = `t.status = 'APPROVED' AND t.task_date >= $1 AND t.task_date <= $2`;
    let tasksParams = [startDateStr, endDateStr];

    if (plant === 'SL1') {
      if (boardScope === 'COMERCIO') {
        tasksWhere += ` AND t.plant = 'SL1' AND (${COMERCIO_CODES_SL1.map(c => `UPPER(m.name) LIKE '%${c}%'`).join(' OR ')})`;
      } else {
        tasksWhere += ` AND t.plant = 'SL1' AND (m.id IS NULL OR NOT (${COMERCIO_CODES_SL1.map(c => `UPPER(m.name) LIKE '%${c}%'`).join(' OR ')}))`;
      }
    } else if (plant === 'SL2') {
      if (boardScope === 'COMERCIO') {
        tasksWhere += ` AND (t.plant = 'SL2' OR (t.plant = 'SL1' AND (${COMERCIO_CODES_SL2.map(c => `UPPER(m.name) LIKE '%${c}%'`).join(' OR ')})))`;
      } else {
        tasksWhere += ` AND t.plant = 'SL2' AND (m.id IS NULL OR NOT (${COMERCIO_CODES_SL2.map(c => `UPPER(m.name) LIKE '%${c}%'`).join(' OR ')}))`;
      }
    } else {
      tasksWhere += ` AND t.plant = $3`;
      tasksParams.push(plant);
    }

    const tasksRes = await query(`
      SELECT 
        t.id,
        t.machine_id,
        t.task_date,
        t.start_out_time,
        t.end_out_time,
        t.stop_time_minutes,
        t.total_time_minutes,
        t.man_hours,
        t.companions,
        t.nature,
        t.task_type,
        m.name as machine_name
      FROM tasks t
      LEFT JOIN machines m ON t.machine_id = m.id
      WHERE ${tasksWhere}
    `, tasksParams);

    // Agrupar tareas por mes (1 a 12) usando getUTCMonth para evitar desfase por zona horaria en día 1
    const tasksByMonth = {};
    for (let m = 1; m <= 12; m++) tasksByMonth[m] = [];
    tasksRes.rows.forEach(t => {
      const dt = new Date(t.task_date);
      const mNum = dt.getUTCMonth() + 1;
      if (tasksByMonth[mNum]) tasksByMonth[mNum].push(t);
    });

    // MTO Programación por mes para el año
    let mtoWhere = `p.anio = $1`;
    let mtoParams = [year];
    if (plant === 'SL1') {
      if (boardScope === 'COMERCIO') {
        mtoWhere += ` AND p.ubicacion_planta = 'SL1' AND (${COMERCIO_CODES_SL1.map(c => `UPPER(p.codigo_equipo) LIKE '%${c}%'`).join(' OR ')})`;
      } else {
        mtoWhere += ` AND p.ubicacion_planta = 'SL1' AND NOT (${COMERCIO_CODES_SL1.map(c => `UPPER(p.codigo_equipo) LIKE '%${c}%'`).join(' OR ')})`;
      }
    } else if (plant === 'SL2') {
      if (boardScope === 'COMERCIO') {
        mtoWhere += ` AND (p.ubicacion_planta = 'SL2' OR (p.ubicacion_planta = 'SL1' AND (${COMERCIO_CODES_SL2.map(c => `UPPER(p.codigo_equipo) LIKE '%${c}%'`).join(' OR ')})))`;
      } else {
        mtoWhere += ` AND p.ubicacion_planta = 'SL2' AND NOT (${COMERCIO_CODES_SL2.map(c => `UPPER(p.codigo_equipo) LIKE '%${c}%'`).join(' OR ')})`;
      }
    } else {
      mtoWhere += ` AND p.ubicacion_planta = $2`;
      mtoParams.push(plant);
    }

    const mtoRes = await query(`
      SELECT 
        p.mes,
        p.tipo_mantenimiento,
        m.sector,
        COALESCE(SUM(CASE WHEN d.estado_programado = 1 THEN 1 ELSE 0 END), 0) as total_programadas,
        COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.estado_cumplimiento = 1 AND (e.es_reprogramado = 0 OR e.es_reprogramado IS NULL) THEN 1 ELSE 0 END), 0) as total_cumplidas,
        COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_reprogramado = 1 THEN 1 ELSE 0 END), 0) as total_reprogramadas,
        COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 THEN 1 ELSE 0 END), 0) as total_postergadas
      FROM mto_programacion_mes p
      JOIN mto_detalles_programacion_semanal d ON p.id_programacion = d.id_programacion
      LEFT JOIN mto_registro_ejecucion e ON d.id_detalle = e.id_detalle
      LEFT JOIN machines m ON (
        m.plant = p.ubicacion_planta 
        AND (
          UPPER(m.name) = UPPER(p.codigo_equipo)
          OR UPPER(m.name) LIKE UPPER(p.codigo_equipo) + ' - %'
          OR UPPER(m.name) LIKE '% ' + UPPER(p.codigo_equipo) + ' - %'
          OR UPPER(m.name) LIKE '% ' + UPPER(p.codigo_equipo) + '%'
        )
      )
      WHERE ${mtoWhere}
      GROUP BY p.mes, p.tipo_mantenimiento, m.sector
    `, mtoParams);

    // MTO Tareas Programadas por mes
    let tpWhere = `anio = $1`;
    let tpParams = [year];
    if (boardScope === 'COMERCIO') {
      tpWhere += ` AND planta = 'COMERCIO'`;
    } else {
      tpWhere += ` AND planta = $2`;
      tpParams.push(plant);
    }

    const tpRes = await query(`
      SELECT 
        mes,
        COUNT(*) as total_programadas,
        COALESCE(SUM(CASE WHEN estado_cumplimiento = 1 THEN 1 ELSE 0 END), 0) as total_cumplidas
      FROM mto_tareas_programadas
      WHERE ${tpWhere}
      GROUP BY mes
    `, tpParams);

    // Manual metrics y Thresholds guardados
    const manualRes = await query(`
      SELECT metric_code, month, numeric_value
      FROM annual_board_manual_metrics
      WHERE plant = $1 AND board_scope = $2 AND year = $3
    `, [plant, boardScope, year]);

    const threshRes = await query(`
      SELECT metric_code, operator_type, green_limit, yellow_limit, red_limit
      FROM annual_board_thresholds
      WHERE plant = $1 AND board_scope = $2
    `, [plant, boardScope]);

    const manualMap = {};
    manualRes.rows.forEach(r => {
      if (!manualMap[r.metric_code]) manualMap[r.metric_code] = {};
      manualMap[r.metric_code][r.month] = r.numeric_value !== null ? parseFloat(r.numeric_value) : null;
    });

    const threshMap = {};
    threshRes.rows.forEach(r => {
      threshMap[r.metric_code] = {
        operator_type: r.operator_type,
        green_limit: r.green_limit !== null && r.green_limit !== undefined ? String(r.green_limit) : null,
        yellow_limit: r.yellow_limit !== null && r.yellow_limit !== undefined ? String(r.yellow_limit) : null,
        red_limit: r.red_limit !== null && r.red_limit !== undefined ? String(r.red_limit) : null
      };
    });

    // Helper para normalizar sector CBA
    const normalizeSectorKey = (s) => {
      if (!s) return null;
      const clean = s.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
      if (clean === 'deposito') return 'deposito';
      if (clean === 'urbantek') return 'urbantek';
      if (clean === 'servet') return 'servet';
      if (clean === 'produccion') return 'produccion';
      return null;
    };

    // Estructurar resultados mes a mes (1..12)
    const monthlyMetrics = {};
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12

    for (let m = 1; m <= 12; m++) {
      const ymStr = `${year}-${String(m).padStart(2, '0')}`;
      const bDays = monthlyDaysBreakdown[ymStr] || 20;
      const monthTasks = tasksByMonth[m] || [];
      const mtoMonthRows = mtoRes.rows.filter(r => r.mes === m);
      const tpMonthRow = tpRes.rows.find(r => r.mes === m);

      // Regla de negocio:
      // 1. Meses futuros que aún no sucedieron (> mes actual en el año corriente, o años futuros):
      //    NO deben tener datos en las celdas de los indicadores (deben ser null).
      // 2. Meses anteriores a Octubre (m < 10 en 2026, o años anteriores):
      //    La app aún no estaba en uso, los datos no se calculan automáticamente y se cargan a mano.
      const isFutureMonth = (year > currentYear || (year === currentYear && m > currentMonth));
      const isPreAppLaunch = (year < 2026 || (year === 2026 && m < 10));

      if (isFutureMonth || isPreAppLaunch) {
        monthlyMetrics[m] = {
          totalHHLoaded: 0,
          pctHHCorrectivo: null,
          pctHHPreventivo: null,
          pctHHVarios: null,
          pctHHAusentismo: null,
          machineAvails: {},
          pctCumplimientoPrev: null,
          pctPrevReprogramados: null,
          pctCumplimientoAuto: null,
          pctAutoPostergados: null,
          pctTareasProgramadas: null,
          tmdrMinutes: null,
          tmefHours: null,
          sectorMto: {
            deposito: { pctPrev: null, pctAuto: null, pctRep: null, pctPost: null },
            urbantek: { pctPrev: null, pctAuto: null, pctRep: null, pctPost: null },
            servet: { pctPrev: null, pctAuto: null, pctRep: null, pctPost: null },
            produccion: { pctPrev: null, pctAuto: null, pctRep: null, pctPost: null }
          }
        };
        continue;
      }

      // Si el mes pasado o actual no tiene ninguna tarea ni actividad cargada, tampoco debe asumir 100% en disponibilidad
      const hasActivity = monthTasks.length > 0 || mtoMonthRows.length > 0 || tpMonthRow;

      // 1. Horas Hombre (HH)
      let totalHH = 0;
      let hhCorrectivo = 0;
      let hhPreventivo = 0;
      let hhVarios = 0;
      let hhAusentismo = 0;

      const PREVENTIVE_PATTERNS = [
        'preventivo', 'preventivos', 'condicional', 'semanal', 'mensual', 'trimestral', 'semestral', 'anual',
        'inspeccion', 'inspección', 'mejora', 'mejoras', 'montaje'
      ];

      monthTasks.forEach(t => {
        let compsCount = 0;
        if (t.companions) {
          try {
            const comps = typeof t.companions === 'string' ? JSON.parse(t.companions) : t.companions;
            if (Array.isArray(comps)) compsCount = comps.length;
          } catch (e) {}
        }

        let hs = 0;
        if (t.total_time_minutes !== null && t.total_time_minutes !== undefined && !isNaN(parseFloat(t.total_time_minutes))) {
          hs = (parseFloat(t.total_time_minutes) / 60.0) * (compsCount + 1);
        } else if (t.man_hours !== null && t.man_hours !== undefined && !isNaN(parseFloat(t.man_hours))) {
          hs = parseFloat(t.man_hours);
        }

        totalHH += hs;
        const nat = (t.nature || '').toLowerCase();
        const type = (t.task_type || '').toLowerCase();

        if (type.includes('ausentismo') || nat.includes('ausentismo') || type.includes('no productivo') || nat.includes('no productivo')) {
          hhAusentismo += hs;
        } else if (isFailureTask(t)) {
          hhCorrectivo += hs;
        } else if (type.includes('preventivo') || PREVENTIVE_PATTERNS.some(p => nat.includes(p))) {
          hhPreventivo += hs;
        } else {
          hhVarios += hs;
        }
      });

      const pctHHCorrectivo = totalHH > 0 ? Math.round((hhCorrectivo / totalHH) * 100) : null;
      const pctHHPreventivo = totalHH > 0 ? Math.round((hhPreventivo / totalHH) * 100) : null;
      const pctHHVarios = totalHH > 0 ? Math.round((hhVarios / totalHH) * 100) : null;
      const pctHHAusentismo = totalHH > 0 ? Math.round((hhAusentismo / totalHH) * 100) : null;

      // 2. Disponibilidades de Máquinas para el mes
      const tasksByMach = {};
      monthTasks.forEach(t => {
        if (t.machine_id) {
          if (!tasksByMach[t.machine_id]) tasksByMach[t.machine_id] = [];
          tasksByMach[t.machine_id].push(t);
        }
      });

      const machineAvails = {};
      machines.forEach(mach => {
        if (!mach.productive_start || !mach.productive_end) {
          machineAvails[mach.name] = null;
          return;
        }
        const ps = timeToMins(mach.productive_start);
        const pe = timeToMins(mach.productive_end);
        let dailyMins = 0;
        if (ps >= 0 && pe >= 0) {
          dailyMins = ps <= pe ? (pe - ps) : ((1440 - ps) + pe);
        }
        const totalProdHours = (dailyMins * bDays) / 60;
        const totalProdMins = totalProdHours * 60;

        const mTasks = tasksByMach[mach.id] || [];
        const rawIntervals = mTasks
          .filter(t => t.start_out_time && t.end_out_time)
          .map(t => ({ start: t.start_out_time, end: t.end_out_time, taskId: t.id }));
        const merged = mergeIntervals(rawIntervals);

        let mergedProdDowntime = 0;
        merged.forEach(interval => {
          mergedProdDowntime += calculateProductiveDowntime(interval.start, interval.end, mach.productive_start, mach.productive_end);
        });

        // Intervenciones sin fecha fin
        let singleProdDowntime = 0;
        mTasks.filter(t => !t.start_out_time || !t.end_out_time).forEach(t => {
          const mStop = Number(t.stop_time_minutes) || 0;
          if (mStop > 0) singleProdDowntime += mStop;
        });

        const totalDowntimeMins = mergedProdDowntime + singleProdDowntime;
        let availPct = null;
        if (totalProdMins > 0) {
          // Si no hubo actividad ni tareas en el mes en absoluto para la planta, no calculamos 100% automático
          if (!hasActivity) {
            availPct = null;
          } else {
            availPct = Math.max(0, Math.min(100, Math.round(((totalProdMins - totalDowntimeMins) / totalProdMins) * 100)));
          }
        }
        machineAvails[mach.name] = availPct;
      });

      // 3. Cumplimiento MTO
      let prevProg = 0, prevCump = 0, prevRep = 0;
      let autoProg = 0, autoCump = 0, autoPost = 0;

      const sectorMto = {
        deposito: { prevProg: 0, prevCump: 0, prevRep: 0, autoProg: 0, autoCump: 0, autoPost: 0 },
        urbantek: { prevProg: 0, prevCump: 0, prevRep: 0, autoProg: 0, autoCump: 0, autoPost: 0 },
        servet: { prevProg: 0, prevCump: 0, prevRep: 0, autoProg: 0, autoCump: 0, autoPost: 0 },
        produccion: { prevProg: 0, prevCump: 0, prevRep: 0, autoProg: 0, autoCump: 0, autoPost: 0 }
      };

      mtoMonthRows.forEach(r => {
        const p = parseInt(r.total_programadas || 0, 10);
        const c = parseInt(r.total_cumplidas || 0, 10);
        const rep = parseInt(r.total_reprogramadas || 0, 10);
        const post = parseInt(r.total_postergadas || 0, 10);

        if (r.tipo_mantenimiento === 'PREVENTIVO') {
          prevProg += p;
          prevCump += c;
          prevRep += rep;
        } else if (r.tipo_mantenimiento === 'AUTONOMO') {
          autoProg += p;
          autoCump += c;
          autoPost += post;
        }

        const secKey = normalizeSectorKey(r.sector);
        if (secKey && sectorMto[secKey]) {
          if (r.tipo_mantenimiento === 'PREVENTIVO') {
            sectorMto[secKey].prevProg += p;
            sectorMto[secKey].prevCump += c;
            sectorMto[secKey].prevRep += rep;
          } else if (r.tipo_mantenimiento === 'AUTONOMO') {
            sectorMto[secKey].autoProg += p;
            sectorMto[secKey].autoCump += c;
            sectorMto[secKey].autoPost += post;
          }
        }
      });

      const pctCumplimientoPrev = prevProg > 0 ? Math.round((prevCump / prevProg) * 100) : null;
      const pctPrevReprogramados = prevProg > 0 ? Math.round((prevRep / prevProg) * 100) : null;
      const pctCumplimientoAuto = autoProg > 0 ? Math.round((autoCump / autoProg) * 100) : null;
      const pctAutoPostergados = autoProg > 0 ? Math.round((autoPost / autoProg) * 100) : null;

      // 4. Cumplimiento Tareas Programadas
      const tpProg = tpMonthRow ? parseInt(tpMonthRow.total_programadas || 0, 10) : 0;
      const tpCump = tpMonthRow ? parseInt(tpMonthRow.total_cumplidas || 0, 10) : 0;
      const pctTareasProgramadas = tpProg > 0 ? Math.round((tpCump / tpProg) * 100) : null;

      // 5. Eficiencia y Confiabilidad (TMDR y TMEF)
      let totalAvailableHours = 0;
      machines.forEach(mach => {
        if (mach.productive_start && mach.productive_end) {
          const ps = timeToMins(mach.productive_start);
          const pe = timeToMins(mach.productive_end);
          let dm = 0;
          if (ps >= 0 && pe >= 0) dm = ps <= pe ? (pe - ps) : ((1440 - ps) + pe);
          totalAvailableHours += (dm * bDays) / 60;
        }
      });

      const lastDayM = new Date(year, m, 0).getDate();
      const monthStartDate = new Date(`${year}-${String(m).padStart(2, '0')}-01T00:00:00.000Z`);
      const monthEndDate = new Date(`${year}-${String(m).padStart(2, '0')}-${String(lastDayM).padStart(2, '0')}T23:59:59.999Z`);

      const failureTasks = monthTasks.filter(isFailureTask);
      let totalStopMins = 0;

      // Agrupar fallas por máquina para unificar intervalos superpuestos
      const failureByMach = {};
      failureTasks.forEach(t => {
        const key = t.machine_id || '__no_machine__';
        if (!failureByMach[key]) failureByMach[key] = [];
        failureByMach[key].push(t);
      });

      Object.entries(failureByMach).forEach(([machId, mFails]) => {
        const mach = machineConfigMap[machId];
        const rawIntervals = [];
        mFails.forEach(t => {
          const hasInt = t.start_out_time && t.end_out_time && new Date(t.start_out_time) < new Date(t.end_out_time);
          if (hasInt) {
            const rawS = new Date(t.start_out_time);
            const rawE = new Date(t.end_out_time);
            const clipS = rawS < monthStartDate ? monthStartDate : rawS;
            const clipE = rawE > monthEndDate ? monthEndDate : rawE;
            if (clipS < clipE) {
              rawIntervals.push({ start: clipS, end: clipE, taskId: t.id });
            }
          } else {
            totalStopMins += Number(t.stop_time_minutes) || 0;
          }
        });
        const mergedFails = mergeIntervals(rawIntervals);
        mergedFails.forEach(interval => {
          if (mach && mach.productive_start && mach.productive_end) {
            totalStopMins += calculateProductiveDowntime(interval.start, interval.end, mach.productive_start, mach.productive_end);
          } else {
            totalStopMins += Math.round((new Date(interval.end).getTime() - new Date(interval.start).getTime()) / 60000);
          }
        });
      });

      const totalOperatingHours = Math.max(0, totalAvailableHours - (totalStopMins / 60));
      const totalFailures = failureTasks.length;
      const tmdrMinutes = totalFailures > 0 ? Math.round(totalStopMins / totalFailures) : 0;
      const tmefHours = totalFailures > 0 ? Math.round(totalOperatingHours / totalFailures) : null;

      monthlyMetrics[m] = {
        totalHHLoaded: parseFloat(totalHH.toFixed(2)),
        pctHHCorrectivo,
        pctHHPreventivo,
        pctHHVarios,
        pctHHAusentismo,
        machineAvails,
        pctCumplimientoPrev,
        pctPrevReprogramados,
        pctCumplimientoAuto,
        pctAutoPostergados,
        pctTareasProgramadas,
        tmdrMinutes,
        tmefHours,
        sectorMto: {
          deposito: {
            pctPrev: sectorMto.deposito.prevProg > 0 ? Math.round((sectorMto.deposito.prevCump / sectorMto.deposito.prevProg) * 100) : null,
            pctAuto: sectorMto.deposito.autoProg > 0 ? Math.round((sectorMto.deposito.autoCump / sectorMto.deposito.autoProg) * 100) : null,
            pctRep: sectorMto.deposito.prevProg > 0 ? Math.round((sectorMto.deposito.prevRep / sectorMto.deposito.prevProg) * 100) : null,
            pctPost: sectorMto.deposito.autoProg > 0 ? Math.round((sectorMto.deposito.autoPost / sectorMto.deposito.autoProg) * 100) : null
          },
          urbantek: {
            pctPrev: sectorMto.urbantek.prevProg > 0 ? Math.round((sectorMto.urbantek.prevCump / sectorMto.urbantek.prevProg) * 100) : null,
            pctAuto: sectorMto.urbantek.autoProg > 0 ? Math.round((sectorMto.urbantek.autoCump / sectorMto.urbantek.autoProg) * 100) : null,
            pctRep: sectorMto.urbantek.prevProg > 0 ? Math.round((sectorMto.urbantek.prevRep / sectorMto.urbantek.prevProg) * 100) : null,
            pctPost: sectorMto.urbantek.autoProg > 0 ? Math.round((sectorMto.urbantek.autoPost / sectorMto.urbantek.autoProg) * 100) : null
          },
          servet: {
            pctPrev: sectorMto.servet.prevProg > 0 ? Math.round((sectorMto.servet.prevCump / sectorMto.servet.prevProg) * 100) : null,
            pctAuto: sectorMto.servet.autoProg > 0 ? Math.round((sectorMto.servet.autoCump / sectorMto.servet.autoProg) * 100) : null,
            pctRep: sectorMto.servet.prevProg > 0 ? Math.round((sectorMto.servet.prevRep / sectorMto.servet.prevProg) * 100) : null,
            pctPost: sectorMto.servet.autoProg > 0 ? Math.round((sectorMto.servet.autoPost / sectorMto.servet.autoProg) * 100) : null
          },
          produccion: {
            pctPrev: sectorMto.produccion.prevProg > 0 ? Math.round((sectorMto.produccion.prevCump / sectorMto.produccion.prevProg) * 100) : null,
            pctAuto: sectorMto.produccion.autoProg > 0 ? Math.round((sectorMto.produccion.autoCump / sectorMto.produccion.autoProg) * 100) : null,
            pctRep: sectorMto.produccion.prevProg > 0 ? Math.round((sectorMto.produccion.prevRep / sectorMto.produccion.prevProg) * 100) : null,
            pctPost: sectorMto.produccion.autoProg > 0 ? Math.round((sectorMto.produccion.autoPost / sectorMto.produccion.autoProg) * 100) : null
          }
        }
      };
    }

    return NextResponse.json({
      plant,
      scope: boardScope,
      year,
      machines: machines.map(m => ({ id: m.id, name: m.name, sector: m.sector })),
      monthlyMetrics,
      manualMetrics: manualMap,
      thresholds: threshMap
    });

  } catch (error) {
    console.error('Error fetching annual board data:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

