import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { runGoogleSheetsSync } from '@/lib/syncSheets';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const data = await request.json();

    // Validar datos básicos
    if (!data.plant || !data.task_date || !data.operator_id || !data.tasks || data.tasks.length === 0) {
      return NextResponse.json({ error: "Faltan datos requeridos" }, { status: 400 });
    }

    const timeToMins = (timeStr) => {
      if (!timeStr) return -1;
      if (timeStr instanceof Date) {
        return timeStr.getUTCHours() * 60 + timeStr.getUTCMinutes();
      }
      if (typeof timeStr === 'string' && timeStr.includes('T')) {
        const timePart = timeStr.split('T')[1];
        const [h, m] = timePart.split(':').map(Number);
        return h * 60 + m;
      }
      const [h, m] = String(timeStr).split(':').map(Number);
      return (isNaN(h) || isNaN(m)) ? -1 : h * 60 + m;
    };

    const formatTimeDisplay = (val) => {
      if (!val) return '';
      if (val instanceof Date) {
        const hh = String(val.getUTCHours()).padStart(2, '0');
        const mm = String(val.getUTCMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
      }
      if (typeof val === 'string' && val.includes('T')) {
        return val.split('T')[1].substring(0, 5);
      }
      return String(val).substring(0, 5);
    };

    const getSegments = (s, e) => {
      if (s < 0 || e < 0) return [];
      if (s < e) return [[s, e]];
      if (s > e) return [[s, 1440], [0, e]];
      return [];
    };

    const doOverlap = (s1, e1, s2, e2) => {
      const segs1 = getSegments(s1, e1);
      const segs2 = getSegments(s2, e2);
      for (const a of segs1) {
        for (const b of segs2) {
          if (a[0] < b[1] && b[0] < a[1]) return true;
        }
      }
      return false;
    };

    const getInvolvedUsers = (task) => {
      const users = new Set([data.operator_id]);
      if (Array.isArray(task.companions)) {
        task.companions.forEach(c => users.add(c));
      }
      return users;
    };

    // 1. Validar solapamiento interno en el payload
    for (let i = 0; i < data.tasks.length; i++) {
      const t1 = data.tasks[i];
      const u1 = getInvolvedUsers(t1);
      const s1 = timeToMins(t1.start_time);
      const e1 = timeToMins(t1.end_time);

      for (let j = i + 1; j < data.tasks.length; j++) {
        const t2 = data.tasks[j];
        const u2 = getInvolvedUsers(t2);

        let shareUser = false;
        for (const u of u1) {
          if (u2.has(u)) { shareUser = true; break; }
        }

        if (shareUser) {
          const s2 = timeToMins(t2.start_time);
          const e2 = timeToMins(t2.end_time);
          if (doOverlap(s1, e1, s2, e2)) {
            return NextResponse.json({ error: `Conflicto en fecha ${data.task_date}: El renglón ${i + 1} (${t1.start_time} a ${t1.end_time}) y el renglón ${j + 1} (${t2.start_time} a ${t2.end_time}) se superponen en horario para uno de los operarios.` }, { status: 400 });
          }
        }
      }
    }

    // 2. Validar solapamiento con base de datos (tareas ya cargadas)
    const existingRes = await query(`
      SELECT id, operator_id, companions, 
             CONVERT(VARCHAR(5), start_time, 108) as start_time, 
             CONVERT(VARCHAR(5), end_time, 108) as end_time 
      FROM tasks 
      WHERE task_date = $1 AND status != 'REJECTED'
    `, [data.task_date]);

    const existingTasks = existingRes.rows;

    for (let i = 0; i < data.tasks.length; i++) {
      const t1 = data.tasks[i];
      const u1 = getInvolvedUsers(t1);
      const s1 = timeToMins(t1.start_time);
      const e1 = timeToMins(t1.end_time);

      for (const exTask of existingTasks) {
        const exUsers = new Set([exTask.operator_id]);
        try {
          const exComps = typeof exTask.companions === 'string' ? JSON.parse(exTask.companions) : (exTask.companions || []);
          exComps.forEach(c => exUsers.add(c));
        } catch (e) { }

        let shareUser = false;
        for (const u of u1) {
          if (exUsers.has(u)) { shareUser = true; break; }
        }

        if (shareUser) {
          const s2 = timeToMins(exTask.start_time);
          const e2 = timeToMins(exTask.end_time);
          if (doOverlap(s1, e1, s2, e2)) {
            const exStart = formatTimeDisplay(exTask.start_time);
            const exEnd = formatTimeDisplay(exTask.end_time);
            return NextResponse.json({ error: `Conflicto en fecha ${data.task_date}: El renglón ${i + 1} (${t1.start_time} a ${t1.end_time}) se solapa con una tarea ya registrada en la base de datos (de ${exStart} a ${exEnd}) para uno de los operarios.` }, { status: 400 });
          }
        }
      }
    }

    // Función para calcular la diferencia de minutos entre dos horas (HH:MM)
    const calculateMinutes = (start, end) => {
      if (!start || !end) return null;
      const sMins = timeToMins(start);
      const eMins = timeToMins(end);
      if (sMins < 0 || eMins < 0) return null;
      let diff = eMins - sMins;
      if (diff < 0) diff += 24 * 60; // Si cruza la medianoche
      return diff;
    };

    const calculateProductiveDowntime = (faultStart, faultEnd, prodStartStr, prodEndStr) => {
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
    };

    // Obtener configuración de máquinas para la disponibilidad
    const machineIds = data.tasks.filter(t => t.machine_id).map(t => t.machine_id);
    let machineConfigs = {};
    if (machineIds.length > 0) {
      const mcRes = await query(`SELECT id, productive_start, productive_end FROM machines WHERE id IN (SELECT value FROM string_split($1, ','))`, [machineIds]);
      mcRes.rows.forEach(r => {
        machineConfigs[r.id] = r;
      });
    }

    // Guardar cada tarea en la DB
    for (const t of data.tasks) {
      const isMachineTask = (t.record_type || '').toLowerCase().includes('maquina') || (t.record_type || '').toLowerCase().includes('máquina');
      const cleanMachineId = isMachineTask ? (t.machine_id || null) : null;
      const cleanNature = isMachineTask ? (t.nature || null) : null;
      const cleanCategory = !isMachineTask ? (t.category || null) : null;
      const cleanAffectsAvail = isMachineTask ? !!t.affects_availability : false;
      const cleanFinalState = isMachineTask && cleanAffectsAvail ? (t.final_state || 'Funcional') : null;

      const totalMinutes = calculateMinutes(t.start_time, t.end_time);
      const companionsCount = Array.isArray(t.companions) ? t.companions.length : 0;
      const manHours = totalMinutes ? (totalMinutes / 60) * (companionsCount + 1) : null;

      let taskStartOutTime = null;
      if (cleanAffectsAvail) {
        if (t.start_out_date && t.start_out_h && t.start_out_m) {
          taskStartOutTime = `${t.start_out_date}T${t.start_out_h}:${t.start_out_m}:00`;
        } else if (t.start_out_h && t.start_out_m) {
          taskStartOutTime = `${data.task_date}T${t.start_out_h}:${t.start_out_m}:00`;
        }
      }

      let taskEndOutTime = null;
      if (cleanAffectsAvail) {
        if (t.end_out_date && t.end_out_h && t.end_out_m) {
          taskEndOutTime = `${t.end_out_date}T${t.end_out_h}:${t.end_out_m}:00`;
        } else if (t.end_out_h && t.end_out_m) {
          taskEndOutTime = `${data.task_date}T${t.end_out_h}:${t.end_out_m}:00`;
        }
      }

      let stopTimeMinutes = null;
      if (cleanAffectsAvail && taskStartOutTime && taskEndOutTime && cleanMachineId) {
        const mc = machineConfigs[cleanMachineId] || {};
        stopTimeMinutes = calculateProductiveDowntime(new Date(taskStartOutTime), new Date(taskEndOutTime), mc.productive_start, mc.productive_end);
      }

      let finalDescription = t.description || '';
      let finalDeviation = t.deviation || null;

      if (t.affected_lines && Array.isArray(t.affected_lines) && t.affected_lines.length > 0) {
        const linesText = `\n[Líneas afectadas: ${t.affected_lines.join(', ')}]`;
        finalDescription += linesText;
        if (finalDeviation) finalDeviation += linesText;
      }

      try {
        await query(`IF COL_LENGTH('tasks', 'affected_lines') IS NULL ALTER TABLE tasks ADD affected_lines NVARCHAR(MAX);`);
      } catch (e) { }

      const text = `
        INSERT INTO tasks (
          plant, task_date, shift, operator_id, companions,
          start_time, end_time, total_time_minutes, man_hours,
          description, task_type, category, machine_id, nature,
          deviation, observaciones, affects_availability, final_state, status,
          start_out_time, end_out_time, stop_time_minutes, affected_lines
        ) 
        OUTPUT INSERTED.id
        VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
        )
      `;

      const params = [
        data.plant,
        data.task_date,
        data.shift,
        data.operator_id,
        JSON.stringify(t.companions || []),
        t.start_time,
        t.end_time,
        totalMinutes,
        manHours,
        finalDescription,
        t.record_type,
        cleanCategory,
        cleanMachineId,
        cleanNature,
        finalDeviation,
        t.observaciones || null,
        cleanAffectsAvail ? 1 : 0,
        cleanFinalState,
        'PENDING',
        taskStartOutTime,
        taskEndOutTime,
        stopTimeMinutes,
        JSON.stringify(t.affected_lines || [])
      ];

      const insertResult = await query(text, params);
      const taskId = insertResult.rows[0].id;

      // Guardar respuestas de Checklist Preventivo si existen
      if (t.checklist_data && t.checklist_data.detalles_json) {
        try {
          const cd = t.checklist_data;
          await query(`
            INSERT INTO mto_checklist_respuestas (
              id_plantilla, id_programa, task_id, operator_id, fecha_ejecucion,
              horometro_valor, temperatura_ambiente, hs_unidad_hse, hs_filtro_hfi,
              presion_succion, temp_succion, presion_descarga, temp_descarga,
              observaciones_generales, detalles_json, completo_100
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 1
            )
          `, [
            cd.id_plantilla || null,
            cd.id_programa || null,
            taskId,
            data.operator_id,
            data.task_date,
            cd.horometro_valor !== undefined ? cd.horometro_valor : null,
            cd.temperatura_ambiente !== undefined ? cd.temperatura_ambiente : null,
            cd.hs_unidad_hse !== undefined ? cd.hs_unidad_hse : null,
            cd.hs_filtro_hfi !== undefined ? cd.hs_filtro_hfi : null,
            cd.presion_succion !== undefined ? cd.presion_succion : null,
            cd.temp_succion !== undefined ? cd.temp_succion : null,
            cd.presion_descarga !== undefined ? cd.presion_descarga : null,
            cd.temp_descarga !== undefined ? cd.temp_descarga : null,
            cd.observaciones_generales || null,
            JSON.stringify(cd.detalles_json || [])
          ]);
        } catch (ckErr) {
          console.error('Error guardando respuestas de checklist:', ckErr);
        }
      }

      // Gestionar estado de máquinas fuera de servicio
      if (cleanMachineId && cleanAffectsAvail) {
        if (cleanFinalState === 'No Funcional') {
          const outStartTime = taskStartOutTime || new Date().toISOString();
          try {
            await query(`IF COL_LENGTH('machines_out_of_service', 'task_id') IS NULL ALTER TABLE machines_out_of_service ADD task_id UNIQUEIDENTIFIER NULL;`);
          } catch (e) { }
          await query(`
            INSERT INTO machines_out_of_service (
              plant, machine_id, reported_by, start_time, deviation, is_resolved, task_id
            ) VALUES (
              $1, $2, $3, $4, $5, 0, $6
            )
          `, [data.plant, cleanMachineId, data.operator_id, outStartTime, finalDeviation || finalDescription, taskId]);
        } else if (cleanFinalState === 'Funcional') {
          // La máquina se arregló: Tomar la hora manual ingresada o la de fin de tarea
          let resolutionTime = taskEndOutTime;
          if (!resolutionTime) {
            try {
              resolutionTime = `${data.task_date}T${t.end_time}:00`;
            } catch (e) {
              resolutionTime = new Date().toISOString();
            }
          }

          // Buscar cuándo fue reportada la falla
          const resMachine = await query(`SELECT start_time FROM machines_out_of_service WHERE machine_id = $1 AND is_resolved = 0`, [cleanMachineId]);

          await query(`
            IF COL_LENGTH('machines_out_of_service', 'resolution_task_id') IS NULL
            ALTER TABLE machines_out_of_service ADD resolution_task_id UNIQUEIDENTIFIER NULL;
          `).catch(() => {});

          await query(`
            UPDATE machines_out_of_service 
            SET is_resolved = 1, 
                resolved_at = $2,
                resolution_task_id = $3
            WHERE machine_id = $1 AND is_resolved = 0
          `, [cleanMachineId, resolutionTime, taskId]);

          if (resMachine.rows.length > 0) {
            const outStartTime = resMachine.rows[0].start_time;

            const mc = machineConfigs[t.machine_id] || {};
            const resolutionStopTime = calculateProductiveDowntime(new Date(outStartTime), new Date(resolutionTime), mc.productive_start, mc.productive_end);

            // Poner TODOS los datos de la parada en la tarea ACTUAL (la de reparación)
            await query(`
              UPDATE tasks 
              SET start_out_time = $1, 
                  end_out_time = $2, 
                  stop_time_minutes = $4
              WHERE id = $3
            `, [outStartTime, resolutionTime, taskId, resolutionStopTime]);
          }
        }
      }
    }

    // 6. Lanzar la sincronización a Google Sheets en background y pasar la planta
    runGoogleSheetsSync(data.plant).catch(console.error);

    return NextResponse.json({ message: 'Jornada guardada correctamente', status: 'success' });
  } catch (error) {
    console.error('Error saving tasks:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
