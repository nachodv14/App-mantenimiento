
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { runGoogleSheetsSync } from '@/lib/syncSheets';

export const dynamic = 'force-dynamic';

function calculateProductiveDowntime(faultStart, faultEnd, prodStartStr, prodEndStr) {
  if (isNaN(faultStart.getTime()) || isNaN(faultEnd.getTime())) return 0;
  if (faultStart >= faultEnd) return 0;

  const timeToMins = (str) => {
    if (!str) return -1;
    const [h, m] = str.split(':').map(Number);
    return (isNaN(h) || isNaN(m)) ? -1 : h * 60 + m;
  };

  const ps = timeToMins(prodStartStr);
  const pe = timeToMins(prodEndStr);

  // Si la máquina no tiene horario productivo configurado, se calcula la diferencia directa
  if (ps < 0 || pe < 0) {
    return Math.round((faultEnd.getTime() - faultStart.getTime()) / 60000);
  }

  const prodSegments = ps <= pe ? [[ps, pe]] : [[0, pe], [ps, 1440]];

  const getMidnightUTC = (d) => {
    const copy = new Date(d.getTime());
    copy.setUTCHours(24, 0, 0, 0);
    return copy;
  };

  const getMinsUTC = (d) => {
    return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  };

  let totalDowntime = 0;
  let currentStart = new Date(faultStart.getTime());

  while (currentStart < faultEnd) {
    let currentDayEnd = getMidnightUTC(currentStart);
    let currentSegmentEnd = currentDayEnd < faultEnd ? currentDayEnd : faultEnd;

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

export async function PUT(request, { params }) {
  // En Next.js App Router, params se deben extraer asíncronamente en versiones recientes o sincrónicamente dependiendo de la versión.
  // Es más seguro extraerlo directo si no usamos hooks asincrónos.
  const { id } = await params;

  try {
    const data = await request.json();

    // Si envían el status (Aprobar/Rechazar directo o con observación)
    if (data.status) {
      const role = request.headers.get('x-user-role');
      if (role === 'operario') {
        return NextResponse.json({ error: 'Acceso denegado: Los operarios no pueden aprobar o rechazar tareas' }, { status: 403 });
      }

      if (!['APPROVED', 'REJECTED'].includes(data.status)) {
        return NextResponse.json({ error: 'Status inválido' }, { status: 400 });
      }

      const resTask = await query('SELECT plant, machine_id, operator_id, affects_availability, final_state FROM tasks WHERE id = $1', [id]);
      const taskData = resTask.rows.length > 0 ? resTask.rows[0] : null;

      if (data.status === 'REJECTED') {
        // 1. Eliminar físicamente el registro de parada en machines_out_of_service vinculado a esta tarea
        if (taskData) {
          try {
            await query(`
              IF COL_LENGTH('machines_out_of_service', 'task_id') IS NOT NULL
                DELETE FROM machines_out_of_service WHERE task_id = $1;
            `, [id]);

            if (taskData.machine_id && taskData.final_state === 'No Funcional') {
              await query(`
                DELETE FROM machines_out_of_service 
                WHERE machine_id = $1 
                  AND plant = $2 
                  AND is_resolved = 0 
                  AND task_id IS NULL;
              `, [taskData.machine_id, taskData.plant]);
            }
          } catch (e) {
            console.error('Error eliminando parada en machines_out_of_service al rechazar:', e);
          }
        }

        // 2. Resetear a 0 los tiempos de parada y disponibilidad en la propia tarea rechazada
        if (data.supervisor_obs !== undefined) {
          await query(`
            UPDATE tasks 
            SET status = $1, 
                supervisor_obs = $2, 
                stop_time_minutes = 0, 
                affects_availability = 0, 
                start_out_time = NULL, 
                end_out_time = NULL 
            WHERE id = $3
          `, [data.status, data.supervisor_obs, id]);
        } else {
          await query(`
            UPDATE tasks 
            SET status = $1, 
                stop_time_minutes = 0, 
                affects_availability = 0, 
                start_out_time = NULL, 
                end_out_time = NULL 
            WHERE id = $2
          `, [data.status, id]);
        }
      } else {
        // APPROVED
        if (data.supervisor_obs !== undefined) {
          await query('UPDATE tasks SET status = $1, supervisor_obs = $2 WHERE id = $3', [data.status, data.supervisor_obs, id]);
        } else {
          await query('UPDATE tasks SET status = $1 WHERE id = $2', [data.status, id]);
        }
      }

      if (taskData && taskData.plant) {
        runGoogleSheetsSync(taskData.plant).catch(console.error);
      }

      return NextResponse.json({ success: true, message: `Tarea marcada como ${data.status}` });
    }

    // Si envían una edición completa de la tarea
    const {
      start_time,
      end_time,
      description,
      deviation,
      observaciones,
      supervisor_obs,
      task_type,
      machine_id,
      nature,
      category,
      task_date
    } = data;

    const resTask = await query('SELECT plant, machine_id, nature, affects_availability, final_state, companions, operator_id, task_date FROM tasks WHERE id = $1', [id]);
    const taskData = resTask.rows.length > 0 ? resTask.rows[0] : null;

    if (!taskData) {
      return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 });
    }

    let updateQuery = `
      UPDATE tasks 
      SET description = $1, deviation = $2, observaciones = $3, supervisor_obs = $4
    `;
    let queryParams = [description || '', deviation || null, observaciones || null, supervisor_obs || null];
    let paramIndex = 5;

    if (task_date !== undefined && task_date) {
      updateQuery += `, task_date = $${paramIndex++}`;
      queryParams.push(task_date);
    }

    if (task_type !== undefined) {
      updateQuery += `, task_type = $${paramIndex++}`;
      queryParams.push(task_type || null);
    }

    const targetMachineId = machine_id !== undefined ? (machine_id ? machine_id : null) : taskData.machine_id;

    if (machine_id !== undefined) {
      updateQuery += `, machine_id = $${paramIndex++}`;
      queryParams.push(targetMachineId);

      // Si cambió de máquina y existía un registro en machines_out_of_service vinculado a esta tarea
      if (targetMachineId) {
        try {
          await query(`
            IF COL_LENGTH('machines_out_of_service', 'task_id') IS NOT NULL
              UPDATE machines_out_of_service SET machine_id = $1 WHERE task_id = $2;
          `, [targetMachineId, id]);
        } catch (e) {
          console.error('Error actualizando maquina en machines_out_of_service:', e);
        }
      }
    }

    if (nature !== undefined) {
      const newNature = nature ? nature : null;
      updateQuery += `, nature = $${paramIndex++}`;
      queryParams.push(newNature);

      // Si la nueva naturaleza ya no es Falla y no enviaron affects_availability explícito
      const isStillFalla = newNature && newNature.toLowerCase().includes('falla');
      if (!isStillFalla && data.affects_availability === undefined) {
        updateQuery += `, affects_availability = 0, stop_time_minutes = 0, start_out_time = NULL, end_out_time = NULL, final_state = NULL`;
        try {
          await query(`
            IF COL_LENGTH('machines_out_of_service', 'task_id') IS NOT NULL
              DELETE FROM machines_out_of_service WHERE task_id = $1;
          `, [id]);
        } catch (e) {
          console.error('Error limpiando machines_out_of_service al cambiar naturaleza:', e);
        }
      }
    }

    if (category !== undefined) {
      updateQuery += `, category = $${paramIndex++}`;
      queryParams.push(category ? category : null);
    }

    // Manejo de Afectación de Disponibilidad y Parada de Máquina
    if (data.affects_availability !== undefined) {
      const affectsAvail = !!data.affects_availability;
      if (!affectsAvail) {
        updateQuery += `, affects_availability = 0, stop_time_minutes = 0, start_out_time = NULL, end_out_time = NULL, final_state = NULL`;
        try {
          await query(`
            IF COL_LENGTH('machines_out_of_service', 'task_id') IS NOT NULL
              DELETE FROM machines_out_of_service WHERE task_id = $1;
          `, [id]);
        } catch (e) {
          console.error('Error limpiando machines_out_of_service al quitar disponibilidad:', e);
        }
      } else {
        // affects_availability === true
        let taskStartOutTime = null;
        let taskEndOutTime = null;

        const baseDate = (taskData.task_date ? String(taskData.task_date).slice(0, 10) : new Date().toISOString().slice(0, 10));

        if (data.start_out_date && data.start_out_time) {
          taskStartOutTime = `${data.start_out_date}T${data.start_out_time}:00`;
        } else if (data.start_out_time) {
          taskStartOutTime = `${baseDate}T${data.start_out_time}:00`;
        }

        if (data.end_out_date && data.end_out_time) {
          taskEndOutTime = `${data.end_out_date}T${data.end_out_time}:00`;
        } else if (data.end_out_time) {
          taskEndOutTime = `${baseDate}T${data.end_out_time}:00`;
        }

        let calcStopTime = null;
        if (data.stop_time_minutes !== null && data.stop_time_minutes !== undefined && data.stop_time_minutes !== '') {
          calcStopTime = parseInt(data.stop_time_minutes, 10);
        } else if (taskStartOutTime && taskEndOutTime && targetMachineId) {
          try {
            const mcRes = await query('SELECT productive_start, productive_end FROM machines WHERE id = $1', [targetMachineId]);
            const mc = mcRes.rows.length > 0 ? mcRes.rows[0] : {};
            calcStopTime = calculateProductiveDowntime(new Date(taskStartOutTime), new Date(taskEndOutTime), mc.productive_start, mc.productive_end);
          } catch(e) {
            console.error('Error calculando parada productiva:', e);
            calcStopTime = Math.round((new Date(taskEndOutTime) - new Date(taskStartOutTime)) / 60000);
          }
        } else if (taskStartOutTime && taskEndOutTime) {
          calcStopTime = Math.round((new Date(taskEndOutTime) - new Date(taskStartOutTime)) / 60000);
        }

        const finalState = data.final_state || 'Funcional';

        updateQuery += `, affects_availability = 1, start_out_time = $${paramIndex++}, end_out_time = $${paramIndex++}, stop_time_minutes = $${paramIndex++}, final_state = $${paramIndex++}`;
        queryParams.push(taskStartOutTime, taskEndOutTime, calcStopTime !== null ? calcStopTime : 0, finalState);

        // Actualizar machines_out_of_service según final_state
        if (targetMachineId) {
          try {
            if (finalState === 'No Funcional') {
              await query(`
                IF COL_LENGTH('machines_out_of_service', 'task_id') IS NOT NULL
                BEGIN
                  IF EXISTS (SELECT 1 FROM machines_out_of_service WHERE task_id = $1)
                    UPDATE machines_out_of_service 
                    SET machine_id = $2, start_time = $3, is_resolved = 0, resolved_at = NULL 
                    WHERE task_id = $1;
                  ELSE
                    INSERT INTO machines_out_of_service (plant, machine_id, reported_by, start_time, deviation, is_resolved, task_id)
                    VALUES ($4, $2, $5, $3, $6, 0, $1);
                END
              `, [id, targetMachineId, taskStartOutTime || new Date().toISOString(), taskData.plant, taskData.operator_id, description || deviation || 'Parada por falla']);
            } else {
              // Funcional
              await query(`
                IF COL_LENGTH('machines_out_of_service', 'task_id') IS NOT NULL
                  UPDATE machines_out_of_service 
                  SET is_resolved = 1, resolved_at = $2, machine_id = $3 
                  WHERE task_id = $1;
              `, [id, taskEndOutTime || new Date().toISOString(), targetMachineId]);
            }
          } catch(e) {
            console.error('Error sincronizando machines_out_of_service en edicion:', e);
          }
        }
      }
    }

    let finalCompanions = taskData.companions;
    if (data.companions !== undefined) {
      const companionsArr = Array.isArray(data.companions) 
        ? data.companions.filter(c => c && c !== taskData.operator_id)
        : [];
      finalCompanions = JSON.stringify(companionsArr);
      updateQuery += `, companions = $${paramIndex++}`;
      queryParams.push(finalCompanions);
    }

    if (start_time && end_time) {
      let compsCount = 0;
      if (finalCompanions) {
        try {
          const comps = typeof finalCompanions === 'string' ? JSON.parse(finalCompanions) : finalCompanions;
          if (Array.isArray(comps)) compsCount = comps.length;
        } catch(e) {}
      }

      const timeToMins = (timeStr) => {
        if (!timeStr) return -1;
        const [h, m] = String(timeStr).split(':').map(Number);
        return (isNaN(h) || isNaN(m)) ? -1 : h * 60 + m;
      };
      const sMins = timeToMins(start_time);
      const eMins = timeToMins(end_time);
      let total_time_minutes = 0;
      if (sMins >= 0 && eMins >= 0) {
        total_time_minutes = eMins - sMins;
        if (total_time_minutes < 0) total_time_minutes += 24 * 60;
      }
      const man_hours = (total_time_minutes / 60.0) * (compsCount + 1);

      updateQuery += `, start_time = $${paramIndex++}, end_time = $${paramIndex++}, total_time_minutes = $${paramIndex++}, man_hours = $${paramIndex++}`;
      queryParams.push(start_time, end_time, total_time_minutes, man_hours);
    } else if (data.companions !== undefined && taskData.start_time && taskData.end_time) {
      // Si cambiaron los acompañantes pero no los horarios, recalcular man_hours con las horas existentes
      let compsCount = 0;
      if (finalCompanions) {
        try {
          const comps = typeof finalCompanions === 'string' ? JSON.parse(finalCompanions) : finalCompanions;
          if (Array.isArray(comps)) compsCount = comps.length;
        } catch(e) {}
      }
      const timeToMins = (timeStr) => {
        if (!timeStr) return -1;
        const [h, m] = String(timeStr).split(':').map(Number);
        return (isNaN(h) || isNaN(m)) ? -1 : h * 60 + m;
      };
      const sMins = timeToMins(taskData.start_time);
      const eMins = timeToMins(taskData.end_time);
      if (sMins >= 0 && eMins >= 0) {
        let total_time_minutes = eMins - sMins;
        if (total_time_minutes < 0) total_time_minutes += 24 * 60;
        const man_hours = (total_time_minutes / 60.0) * (compsCount + 1);
        updateQuery += `, man_hours = $${paramIndex++}`;
        queryParams.push(man_hours);
      }
    }

    updateQuery += ` WHERE id = $${paramIndex}`;
    queryParams.push(id);

    await query(updateQuery, queryParams);

    if (taskData && taskData.plant) {
      runGoogleSheetsSync(taskData.plant).catch(console.error);
    }

    return NextResponse.json({ success: true, message: 'Tarea actualizada correctamente' });
  } catch (error) {
    console.error('Error updating task:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { id } = await params;

  try {
    const role = request.headers.get('x-user-role');
    if (role === 'operario') {
      return NextResponse.json({ error: 'Acceso denegado: Los operarios no pueden eliminar tareas' }, { status: 403 });
    }

    const resTask = await query('SELECT plant, machine_id, operator_id, affects_availability, final_state FROM tasks WHERE id = $1', [id]);
    const taskData = resTask.rows.length > 0 ? resTask.rows[0] : null;

    if (!taskData) {
      return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 });
    }

    // 1. Eliminar parada en machines_out_of_service vinculada a esta tarea
    try {
      await query(`
        IF COL_LENGTH('machines_out_of_service', 'task_id') IS NOT NULL
          DELETE FROM machines_out_of_service WHERE task_id = $1;
      `, [id]);

      if (taskData.machine_id && taskData.final_state === 'No Funcional') {
        await query(`
          DELETE FROM machines_out_of_service 
          WHERE machine_id = $1 
            AND plant = $2 
            AND is_resolved = 0 
            AND task_id IS NULL;
        `, [taskData.machine_id, taskData.plant]);
      }
    } catch (e) {
      console.error('Error eliminando parada en machines_out_of_service al eliminar tarea:', e);
    }

    // 2. Eliminar físicamente el registro de la tabla tasks
    await query('DELETE FROM tasks WHERE id = $1', [id]);

    // 3. Sincronizar Google Sheets si aplica
    if (taskData.plant) {
      runGoogleSheetsSync(taskData.plant).catch(console.error);
    }

    return NextResponse.json({ success: true, message: 'Tarea eliminada correctamente' });
  } catch (error) {
    console.error('Error deleting task:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
