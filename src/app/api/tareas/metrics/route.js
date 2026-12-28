import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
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

  const prodSegments = (ps <= pe) ? [[ps, pe]] : [[0, pe], [ps, 1440]];

  // Las fechas almacenadas en SQL Server reflejan el horario de Argentina.
  // getUTCHours() y getUTCMinutes() proporcionan exactamente la hora de la jornada sin desfasaje.
  const getMidnightUTC = (d) => {
    const copy = new Date(d.getTime());
    copy.setUTCHours(24, 0, 0, 0);
    return copy;
  };

  const getMinsUTC = (d) => {
    return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  };

  let totalDowntime = 0;
  let currentStart = new Date(dStart.getTime());

  while (currentStart < dEnd) {
    let currentDayEnd = getMidnightUTC(currentStart);
    let currentSegmentEnd = currentDayEnd < dEnd ? currentDayEnd : dEnd;

    const startMins = getMinsUTC(currentStart);
    const endMins = getMinsUTC(currentSegmentEnd);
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

  const merged = [{ start: valid[0].start, end: valid[0].end, taskIds: [valid[0].taskId] }];
  for (let i = 1; i < valid.length; i++) {
    const current = valid[i];
    const prev = merged[merged.length - 1];

    if (current.start <= prev.end) {
      if (current.end > prev.end) {
        prev.end = current.end;
      }
      if (current.taskId) prev.taskIds.push(current.taskId);
    } else {
      merged.push({ start: current.start, end: current.end, taskIds: [current.taskId] });
    }
  }
  return merged;
}

function getDailyProductiveHours(startStr, endStr) {
  if (!startStr || !endStr) return null;
  const [sh, sm] = startStr.split(':').map(Number);
  const [eh, em] = endStr.split(':').map(Number);
  if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return null;

  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60; // Cruce de medianoche
  return diff / 60;
}

function getMonthsList(fromMonth, toMonth) {
  const list = [];
  let [currY, currM] = fromMonth.split('-').map(Number);
  const [endY, endM] = toMonth.split('-').map(Number);

  while (currY < endY || (currY === endY && currM <= endM)) {
    const mStr = String(currM).padStart(2, '0');
    list.push(`${currY}-${mStr}`);
    currM++;
    if (currM > 12) {
      currM = 1;
      currY++;
    }
  }
  return list;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const plant = searchParams.get('plant');

  const now = new Date();
  const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const fromMonth = searchParams.get('fromMonth') || currentYM;
  const toMonth = searchParams.get('toMonth') || fromMonth;

  if (!plant) {
    return NextResponse.json({ error: 'Planta requerida' }, { status: 400 });
  }

  try {
    const months = getMonthsList(fromMonth, toMonth);

    // 1. Obtener días hábiles guardados o por defecto para cada mes del rango
    const dbDaysRes = await query(
      `SELECT year_month, business_days FROM monthly_business_days WHERE plant = $1 AND year_month IN (SELECT value FROM string_split($2, ','))`,
      [plant, months]
    );

    const savedDaysMap = {};
    dbDaysRes.rows.forEach(r => {
      savedDaysMap[r.year_month] = r.business_days;
    });

    let totalBusinessDays = 0;
    const monthlyDaysBreakdown = {};
    months.forEach(ym => {
      const days = savedDaysMap[ym] !== undefined ? savedDaysMap[ym] : getDefaultBusinessDays(ym);
      monthlyDaysBreakdown[ym] = days;
      totalBusinessDays += days;
    });

    // Rango de fechas SQL
    const [fromY, fromM] = fromMonth.split('-');
    const startDateStr = `${fromY}-${fromM}-01`;
    const [toY, toM] = toMonth.split('-');
    const lastDayOfMonth = new Date(parseInt(toY, 10), parseInt(toM, 10), 0).getDate();
    const endDateStr = `${toY}-${toM}-${String(lastDayOfMonth).padStart(2, '0')}`;

    // Límites del período para recortar paradas que cruzan meses
    const periodStartDate = new Date(`${startDateStr}T00:00:00.000Z`);
    const periodEndDate = new Date(`${endDateStr}T23:59:59.999Z`);

    // 2. Obtener todas las máquinas activas de la planta (o de Comercio asociadas si es SL1 o SL2)
    const COMERCIO_CODES_SL1 = ['R39', 'R40', 'R43', 'R44', 'S09', 'S14'];
    const COMERCIO_CODES_SL2 = ['P12', 'Q03', 'Q07', 'G09', 'X103', 'X30', 'X53', 'X58', 'X54'];

    let machWhere = 'plant = $1 AND is_active = 1';
    let machParams = [plant];
    if (plant === 'SL2') {
      machWhere = `(plant = 'SL2' OR (plant = 'SL1' AND (${COMERCIO_CODES_SL2.map(c => `UPPER(name) LIKE '%${c}%'`).join(' OR ')}))) AND is_active = 1`;
      machParams = [];
    }

    const machinesRes = await query(
      `SELECT id, name, sector, productive_start, productive_end, plant 
       FROM machines 
       WHERE ${machWhere} 
       ORDER BY name ASC`,
      machParams
    );
    const machines = machinesRes.rows;

    // 3. Obtener paradas e intervenciones de máquinas (Approved tasks)
    // Se unifican intervalos superpuestos para evitar duplicar paradas entre operarios simultáneos
    let tasksWhere = `t.status = 'APPROVED' AND t.task_date >= $2 AND t.task_date <= $3 AND t.machine_id IS NOT NULL`;
    if (plant === 'ALL') {
      // sin filtro de planta
    } else if (plant === 'SL2') {
      tasksWhere += ` AND (t.plant = 'SL2' OR (t.plant = 'SL1' AND (${COMERCIO_CODES_SL2.map(c => `UPPER(m.name) LIKE '%${c}%'`).join(' OR ')})))`;
    } else {
      tasksWhere += ` AND t.plant = $1`;
    }

    const tasksRes = await query(
      `SELECT 
         t.id,
         t.machine_id,
         t.task_date,
         t.start_out_time,
         t.end_out_time,
         t.stop_time_minutes,
         t.total_time_minutes,
         t.nature,
         t.task_type
       FROM tasks t
       JOIN machines m ON t.machine_id = m.id
       WHERE ${tasksWhere}`,
      [plant, startDateStr, endDateStr]
    );

    // Mapear máquinas para consultar horarios productivos
    const machineConfigMap = {};
    machines.forEach(m => {
      machineConfigMap[m.id] = m;
    });

    // Agrupar tareas por máquina
    const tasksByMachine = {};
    tasksRes.rows.forEach(t => {
      if (!tasksByMachine[t.machine_id]) {
        tasksByMachine[t.machine_id] = [];
      }
      tasksByMachine[t.machine_id].push(t);
    });

    const downtimeMap = {};
    let plantFailureEventsCount = 0;
    let plantFailureStopMinutesTotal = 0;

    Object.keys(tasksByMachine).forEach(machineId => {
      const machineTasks = tasksByMachine[machineId];
      const mCfg = machineConfigMap[machineId] || {};

      let totalWorkMinutes = 0;
      const allStopIntervals = [];
      let allUnrangedStopMinutes = 0;

      const failureStopIntervals = [];
      let failureUnrangedStopMinutes = 0;
      let failureTasksWithoutInterval = 0;
      let failureTasksCount = 0;

      machineTasks.forEach(t => {
        totalWorkMinutes += Number(t.total_time_minutes || 0);

        const nat = (t.nature || '').toLowerCase();
        const ttype = (t.task_type || '').toLowerCase();
        const isFailure = (nat.includes('falla') || nat.includes('correctiv') || ttype.includes('correctiv') || ttype.includes('falla')) &&
                          !nat.includes('preventiv') &&
                          !ttype.includes('ausentismo') &&
                          !ttype.includes('no productivo');

        if (isFailure) {
          failureTasksCount += 1;
        }

        const hasInterval = t.start_out_time && t.end_out_time && new Date(t.start_out_time) < new Date(t.end_out_time);

        if (hasInterval) {
          // Acotar el intervalo de parada al período seleccionado para no contabilizar meses anteriores o posteriores
          const rawStart = new Date(t.start_out_time);
          const rawEnd = new Date(t.end_out_time);
          const clippedStart = rawStart < periodStartDate ? periodStartDate : rawStart;
          const clippedEnd = rawEnd > periodEndDate ? periodEndDate : rawEnd;

          if (clippedStart < clippedEnd) {
            allStopIntervals.push({ start: clippedStart, end: clippedEnd, taskId: t.id });
            if (isFailure) {
              failureStopIntervals.push({ start: clippedStart, end: clippedEnd, taskId: t.id });
            }
          }
        } else {
          // Tarea sin rango explícito: si tiene minutos de parada registrados
          const stopMins = Number(t.stop_time_minutes || 0);
          if (stopMins > 0) {
            allUnrangedStopMinutes += stopMins;
            if (isFailure) {
              failureUnrangedStopMinutes += stopMins;
              failureTasksWithoutInterval += 1;
            }
          }
        }
      });

      // 1. Unificar intervalos para parada total (Disponibilidad)
      const mergedAllIntervals = mergeIntervals(allStopIntervals);
      let totalMergedStopMinutes = allUnrangedStopMinutes;
      mergedAllIntervals.forEach(interval => {
        if (mCfg.productive_start && mCfg.productive_end) {
          totalMergedStopMinutes += calculateProductiveDowntime(
            interval.start,
            interval.end,
            mCfg.productive_start,
            mCfg.productive_end
          );
        } else {
          const diffMs = new Date(interval.end).getTime() - new Date(interval.start).getTime();
          totalMergedStopMinutes += Math.round(diffMs / (60 * 1000));
        }
      });

      // 2. Unificar intervalos para parada por falla (Confiabilidad TMDR / TMEF)
      const mergedFailureIntervals = mergeIntervals(failureStopIntervals);
      let totalMergedFailureStopMinutes = failureUnrangedStopMinutes;
      mergedFailureIntervals.forEach(interval => {
        if (mCfg.productive_start && mCfg.productive_end) {
          totalMergedFailureStopMinutes += calculateProductiveDowntime(
            interval.start,
            interval.end,
            mCfg.productive_start,
            mCfg.productive_end
          );
        } else {
          const diffMs = new Date(interval.end).getTime() - new Date(interval.start).getTime();
          totalMergedFailureStopMinutes += Math.round(diffMs / (60 * 1000));
        }
      });

      const failureEventsCount = failureTasksCount;

      plantFailureEventsCount += failureEventsCount;
      plantFailureStopMinutesTotal += totalMergedFailureStopMinutes;

      downtimeMap[machineId] = {
        interventions: machineTasks.length,
        failure_interventions: failureEventsCount,
        failure_stop_minutes: totalMergedFailureStopMinutes,
        stop_minutes: totalMergedStopMinutes,
        work_minutes: totalWorkMinutes
      };
    });

    // 4. Calcular la disponibilidad, TMDR y TMEF de cada máquina
    const unconfiguredMachines = [];
    const machinesAvailabilityList = machines.map(m => {
      const dailyHours = getDailyProductiveHours(m.productive_start, m.productive_end);
      const isConfigured = dailyHours !== null;

      if (!isConfigured) {
        unconfiguredMachines.push(m.name);
      }

      // Si no tiene horario personalizado configurado, se asume el estándar de 8 hs/día para cálculo operativo
      const effectiveDailyHours = isConfigured ? dailyHours : 8.0;
      const totalAvailableHours = isConfigured ? (dailyHours * totalBusinessDays) : (effectiveDailyHours * totalBusinessDays);
      const dtInfo = downtimeMap[m.id] || { interventions: 0, failure_interventions: 0, failure_stop_minutes: 0, stop_minutes: 0, work_minutes: 0 };
      const stopHours = dtInfo.stop_minutes / 60;
      const failureStopHours = dtInfo.failure_stop_minutes / 60;
      const operatingHours = Math.max(0, totalAvailableHours - failureStopHours);

      let availabilityPct = null;
      if (isConfigured && totalAvailableHours > 0) {
        availabilityPct = Math.max(0, Math.min(100, ((totalAvailableHours - stopHours) / totalAvailableHours) * 100));
      }

      const failureCount = dtInfo.failure_interventions || 0;
      const failureStopMins = dtInfo.failure_stop_minutes || 0;

      // TMDR: minutos totales de parada por falla / intervenciones correctivas
      const tmdrMinutes = failureCount > 0 ? parseFloat((failureStopMins / failureCount).toFixed(1)) : 0;
      const tmdrHours = failureCount > 0 ? parseFloat(((failureStopMins / 60.0) / failureCount).toFixed(2)) : 0;

      // TMEF: tiempo total operativo de la máquina / paradas por falla
      const tmefHours = failureCount > 0 
        ? parseFloat((operatingHours / failureCount).toFixed(1)) 
        : (operatingHours > 0 ? parseFloat(operatingHours.toFixed(1)) : null);

      return {
        id: m.id,
        name: m.name,
        sector: m.sector,
        productive_start: m.productive_start,
        productive_end: m.productive_end,
        is_configured: isConfigured,
        daily_hours: isConfigured ? dailyHours : null,
        total_available_hours: parseFloat(totalAvailableHours.toFixed(1)),
        stop_hours: parseFloat(stopHours.toFixed(1)),
        operating_hours: parseFloat(operatingHours.toFixed(1)),
        interventions: dtInfo.interventions,
        failure_interventions: failureCount,
        failure_stop_minutes: failureStopMins,
        tmdr_minutes: tmdrMinutes,
        tmdr_hours: tmdrHours,
        tmef_hours: tmefHours,
        work_minutes: dtInfo.work_minutes,
        availability_pct: availabilityPct !== null ? parseFloat(availabilityPct.toFixed(2)) : null
      };
    });

    // 5. Cálculos específicos para los KPIs de las plantas (SL2 y SL1)
    const findMachAvail = (pattern) => {
      const match = machinesAvailabilityList.find(m => m.name.toUpperCase().includes(pattern.toUpperCase()));
      return match ? match : null;
    };

    // KPIs SL2
    const kpiFL02 = findMachAvail('FL02');
    const kpiM01 = findMachAvail('M01');
    const kpiM03 = findMachAvail('M03');
    const kpiM05 = findMachAvail('M05');
    const kpiM06 = findMachAvail('M06');
    const kpiM07 = findMachAvail('M07');
    const kpiP05 = findMachAvail('P05');
    const kpiP06 = findMachAvail('P06');

    let kpiMediaP05P06 = null;
    const availP05 = kpiP05?.availability_pct;
    const availP06 = kpiP06?.availability_pct;
    if (availP05 !== null && availP05 !== undefined && availP06 !== null && availP06 !== undefined) {
      kpiMediaP05P06 = parseFloat(((availP05 + availP06) / 2).toFixed(2));
    } else if (availP05 !== null && availP05 !== undefined) {
      kpiMediaP05P06 = availP05;
    } else if (availP06 !== null && availP06 !== undefined) {
      kpiMediaP05P06 = availP06;
    }

    // KPIs SL1 - Planta
    const kpiH08 = findMachAvail('H08');
    const kpiH09 = findMachAvail('H09');
    const kpiMEP02 = findMachAvail('MEP02') || findMachAvail('MEP');
    const kpiTR04_SL1 = findMachAvail('TR04');
    const kpiP08_SL1 = findMachAvail('P08');
    const kpiP09_SL1 = findMachAvail('P09');

    let kpiMediaP08P09_SL1 = null;
    const availP08_SL1 = kpiP08_SL1?.availability_pct;
    const availP09_SL1 = kpiP09_SL1?.availability_pct;
    if (availP08_SL1 !== null && availP08_SL1 !== undefined && availP09_SL1 !== null && availP09_SL1 !== undefined) {
      kpiMediaP08P09_SL1 = parseFloat(((availP08_SL1 + availP09_SL1) / 2).toFixed(2));
    } else if (availP08_SL1 !== null && availP08_SL1 !== undefined) {
      kpiMediaP08P09_SL1 = availP08_SL1;
    } else if (availP09_SL1 !== null && availP09_SL1 !== undefined) {
      kpiMediaP08P09_SL1 = availP09_SL1;
    }

    // KPIs SL1 - Sucursal comercial San Luis (equipos atendidos por SL1: puentes grúa y autoelevadores)
    const kpiR39 = findMachAvail('R39');
    const kpiR40 = findMachAvail('R40');
    const kpiR43 = findMachAvail('R43');
    const kpiR44 = findMachAvail('R44');
    const kpiS09 = findMachAvail('S09');
    const kpiS14 = findMachAvail('S14');

    // KPIs SL2 - Sucursal comercial San Luis (equipos atendidos por SL2: guillotinas, dobladora, compresor, balanzas)
    const kpiP12 = findMachAvail('P12');
    const kpiQ03 = findMachAvail('Q03');
    const kpiQ07 = findMachAvail('Q07');
    const kpiG09 = findMachAvail('G09');
    const kpiX103 = findMachAvail('X103');
    const kpiX30 = findMachAvail('X30');
    const kpiX53 = findMachAvail('X53');
    const kpiX58 = findMachAvail('X58');
    const kpiX54 = findMachAvail('X54');

    // Tejedoras (SL1)
    const tejedoras = machinesAvailabilityList.filter(m => 
      m.name.toLowerCase().includes('tejedora') || (m.sector && m.sector.toLowerCase().includes('tejedora'))
    );
    let kpiMenorTejedoras = null;
    let kpiMenorTejedoraNombre = null;
    const validTejedoras = tejedoras.filter(m => m.availability_pct !== null && m.availability_pct !== undefined);
    if (validTejedoras.length > 0) {
      validTejedoras.sort((a, b) => a.availability_pct - b.availability_pct);
      kpiMenorTejedoras = validTejedoras[0].availability_pct;
      kpiMenorTejedoraNombre = validTejedoras[0].name;
    }

    // Puentes Grúas (Para SL1, se excluyen las de Comercio: R39, R40, R43, R44; para SL2 no hay puentes grúa de comercio)
    const puentesGruas = machinesAvailabilityList.filter(m => {
      const isPuente = m.name.toLowerCase().includes('puente') || (m.sector && m.sector.toLowerCase().includes('puente'));
      if (!isPuente) return false;
      if (plant === 'SL1') {
        const isComercio = COMERCIO_CODES_SL1.some(c => m.name.toUpperCase().includes(c));
        return !isComercio;
      }
      return true;
    });
    let kpiMenorPuentesGruas = null;
    let kpiMenorPuenteGruaNombre = null;
    const validPuentes = puentesGruas.filter(m => m.availability_pct !== null && m.availability_pct !== undefined);
    if (validPuentes.length > 0) {
      validPuentes.sort((a, b) => a.availability_pct - b.availability_pct);
      kpiMenorPuentesGruas = validPuentes[0].availability_pct;
      kpiMenorPuenteGruaNombre = validPuentes[0].name;
    }

    // Autoelevadores SL2 (filtro por nombre genérico)
    const autoelevadores = machinesAvailabilityList.filter(m => 
      m.name.toLowerCase().includes('autoelevador') || (m.sector && m.sector.toLowerCase().includes('autoelevador'))
    );
    let kpiMediaAutoelevadores = null;
    const validAutoAvail = autoelevadores.map(m => m.availability_pct).filter(v => v !== null && v !== undefined);
    if (validAutoAvail.length > 0) {
      const sumAuto = validAutoAvail.reduce((acc, curr) => acc + curr, 0);
      kpiMediaAutoelevadores = parseFloat((sumAuto / validAutoAvail.length).toFixed(2));
    }

    // Autoelevadores SL1 — S16 y SA02 específicamente
    const kpiS16 = findMachAvail('S16');
    const kpiSA02 = findMachAvail('SA02');
    const autoelevadoresSL1 = [kpiS16, kpiSA02].filter(m => m !== null && m !== undefined);
    let kpiMediaAutoelevadoresSL1 = null;
    const validAutoSL1 = autoelevadoresSL1.map(m => m.availability_pct).filter(v => v !== null && v !== undefined);
    if (validAutoSL1.length > 0) {
      const sumAutoSL1 = validAutoSL1.reduce((acc, curr) => acc + curr, 0);
      kpiMediaAutoelevadoresSL1 = parseFloat((sumAutoSL1 / validAutoSL1.length).toFixed(2));
    }

    // KPIs RAM
    const kpiH06 = findMachAvail('H06');
    const kpiREC01 = findMachAvail('REC01');
    const kpiREC02 = findMachAvail('REC02');
    const kpiMEP01 = findMachAvail('MEP01');
    const kpiP04 = findMachAvail('P04');
    const kpiTR02 = findMachAvail('TR02');
    const kpiTR03 = findMachAvail('TR03');
    const kpiTR04 = findMachAvail('TR04');
    const kpiDRUIDS01 = findMachAvail('DRUIDS01') || findMachAvail('DRUIDS');

    // Media REC01-REC02
    let kpiMediaREC01REC02 = null;
    const availREC01 = kpiREC01?.availability_pct;
    const availREC02 = kpiREC02?.availability_pct;
    if (availREC01 !== null && availREC01 !== undefined && availREC02 !== null && availREC02 !== undefined) {
      kpiMediaREC01REC02 = parseFloat(((availREC01 + availREC02) / 2).toFixed(2));
    } else if (availREC01 !== null && availREC01 !== undefined) {
      kpiMediaREC01REC02 = availREC01;
    } else if (availREC02 !== null && availREC02 !== undefined) {
      kpiMediaREC01REC02 = availREC02;
    }

    // Autoelevadores RAM — S05, S06, S07 específicamente
    const kpiS05 = findMachAvail('S05');
    const kpiS06 = findMachAvail('S06');
    const kpiS07 = findMachAvail('S07');
    const autoelevadoresRAM = [kpiS05, kpiS06, kpiS07].filter(m => m !== null && m !== undefined);
    let kpiMediaAutoelevadoresRAM = null;
    const validAutoRAM = autoelevadoresRAM.map(m => m.availability_pct).filter(v => v !== null && v !== undefined);
    if (validAutoRAM.length > 0) {
      const sumAutoRAM = validAutoRAM.reduce((acc, curr) => acc + curr, 0);
      kpiMediaAutoelevadoresRAM = parseFloat((sumAutoRAM / validAutoRAM.length).toFixed(2));
    }

    // Consulta de paradas específicas por líneas para DRUIDS01 (RAM)
    // Buscamos el objeto de máquina ya cargado para evitar JOIN con posible incompatibilidad de tipos
    const druidsMachineObj = machines.find(m => m.name && m.name.toUpperCase().includes('DRUIDS'));

    let druidsLineBreakdown = [];
    let kpiDRUIDS01_Final = null;

    if (druidsMachineObj) {
      let druidsTasksRows = [];
      try {
        const druidsTasksRes = await query(
          `SELECT stop_time_minutes, affected_lines, description
           FROM tasks
           WHERE status = 'APPROVED'
             AND machine_id = $1
             AND task_date >= $2 AND task_date <= $3`,
          [druidsMachineObj.id, startDateStr, endDateStr]
        );
        druidsTasksRows = druidsTasksRes.rows;
      } catch(e) {
        console.error('Error fetching DRUIDS01 tasks:', e.message);
      }

      const druidsLineStopMinutes = { 1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0, 8:0 };
      let druidsFullEquipoStopMinutes = 0;

      druidsTasksRows.forEach(r => {
        const stopMins = parseInt(r.stop_time_minutes || 0, 10);
        if (stopMins <= 0) return;

        // Parsear affected_lines desde JSON si es string, o usarlo directamente
        let affLines = [];
        try {
          affLines = typeof r.affected_lines === 'string'
            ? JSON.parse(r.affected_lines)
            : (Array.isArray(r.affected_lines) ? r.affected_lines : []);
        } catch(e) { affLines = []; }

        const affText = (affLines.join(' ') + ' ' + (r.description || '')).toLowerCase();
        const isFullEquipo = affText.includes('equipo completo') || affText.includes('todo el equipo');

        if (isFullEquipo) {
          // Opción B: Resta horas únicamente al indicador general de la máquina
          druidsFullEquipoStopMinutes += stopMins;
        } else {
          let foundLine = false;
          for (let i = 1; i <= 8; i++) {
            if (affText.includes(`línea ${i}`) || affText.includes(`linea ${i}`)) {
              druidsLineStopMinutes[i] += stopMins;
              foundLine = true;
            }
          }
          // Si la tarea no indicó línea específica, afecta el general
          if (!foundLine) {
            druidsFullEquipoStopMinutes += stopMins;
          }
        }
      });

      const druidsMachineAvail = findMachAvail('DRUIDS01') || findMachAvail('DRUIDS');
      if (druidsMachineAvail && druidsMachineAvail.is_configured && druidsMachineAvail.total_available_hours > 0) {
        const totalAvailHs = druidsMachineAvail.total_available_hours;

        let sumLinePcts = 0;
        for (let i = 1; i <= 8; i++) {
          const lineStopHs = (druidsLineStopMinutes[i] || 0) / 60.0;
          const linePct = Math.max(0, Math.min(100, ((totalAvailHs - lineStopHs) / totalAvailHs) * 100));
          const roundedLinePct = parseFloat(linePct.toFixed(2));
          sumLinePcts += roundedLinePct;
          druidsLineBreakdown.push({
            line: `Línea ${i}`,
            availability_pct: roundedLinePct,
            stop_hours: parseFloat(lineStopHs.toFixed(2))
          });
        }

        const lineAvgPct = sumLinePcts / 8.0;
        const fullEquipoStopHs = druidsFullEquipoStopMinutes / 60.0;
        const fullEquipoPenaltyPct = (fullEquipoStopHs / totalAvailHs) * 100;

        const finalGeneralPct = Math.max(0, Math.min(100, lineAvgPct - fullEquipoPenaltyPct));
        kpiDRUIDS01_Final = parseFloat(finalGeneralPct.toFixed(2));
      }
    }

    // KPIs PIL
    const kpiP10 = findMachAvail('P10');
    const kpiS11 = findMachAvail('S11');

    // KPIs RIV (5 Equipos Clave)
    const kpiP11 = findMachAvail('P11');
    const kpiR50 = findMachAvail('R50');
    const kpiR51 = findMachAvail('R51');
    const kpiS12 = findMachAvail('S12');
    const kpiQ05 = findMachAvail('Q05');

    // KPIs CBA (48 Máquinas)
    const cbaCodes = [
      'H01','H02','H03','H04','H07','P03','T01','S02','S03','S04','PL01',
      'SR01','SR07','SR11','SR13','SR02','SR03','U01','G07','Q01','Q02',
      'R03','R04','R05','R06','R20','R21','R22','R07','R08','R09','R10',
      'R11','R12','R13','R14','R15','R16','R17','R18','R19','R23','R24',
      'UR07','UR13','UR15','UR16','X100'
    ];
    const cbaKpisObj = {};
    cbaCodes.forEach(code => {
      const match = findMachAvail(code);
      cbaKpisObj[code] = match ? match.availability_pct : null;
    });

    // 6. Horas Hombre (HH) Metrics - PARTICIÓN COMPLETA SIN PÉRDIDA DE HORAS


    const hhRes = await query(
      `SELECT 
         t.task_type,
         t.nature,
         t.category,
         t.man_hours,
         t.total_time_minutes,
         t.companions
       FROM tasks t
       WHERE t.status = 'APPROVED'
         AND ($1 = 'ALL' OR t.plant = $1)
         AND t.task_date >= $2 AND t.task_date <= $3`,
      [plant, startDateStr, endDateStr]
    );

    let hhCorrectivo = 0;
    let hhPreventivo = 0;
    let hhVarios = 0;
    let hhAusentismo = 0;

    const hhPreventivoBreakdown = {};
    const hhVariosBreakdown = {};
    const hhAusentismoBreakdown = {};

    const PREVENTIVE_PATTERNS = [
      'preventivo', 'preventivos', 'condicional', 'semanal', 'mensual', 'trimestral', 'semestral', 'anual',
      'inspeccion', 'inspección', 'mejora', 'mejoras', 'montaje'
    ];

    hhRes.rows.forEach(r => {
      let compsCount = 0;
      if (r.companions) {
        try {
          const comps = typeof r.companions === 'string' ? JSON.parse(r.companions) : r.companions;
          if (Array.isArray(comps)) compsCount = comps.length;
        } catch (e) {}
      }

      // Calcular horas de esta tarea (usar minutos reales ajustados por operarios acompañantes)
      let taskHH = 0;
      if (r.total_time_minutes !== null && r.total_time_minutes !== undefined && !isNaN(parseFloat(r.total_time_minutes))) {
        taskHH = (parseFloat(r.total_time_minutes) / 60.0) * (compsCount + 1);
      } else if (r.man_hours !== null && r.man_hours !== undefined && !isNaN(parseFloat(r.man_hours))) {
        taskHH = parseFloat(r.man_hours);
      }

      const natureLower = (r.nature || '').toLowerCase();
      const typeLower = (r.task_type || '').toLowerCase();
      const catName = r.category ? r.category.trim() : 'Sin subcategoría';

      // Clasificación exhaustiva (if / else if / else if / else)
      if (typeLower.includes('ausentismo') || typeLower.includes('no productivo')) {
        // 13) Ausentismo
        hhAusentismo += taskHH;
        const ausName = r.category && r.category.trim() ? r.category.trim() : 'Sin subcategoría';
        hhAusentismoBreakdown[ausName] = (hhAusentismoBreakdown[ausName] || 0) + taskHH;
      } else if ((natureLower.includes('falla') || natureLower.includes('correctiv') || typeLower.includes('correctiv') || typeLower.includes('falla')) && !natureLower.includes('preventiv')) {
        // 10) Trabajos Correctivos (Falla)
        hhCorrectivo += taskHH;
      } else if (PREVENTIVE_PATTERNS.some(p => natureLower.includes(p))) {
        // 11) Trabajos Preventivos
        hhPreventivo += taskHH;
        const prevName = r.nature && r.nature.trim() ? r.nature.trim() : (r.category && r.category.trim() ? r.category.trim() : 'Preventivo sin especificar');
        hhPreventivoBreakdown[prevName] = (hhPreventivoBreakdown[prevName] || 0) + taskHH;
      } else {
        // 12) Trabajos Varios (Mantenimiento Edilicio / Varios + tareas de máquinas con otra naturaleza)
        hhVarios += taskHH;
        const varName = r.category && r.category.trim() 
          ? r.category.trim() 
          : (r.nature && r.nature.trim() ? r.nature.trim() : (r.task_type && r.task_type.trim() ? r.task_type.trim() : 'Varios / Sin especificar'));
        hhVariosBreakdown[varName] = (hhVariosBreakdown[varName] || 0) + taskHH;
      }
    });

    const totalHHLoaded = hhCorrectivo + hhPreventivo + hhVarios + hhAusentismo;

    const pctHHCorrectivo = totalHHLoaded > 0 ? parseFloat(((hhCorrectivo / totalHHLoaded) * 100).toFixed(2)) : 0;
    const pctHHPreventivo = totalHHLoaded > 0 ? parseFloat(((hhPreventivo / totalHHLoaded) * 100).toFixed(2)) : 0;
    const pctHHVarios = totalHHLoaded > 0 ? parseFloat(((hhVarios / totalHHLoaded) * 100).toFixed(2)) : 0;
    const pctHHAusentismo = totalHHLoaded > 0 ? parseFloat(((hhAusentismo / totalHHLoaded) * 100).toFixed(2)) : 0;

    // Métricas por operario (incluyendo operario titular y acompañantes)
    const qTasksOp = `
      SELECT 
        t.id,
        t.operator_id,
        o.full_name as operator_name,
        t.companions,
        COALESCE(t.total_time_minutes, 0) as total_time_minutes
      FROM tasks t
      JOIN users o ON t.operator_id = o.id
      WHERE t.status = 'APPROVED'
        AND ($1 = 'ALL' OR t.plant = $1)
        AND t.task_date >= $2 AND t.task_date <= $3
    `;
    const resTasksOp = await query(qTasksOp, [plant, startDateStr, endDateStr]);

    // Consultar todos los usuarios para resolver nombres de acompañantes
    const usersMapRes = await query(`SELECT id, full_name FROM users`);
    const usersNameMap = new Map();
    usersMapRes.rows.forEach(u => usersNameMap.set(u.id, u.full_name));

    const operatorMetricsMap = new Map();
    resTasksOp.rows.forEach(t => {
      const mins = parseFloat(t.total_time_minutes) || 0;
      const hh = mins / 60.0;

      // 1. Operario principal
      const mainOpName = t.operator_name;
      if (!operatorMetricsMap.has(mainOpName)) {
        operatorMetricsMap.set(mainOpName, { operator_name: mainOpName, total_tasks: 0, total_minutes: 0, total_hh: 0 });
      }
      const mainEntry = operatorMetricsMap.get(mainOpName);
      mainEntry.total_tasks += 1;
      mainEntry.total_minutes += mins;
      mainEntry.total_hh += hh;

      // 2. Acompañantes
      if (t.companions) {
        try {
          const comps = typeof t.companions === 'string' ? JSON.parse(t.companions) : t.companions;
          if (Array.isArray(comps)) {
            comps.forEach(cId => {
              if (cId && cId !== t.operator_id) {
                const compName = usersNameMap.get(cId) || 'Operario Desconocido';
                if (!operatorMetricsMap.has(compName)) {
                  operatorMetricsMap.set(compName, { operator_name: compName, total_tasks: 0, total_minutes: 0, total_hh: 0 });
                }
                const compEntry = operatorMetricsMap.get(compName);
                compEntry.total_tasks += 1;
                compEntry.total_minutes += mins;
                compEntry.total_hh += hh;
              }
            });
          }
        } catch (e) {}
      }
    });

    const operatorMetricsList = Array.from(operatorMetricsMap.values())
      .sort((a, b) => b.total_minutes - a.total_minutes);

    // 7. Cálculo de Indicadores de Confiabilidad y Mantenibilidad (TMDR y TMEF) a nivel de planta
    let totalPlantOperatingHours = 0;
    let totalPlantAvailableHours = 0;
    machinesAvailabilityList.forEach(m => {
      if (m.total_available_hours > 0) {
        totalPlantAvailableHours += m.total_available_hours;
        totalPlantOperatingHours += (m.operating_hours || 0);
      }
    });

    const plantTotalFailures = plantFailureEventsCount;
    const plantTotalFailureStopMins = plantFailureStopMinutesTotal;

    // TMDR: minutos totales de parada por falla / intervenciones correctivas
    const plantTMDR_Minutes = plantTotalFailures > 0 ? parseFloat((plantTotalFailureStopMins / plantTotalFailures).toFixed(1)) : 0;
    const plantTMDR_Hours = plantTotalFailures > 0 ? parseFloat(((plantTotalFailureStopMins / 60.0) / plantTotalFailures).toFixed(2)) : 0;

    // TMEF: tiempo total operativo acumulado de los equipos / paradas por falla
    const plantTMEF_Hours = plantTotalFailures > 0 
      ? parseFloat((totalPlantOperatingHours / plantTotalFailures).toFixed(1)) 
      : (totalPlantOperatingHours > 0 ? parseFloat(totalPlantOperatingHours.toFixed(1)) : null);

    const reliabilityMetrics = {
      tmdr_minutes: plantTMDR_Minutes,
      tmdr_hours: plantTMDR_Hours,
      tmef_hours: plantTMEF_Hours,
      total_failures: plantTotalFailures,
      total_stop_minutes: plantTotalFailureStopMins,
      total_operating_hours: parseFloat(totalPlantOperatingHours.toFixed(1)),
      total_available_hours: parseFloat(totalPlantAvailableHours.toFixed(1)),
      total_machines_evaluated: machinesAvailabilityList.length
    };

    // Indicadores de Cumplimiento Preventivo, Autónomo y Tareas Programadas para la planta y meses seleccionados
    const createEmptyCompliance = () => ({
      preventivos: {
        total_programadas: 0,
        total_cumplidas: 0,
        total_reprogramadas: 0,
        porcentaje_cumplimiento: null,
        porcentaje_reprogramado: null,
        meta: 100,
        cumple: false
      },
      autonomos: {
        total_programadas: 0,
        total_cumplidas: 0,
        total_postergadas: 0,
        porcentaje_cumplimiento: null,
        porcentaje_postergado: null,
        desglose_postergados: [],
        meta: 90,
        cumple: false
      }
    });

    const mtoComplianceComercio = createEmptyCompliance();
    const mtoComplianceComercioSL2 = createEmptyCompliance();

    // Compliance por sectores para CBA (Deposito, Planta, Producción, Urbantek)
    const cbaSectorCompliance = {
      deposito: createEmptyCompliance(),
      planta: createEmptyCompliance(),
      produccion: createEmptyCompliance(),
      urbantek: createEmptyCompliance()
    };

    const mtoCompliance = {
      preventivos: {
        total_programadas: 0,
        total_cumplidas: 0,
        total_reprogramadas: 0,
        porcentaje_cumplimiento: null,
        porcentaje_reprogramado: null,
        meta: 100,
        cumple: false
      },
      autonomos: {
        total_programadas: 0,
        total_cumplidas: 0,
        total_postergadas: 0,
        porcentaje_cumplimiento: null,
        porcentaje_postergado: null,
        desglose_postergados: [],
        meta: 90,
        cumple: false
      },
      tareas_programadas: {
        total_programadas: 0,
        total_cumplidas: 0,
        porcentaje_cumplimiento: null,
        meta: 85,
        cumple: false
      }
    };

    try {
      await initMantenimientoTables();

      // En mtoRes (planta general):
      // Si la planta es SL1, se excluyen sus máquinas de comercio (COMERCIO_CODES_SL1)
      // Si la planta es SL2, se excluyen sus máquinas de comercio (COMERCIO_CODES_SL2)
      let plantExcludeComercioClause = '';
      if (plant === 'SL1') {
        const inCodes = COMERCIO_CODES_SL1.map(c => `'${c}'`).join(',');
        const likeCodes = COMERCIO_CODES_SL1.map(c => `UPPER(p.nombre_equipo) NOT LIKE '%${c}%'`).join(' AND ');
        plantExcludeComercioClause = ` AND (UPPER(p.codigo_equipo) NOT IN (${inCodes}) AND ${likeCodes})`;
      } else if (plant === 'SL2') {
        const inCodes = COMERCIO_CODES_SL2.map(c => `'${c}'`).join(',');
        const likeCodes = COMERCIO_CODES_SL2.map(c => `UPPER(p.nombre_equipo) NOT LIKE '%${c}%'`).join(' AND ');
        plantExcludeComercioClause = ` AND (UPPER(p.codigo_equipo) NOT IN (${inCodes}) AND ${likeCodes})`;
      }

      const mtoRes = await query(`
        SELECT 
          p.tipo_mantenimiento,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 THEN 1 ELSE 0 END), 0) as total_programadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.estado_cumplimiento = 1 AND (e.es_reprogramado = 0 OR e.es_reprogramado IS NULL) THEN 1 ELSE 0 END), 0) as total_cumplidas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_reprogramado = 1 THEN 1 ELSE 0 END), 0) as total_reprogramadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 THEN 1 ELSE 0 END), 0) as total_postergadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Carencia de personal' THEN 1 ELSE 0 END), 0) as post_carencia_personal,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Necesidad productiva' THEN 1 ELSE 0 END), 0) as post_necesidad_productiva,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Maquina sin uso' THEN 1 ELSE 0 END), 0) as post_maquina_sin_uso
        FROM mto_programacion_mes p
        JOIN mto_detalles_programacion_semanal d ON p.id_programacion = d.id_programacion
        LEFT JOIN mto_registro_ejecucion e ON d.id_detalle = e.id_detalle
        WHERE ($1 = 'ALL' OR p.ubicacion_planta = $1)
          ${plantExcludeComercioClause}
          AND (CONCAT(p.anio, '-', RIGHT(CONCAT('0', p.mes), 2)) IN (SELECT value FROM string_split($2, ',')))
        GROUP BY p.tipo_mantenimiento
      `, [plant, months.join(',')]);

      // Query para cumplimiento de Unidad Comercial San Luis atendidas por SL1 (R39, R40, R43, R44, S09, S14)
      const sl1InCodes = COMERCIO_CODES_SL1.map(c => `'${c}'`).join(',');
      const sl1LikeCodes = COMERCIO_CODES_SL1.map(c => `UPPER(p.nombre_equipo) LIKE '%${c}%'`).join(' OR ');
      const mtoComercioRes = await query(`
        SELECT 
          p.tipo_mantenimiento,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 THEN 1 ELSE 0 END), 0) as total_programadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.estado_cumplimiento = 1 AND (e.es_reprogramado = 0 OR e.es_reprogramado IS NULL) THEN 1 ELSE 0 END), 0) as total_cumplidas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_reprogramado = 1 THEN 1 ELSE 0 END), 0) as total_reprogramadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 THEN 1 ELSE 0 END), 0) as total_postergadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Carencia de personal' THEN 1 ELSE 0 END), 0) as post_carencia_personal,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Necesidad productiva' THEN 1 ELSE 0 END), 0) as post_necesidad_productiva,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Maquina sin uso' THEN 1 ELSE 0 END), 0) as post_maquina_sin_uso
        FROM mto_programacion_mes p
        JOIN mto_detalles_programacion_semanal d ON p.id_programacion = d.id_programacion
        LEFT JOIN mto_registro_ejecucion e ON d.id_detalle = e.id_detalle
        WHERE (p.ubicacion_planta = 'SL1' OR p.ubicacion_planta = 'SL2')
          AND (UPPER(p.codigo_equipo) IN (${sl1InCodes}) OR ${sl1LikeCodes})
          AND (CONCAT(p.anio, '-', RIGHT(CONCAT('0', p.mes), 2)) IN (SELECT value FROM string_split($1, ',')))
        GROUP BY p.tipo_mantenimiento
      `, [months.join(',')]);

      mtoComercioRes.rows.forEach(r => {
        const prog = parseInt(r.total_programadas || 0, 10);
        const cump = parseInt(r.total_cumplidas || 0, 10);
        const rep = parseInt(r.total_reprogramadas || 0, 10);
        const pct = prog > 0 ? Math.round((cump / prog) * 100) : null;
        const pctRep = prog > 0 ? Math.round((rep / prog) * 100) : null;
        if (r.tipo_mantenimiento === 'PREVENTIVO') {
          mtoComplianceComercio.preventivos = {
            total_programadas: prog,
            total_cumplidas: cump,
            total_reprogramadas: rep,
            porcentaje_cumplimiento: pct,
            porcentaje_reprogramado: pctRep,
            meta: 100,
            cumple: pct === 100
          };
        } else if (r.tipo_mantenimiento === 'AUTONOMO') {
          const post = parseInt(r.total_postergadas || 0, 10);
          const pctPost = prog > 0 ? Math.round((post / prog) * 100) : null;
          mtoComplianceComercio.autonomos = {
            total_programadas: prog,
            total_cumplidas: cump,
            total_postergadas: post,
            porcentaje_cumplimiento: pct,
            porcentaje_postergado: pctPost,
            desglose_postergados: [
              { motivo: 'Carencia de personal', cantidad: parseInt(r.post_carencia_personal || 0, 10) },
              { motivo: 'Necesidad productiva', cantidad: parseInt(r.post_necesidad_productiva || 0, 10) },
              { motivo: 'Maquina sin uso', cantidad: parseInt(r.post_maquina_sin_uso || 0, 10) }
            ],
            meta: 90,
            cumple: pct !== null && pct >= 90
          };
        }
      });

      // Query para cumplimiento de Unidad Comercial San Luis atendidas por SL2 (P12, Q03, Q07, G09, X103, X30, X53, X58, X54)
      const sl2InCodes = COMERCIO_CODES_SL2.map(c => `'${c}'`).join(',');
      const sl2LikeCodes = COMERCIO_CODES_SL2.map(c => `UPPER(p.nombre_equipo) LIKE '%${c}%'`).join(' OR ');
      const mtoComercioSL2Res = await query(`
        SELECT 
          p.tipo_mantenimiento,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 THEN 1 ELSE 0 END), 0) as total_programadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.estado_cumplimiento = 1 AND (e.es_reprogramado = 0 OR e.es_reprogramado IS NULL) THEN 1 ELSE 0 END), 0) as total_cumplidas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_reprogramado = 1 THEN 1 ELSE 0 END), 0) as total_reprogramadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 THEN 1 ELSE 0 END), 0) as total_postergadas,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Carencia de personal' THEN 1 ELSE 0 END), 0) as post_carencia_personal,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Necesidad productiva' THEN 1 ELSE 0 END), 0) as post_necesidad_productiva,
          COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Maquina sin uso' THEN 1 ELSE 0 END), 0) as post_maquina_sin_uso
        FROM mto_programacion_mes p
        JOIN mto_detalles_programacion_semanal d ON p.id_programacion = d.id_programacion
        LEFT JOIN mto_registro_ejecucion e ON d.id_detalle = e.id_detalle
        WHERE (p.ubicacion_planta = 'SL2' OR p.ubicacion_planta = 'SL1')
          AND (UPPER(p.codigo_equipo) IN (${sl2InCodes}) OR ${sl2LikeCodes})
          AND (CONCAT(p.anio, '-', RIGHT(CONCAT('0', p.mes), 2)) IN (SELECT value FROM string_split($1, ',')))
        GROUP BY p.tipo_mantenimiento
      `, [months.join(',')]);

      mtoComercioSL2Res.rows.forEach(r => {
        const prog = parseInt(r.total_programadas || 0, 10);
        const cump = parseInt(r.total_cumplidas || 0, 10);
        const rep = parseInt(r.total_reprogramadas || 0, 10);
        const pct = prog > 0 ? Math.round((cump / prog) * 100) : null;
        const pctRep = prog > 0 ? Math.round((rep / prog) * 100) : null;
        if (r.tipo_mantenimiento === 'PREVENTIVO') {
          mtoComplianceComercioSL2.preventivos = {
            total_programadas: prog,
            total_cumplidas: cump,
            total_reprogramadas: rep,
            porcentaje_cumplimiento: pct,
            porcentaje_reprogramado: pctRep,
            meta: 100,
            cumple: pct === 100
          };
        } else if (r.tipo_mantenimiento === 'AUTONOMO') {
          const post = parseInt(r.total_postergadas || 0, 10);
          const pctPost = prog > 0 ? Math.round((post / prog) * 100) : null;
          mtoComplianceComercioSL2.autonomos = {
            total_programadas: prog,
            total_cumplidas: cump,
            total_postergadas: post,
            porcentaje_cumplimiento: pct,
            porcentaje_postergado: pctPost,
            desglose_postergados: [
              { motivo: 'Carencia de personal', cantidad: parseInt(r.post_carencia_personal || 0, 10) },
              { motivo: 'Necesidad productiva', cantidad: parseInt(r.post_necesidad_productiva || 0, 10) },
              { motivo: 'Maquina sin uso', cantidad: parseInt(r.post_maquina_sin_uso || 0, 10) }
            ],
            meta: 90,
            cumple: pct !== null && pct >= 90
          };
        }
      });

      mtoRes.rows.forEach(r => {
        const prog = parseInt(r.total_programadas || 0, 10);
        const cump = parseInt(r.total_cumplidas || 0, 10);
        const rep = parseInt(r.total_reprogramadas || 0, 10);
        const pct = prog > 0 ? Math.round((cump / prog) * 100) : null;
        const pctRep = prog > 0 ? Math.round((rep / prog) * 100) : null;
        if (r.tipo_mantenimiento === 'PREVENTIVO') {
          mtoCompliance.preventivos = {
            total_programadas: prog,
            total_cumplidas: cump,
            total_reprogramadas: rep,
            porcentaje_cumplimiento: pct,
            porcentaje_reprogramado: pctRep,
            meta: 100,
            cumple: pct === 100
          };
        } else if (r.tipo_mantenimiento === 'AUTONOMO') {
          const post = parseInt(r.total_postergadas || 0, 10);
          const pctPost = prog > 0 ? Math.round((post / prog) * 100) : null;
          mtoCompliance.autonomos = {
            total_programadas: prog,
            total_cumplidas: cump,
            total_postergadas: post,
            porcentaje_cumplimiento: pct,
            porcentaje_postergado: pctPost,
            desglose_postergados: [
              { motivo: 'Carencia de personal', cantidad: parseInt(r.post_carencia_personal || 0, 10) },
              { motivo: 'Necesidad productiva', cantidad: parseInt(r.post_necesidad_productiva || 0, 10) },
              { motivo: 'Maquina sin uso', cantidad: parseInt(r.post_maquina_sin_uso || 0, 10) }
            ],
            meta: 90,
            cumple: pct !== null && pct >= 90
          };
        }
      });

      // Cálculo de cumplimiento por sectores para CBA (Deposito, Urbantek, Servet, Producción)
      if (plant === 'CBA' || plant === 'ALL') {
        const cbaSectorsRes = await query(`
          SELECT 
            p.tipo_mantenimiento,
            m.sector,
            COALESCE(SUM(CASE WHEN d.estado_programado = 1 THEN 1 ELSE 0 END), 0) as total_programadas,
            COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.estado_cumplimiento = 1 AND (e.es_reprogramado = 0 OR e.es_reprogramado IS NULL) THEN 1 ELSE 0 END), 0) as total_cumplidas,
            COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_reprogramado = 1 THEN 1 ELSE 0 END), 0) as total_reprogramadas,
            COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 THEN 1 ELSE 0 END), 0) as total_postergadas,
            COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Carencia de personal' THEN 1 ELSE 0 END), 0) as post_carencia_personal,
            COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Necesidad productiva' THEN 1 ELSE 0 END), 0) as post_necesidad_productiva,
            COALESCE(SUM(CASE WHEN d.estado_programado = 1 AND e.es_postergado = 1 AND e.motivo_postergacion = 'Maquina sin uso' THEN 1 ELSE 0 END), 0) as post_maquina_sin_uso
          FROM mto_programacion_mes p
          JOIN mto_detalles_programacion_semanal d ON p.id_programacion = d.id_programacion
          LEFT JOIN mto_registro_ejecucion e ON d.id_detalle = e.id_detalle
          LEFT JOIN machines m ON (
            m.plant = 'CBA' 
            AND (
              UPPER(m.name) = UPPER(p.codigo_equipo)
              OR UPPER(m.name) LIKE UPPER(p.codigo_equipo) + ' - %'
              OR UPPER(m.name) LIKE '% ' + UPPER(p.codigo_equipo) + ' - %'
              OR UPPER(m.name) LIKE '% ' + UPPER(p.codigo_equipo) + '%'
            )
          )
          WHERE p.ubicacion_planta = 'CBA'
            AND (CONCAT(p.anio, '-', RIGHT(CONCAT('0', p.mes), 2)) IN (SELECT value FROM string_split($1, ',')))
          GROUP BY p.tipo_mantenimiento, m.sector
        `, [months.join(',')]);

        const normalizeSectorKey = (s) => {
          if (!s) return null;
          const clean = s.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
          if (clean === 'deposito') return 'deposito';
          if (clean === 'planta') return 'planta';
          if (clean === 'produccion') return 'produccion';
          if (clean === 'urbantek') return 'urbantek';
          return null;
        };

        cbaSectorsRes.rows.forEach(r => {
          const secKey = normalizeSectorKey(r.sector);
          if (!secKey || !cbaSectorCompliance[secKey]) return;

          const prog = parseInt(r.total_programadas || 0, 10);
          const cump = parseInt(r.total_cumplidas || 0, 10);
          const rep = parseInt(r.total_reprogramadas || 0, 10);
          const pct = prog > 0 ? Math.round((cump / prog) * 100) : null;
          const pctRep = prog > 0 ? Math.round((rep / prog) * 100) : null;

          if (r.tipo_mantenimiento === 'PREVENTIVO') {
            cbaSectorCompliance[secKey].preventivos = {
              total_programadas: prog,
              total_cumplidas: cump,
              total_reprogramadas: rep,
              porcentaje_cumplimiento: pct,
              porcentaje_reprogramado: pctRep,
              meta: 100,
              cumple: pct === 100
            };
          } else if (r.tipo_mantenimiento === 'AUTONOMO') {
            const post = parseInt(r.total_postergadas || 0, 10);
            const pctPost = prog > 0 ? Math.round((post / prog) * 100) : null;
            cbaSectorCompliance[secKey].autonomos = {
              total_programadas: prog,
              total_cumplidas: cump,
              total_postergadas: post,
              porcentaje_cumplimiento: pct,
              porcentaje_postergado: pctPost,
              desglose_postergados: [
                { motivo: 'Carencia de personal', cantidad: parseInt(r.post_carencia_personal || 0, 10) },
                { motivo: 'Necesidad productiva', cantidad: parseInt(r.post_necesidad_productiva || 0, 10) },
                { motivo: 'Maquina sin uso', cantidad: parseInt(r.post_maquina_sin_uso || 0, 10) }
              ],
              meta: 90,
              cumple: pct !== null && pct >= 90
            };
          }
        });
      }

      // Cálculo de Tareas Programadas para la planta y meses seleccionados
      const tpRes = await query(`
        SELECT 
          COUNT(*) as total_programadas,
          COALESCE(SUM(CASE WHEN estado_cumplimiento = 1 THEN 1 ELSE 0 END), 0) as total_cumplidas
        FROM mto_tareas_programadas
        WHERE ($1 = 'ALL' OR planta = $1)
          AND (CONCAT(anio, '-', RIGHT(CONCAT('0', mes), 2)) IN (SELECT value FROM string_split($2, ',')))
      `, [plant, months.join(',')]);

      if (tpRes.rows.length > 0) {
        const tpProg = parseInt(tpRes.rows[0].total_programadas || 0, 10);
        const tpCump = parseInt(tpRes.rows[0].total_cumplidas || 0, 10);
        const tpPct = tpProg > 0 ? Math.round((tpCump / tpProg) * 100) : null;
        mtoCompliance.tareas_programadas = {
          total_programadas: tpProg,
          total_cumplidas: tpCump,
          porcentaje_cumplimiento: tpPct,
          meta: 85,
          cumple: tpPct !== null && tpPct >= 85
        };
      }
    } catch (e) {
      console.error('Error calculando cumplimiento MTO en métricas:', e);
    }

    return NextResponse.json({
      fromMonth,
      toMonth,
      months,
      totalBusinessDays,
      monthlyDaysBreakdown,
      unconfiguredMachines,
      reliabilityMetrics,
      mtoCompliance,
      pyKPIs: (() => {
        const findAvail = (code) => {
          const found = machinesAvailabilityList.find(m =>
            (m.name || '').toUpperCase().startsWith(code.toUpperCase() + ' ') ||
            (m.name || '').toUpperCase() === code.toUpperCase() ||
            (m.name || '').toUpperCase().includes(code.toUpperCase())
          );
          return found ? found.availability_pct : null;
        };
        const clavos = [findAvail('CLA01'), findAvail('PU01'), findAvail('EM01')].filter(v => v !== null);
        return {
          reliabilityMetrics,
          disponibilidadP13: findAvail('P13'),
          menorDisponibilidadClavos: clavos.length > 0 ? Math.min(...clavos) : null,
          disponibilidadTR01: findAvail('TR01'),
          disponibilidadTR05: findAvail('TR05'),
          disponibilidadDRUIDS02: findAvail('DRUIDS02'),
          disponibilidadDRUPAK01: findAvail('DRUPAK01'),
          disponibilidadR24: findAvail('R24'),
          disponibilidadS13: findAvail('S13'),
          disponibilidadH05: findAvail('H05'),
          hhMetrics: {
            totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
            pctHHCorrectivo,
            pctHHPreventivo,
            pctHHEdilicio: typeof pctHHEdilicio !== 'undefined' ? pctHHEdilicio : 0,
            pctHHAusentismo,
            pctHHProduccion: typeof pctHHProduccion !== 'undefined' ? pctHHProduccion : 0,
          }
        };
      })(),
      sl2KPIs: {
        reliabilityMetrics,
        disponibilidadFL02: kpiFL02 ? kpiFL02.availability_pct : null,
        disponibilidadM01: kpiM01 ? kpiM01.availability_pct : null,
        disponibilidadM03: kpiM03 ? kpiM03.availability_pct : null,
        disponibilidadM05: kpiM05 ? kpiM05.availability_pct : null,
        disponibilidadM06: kpiM06 ? kpiM06.availability_pct : null,
        disponibilidadM07: kpiM07 ? kpiM07.availability_pct : null,
        disponibilidadMediaP05P06: kpiMediaP05P06,
        disponibilidadMediaP08P09: kpiMediaP05P06,
        menorDisponibilidadPuentesGruas: kpiMenorPuentesGruas,
        menorPuenteGruaNombre: kpiMenorPuenteGruaNombre,
        disponibilidadMediaAutoelevadores: kpiMediaAutoelevadores,
        // Sucursal comercial San Luis (equipos atendidos por SL2)
        disponibilidadP12: kpiP12 ? kpiP12.availability_pct : null,
        disponibilidadQ03: kpiQ03 ? kpiQ03.availability_pct : null,
        disponibilidadQ07: kpiQ07 ? kpiQ07.availability_pct : null,
        disponibilidadG09: kpiG09 ? kpiG09.availability_pct : null,
        disponibilidadX103: kpiX103 ? kpiX103.availability_pct : null,
        disponibilidadX30: kpiX30 ? kpiX30.availability_pct : null,
        disponibilidadX53: kpiX53 ? kpiX53.availability_pct : null,
        disponibilidadX58: kpiX58 ? kpiX58.availability_pct : null,
        disponibilidadX54: kpiX54 ? kpiX54.availability_pct : null,
        mtoComplianceComercio: mtoComplianceComercioSL2,
        details: {
          FL02: kpiFL02,
          M01: kpiM01,
          M03: kpiM03,
          M05: kpiM05,
          M06: kpiM06,
          M07: kpiM07,
          P05: kpiP05,
          P06: kpiP06,
          puentesGruas,
          autoelevadores,
          P12: kpiP12,
          Q03: kpiQ03,
          Q07: kpiQ07,
          G09: kpiG09,
          X103: kpiX103,
          X30: kpiX30,
          X53: kpiX53,
          X58: kpiX58,
          X54: kpiX54
        },
        hhMetrics: {
          totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
          hhCorrectivo: parseFloat(hhCorrectivo.toFixed(2)),
          hhPreventivo: parseFloat(hhPreventivo.toFixed(2)),
          hhVarios: parseFloat(hhVarios.toFixed(2)),
          hhAusentismo: parseFloat(hhAusentismo.toFixed(2)),
          pctHHCorrectivo,
          pctHHPreventivo,
          pctHHVarios,
          pctHHAusentismo,
          preventivoBreakdown: Object.entries(hhPreventivoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          variosBreakdown: Object.entries(hhVariosBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          ausentismoBreakdown: Object.entries(hhAusentismoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours)
        }
      },
      sl1KPIs: {
        reliabilityMetrics,
        disponibilidadH08: kpiH08 ? kpiH08.availability_pct : null,
        disponibilidadH09: kpiH09 ? kpiH09.availability_pct : null,
        disponibilidadMEP02: kpiMEP02 ? kpiMEP02.availability_pct : null,
        disponibilidadTR04: kpiTR04_SL1 ? kpiTR04_SL1.availability_pct : null,
        disponibilidadMediaP08P09: kpiMediaP08P09_SL1,
        menorDisponibilidadPuentesGruas: kpiMenorPuentesGruas,
        menorPuenteGruaNombre: kpiMenorPuenteGruaNombre,
        menorDisponibilidadTejedoras: kpiMenorTejedoras,
        menorTejedoraNombre: kpiMenorTejedoraNombre,
        disponibilidadMediaAutoelevadores: kpiMediaAutoelevadoresSL1,
        // Sucursal comercial San Luis
        disponibilidadR39: kpiR39 ? kpiR39.availability_pct : null,
        disponibilidadR40: kpiR40 ? kpiR40.availability_pct : null,
        disponibilidadR43: kpiR43 ? kpiR43.availability_pct : null,
        disponibilidadR44: kpiR44 ? kpiR44.availability_pct : null,
        disponibilidadQ03: kpiQ03 ? kpiQ03.availability_pct : null,
        disponibilidadQ07: kpiQ07 ? kpiQ07.availability_pct : null,
        disponibilidadS09: kpiS09 ? kpiS09.availability_pct : null,
        disponibilidadS14: kpiS14 ? kpiS14.availability_pct : null,
        mtoComplianceComercio,
        details: {
          H08: kpiH08,
          H09: kpiH09,
          MEP02: kpiMEP02,
          TR04: kpiTR04_SL1,
          P08: kpiP08_SL1,
          P09: kpiP09_SL1,
          puentesGruas,
          tejedoras,
          autoelevadoresSL1,
          S16: kpiS16, SA02: kpiSA02,
          R39: kpiR39, R40: kpiR40, R43: kpiR43, R44: kpiR44,
          Q03: kpiQ03, Q07: kpiQ07, S09: kpiS09, S14: kpiS14
        },
        hhMetrics: {
          totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
          hhCorrectivo: parseFloat(hhCorrectivo.toFixed(2)),
          hhPreventivo: parseFloat(hhPreventivo.toFixed(2)),
          hhVarios: parseFloat(hhVarios.toFixed(2)),
          hhAusentismo: parseFloat(hhAusentismo.toFixed(2)),
          pctHHCorrectivo,
          pctHHPreventivo,
          pctHHVarios,
          pctHHAusentismo,
          preventivoBreakdown: Object.entries(hhPreventivoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          variosBreakdown: Object.entries(hhVariosBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          ausentismoBreakdown: Object.entries(hhAusentismoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours)
        }
      },
      ramKPIs: {
        reliabilityMetrics,
        disponibilidadH06: kpiH06 ? kpiH06.availability_pct : null,
        disponibilidadMediaREC01REC02: kpiMediaREC01REC02,
        disponibilidadMEP01: kpiMEP01 ? kpiMEP01.availability_pct : null,
        disponibilidadP04: kpiP04 ? kpiP04.availability_pct : null,
        menorDisponibilidadPuentesGruas: kpiMenorPuentesGruas,
        menorPuenteGruaNombre: kpiMenorPuenteGruaNombre,
        disponibilidadTR02: kpiTR02 ? kpiTR02.availability_pct : null,
        disponibilidadTR03: kpiTR03 ? kpiTR03.availability_pct : null,
        disponibilidadTR04: kpiTR04 ? kpiTR04.availability_pct : null,
        disponibilidadDRUIDS01: kpiDRUIDS01_Final !== null ? kpiDRUIDS01_Final : (kpiDRUIDS01 ? kpiDRUIDS01.availability_pct : null),
        druidsLineBreakdown: druidsLineBreakdown,
        disponibilidadMediaAutoelevadores: kpiMediaAutoelevadoresRAM,
        details: {
          H06: kpiH06, REC01: kpiREC01, REC02: kpiREC02,
          MEP01: kpiMEP01, P04: kpiP04,
          TR02: kpiTR02, TR03: kpiTR03, TR04: kpiTR04,
          DRUIDS01: kpiDRUIDS01,
          puentesGruas,
          autoelevadoresRAM, S05: kpiS05, S06: kpiS06, S07: kpiS07
        },
        hhMetrics: {
          totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
          hhCorrectivo: parseFloat(hhCorrectivo.toFixed(2)),
          hhPreventivo: parseFloat(hhPreventivo.toFixed(2)),
          hhVarios: parseFloat(hhVarios.toFixed(2)),
          hhAusentismo: parseFloat(hhAusentismo.toFixed(2)),
          pctHHCorrectivo,
          pctHHPreventivo,
          pctHHVarios,
          pctHHAusentismo,
          preventivoBreakdown: Object.entries(hhPreventivoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          variosBreakdown: Object.entries(hhVariosBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          ausentismoBreakdown: Object.entries(hhAusentismoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours)
        }
      },
      pilKPIs: {
        reliabilityMetrics,
        disponibilidadP10: kpiP10 ? kpiP10.availability_pct : null,
        menorDisponibilidadPuentesGruas: kpiMenorPuentesGruas,
        menorPuenteGruaNombre: kpiMenorPuenteGruaNombre,
        disponibilidadS11: kpiS11 ? kpiS11.availability_pct : null,
        details: {
          P10: kpiP10,
          S11: kpiS11,
          puentesGruas
        },
        hhMetrics: {
          totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
          hhCorrectivo: parseFloat(hhCorrectivo.toFixed(2)),
          hhPreventivo: parseFloat(hhPreventivo.toFixed(2)),
          hhVarios: parseFloat(hhVarios.toFixed(2)),
          hhAusentismo: parseFloat(hhAusentismo.toFixed(2)),
          pctHHCorrectivo,
          pctHHPreventivo,
          pctHHVarios,
          pctHHAusentismo,
          preventivoBreakdown: Object.entries(hhPreventivoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          variosBreakdown: Object.entries(hhVariosBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          ausentismoBreakdown: Object.entries(hhAusentismoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours)
        }
      },
      pyKPIs: (() => {
        const findAvail = (code) => {
          const found = machinesAvailabilityList.find(m =>
            (m.name || '').toUpperCase().startsWith(code.toUpperCase() + ' ') ||
            (m.name || '').toUpperCase() === code.toUpperCase() ||
            (m.name || '').toUpperCase().includes(code.toUpperCase())
          );
          return found ? found.availability_pct : null;
        };
        const clavos = [findAvail('CLA01'), findAvail('PU01'), findAvail('EM01')].filter(v => v !== null);
        return {
          reliabilityMetrics,
          disponibilidadP13: findAvail('P13'),
          menorDisponibilidadClavos: clavos.length > 0 ? Math.min(...clavos) : null,
          disponibilidadTR01: findAvail('TR01'),
          disponibilidadTR05: findAvail('TR05'),
          disponibilidadDRUIDS02: findAvail('DRUIDS02'),
          disponibilidadDRUPAK01: findAvail('DRUPAK01'),
          disponibilidadR24: findAvail('R24'),
          disponibilidadS13: findAvail('S13'),
          disponibilidadH05: findAvail('H05'),
          hhMetrics: {
            totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
            pctHHCorrectivo,
            pctHHPreventivo,
            pctHHEdilicio: typeof pctHHEdilicio !== 'undefined' ? pctHHEdilicio : 0,
            pctHHAusentismo,
            pctHHProduccion: typeof pctHHProduccion !== 'undefined' ? pctHHProduccion : 0,
          }
        };
      })(),
      cbaKPIs: {
        reliabilityMetrics,
        availabilities: cbaKpisObj,
        sectorCompliance: cbaSectorCompliance,
        hhMetrics: {
          totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
          hhCorrectivo: parseFloat(hhCorrectivo.toFixed(2)),
          hhPreventivo: parseFloat(hhPreventivo.toFixed(2)),
          hhVarios: parseFloat(hhVarios.toFixed(2)),
          hhAusentismo: parseFloat(hhAusentismo.toFixed(2)),
          pctHHCorrectivo,
          pctHHPreventivo,
          pctHHVarios,
          pctHHAusentismo,
          preventivoBreakdown: Object.entries(hhPreventivoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          variosBreakdown: Object.entries(hhVariosBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          ausentismoBreakdown: Object.entries(hhAusentismoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours)
        }
      },
      rivKPIs: {
        reliabilityMetrics,
        disponibilidadP11: kpiP11 ? kpiP11.availability_pct : null,
        disponibilidadR50: kpiR50 ? kpiR50.availability_pct : null,
        disponibilidadR51: kpiR51 ? kpiR51.availability_pct : null,
        disponibilidadS12: kpiS12 ? kpiS12.availability_pct : null,
        disponibilidadQ05: kpiQ05 ? kpiQ05.availability_pct : null,
        details: {
          P11: kpiP11,
          R50: kpiR50,
          R51: kpiR51,
          S12: kpiS12,
          Q05: kpiQ05
        },
        hhMetrics: {
          totalHHLoaded: parseFloat(totalHHLoaded.toFixed(2)),
          hhCorrectivo: parseFloat(hhCorrectivo.toFixed(2)),
          hhPreventivo: parseFloat(hhPreventivo.toFixed(2)),
          hhVarios: parseFloat(hhVarios.toFixed(2)),
          hhAusentismo: parseFloat(hhAusentismo.toFixed(2)),
          pctHHCorrectivo,
          pctHHPreventivo,
          pctHHVarios,
          pctHHAusentismo,
          preventivoBreakdown: Object.entries(hhPreventivoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          variosBreakdown: Object.entries(hhVariosBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours),
          ausentismoBreakdown: Object.entries(hhAusentismoBreakdown).map(([name, hs]) => ({ name, hours: parseFloat(hs.toFixed(2)) })).sort((a,b) => b.hours - a.hours)
        }
      },
      machinesAvailabilityList,
      operatorMetrics: operatorMetricsList,
      machineMetrics: machinesAvailabilityList
        .filter(m => m.interventions > 0)
        .sort((a, b) => b.interventions - a.interventions)
        .slice(0, 10)
    });

  } catch (error) {
    console.error('Error fetching metrics:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
