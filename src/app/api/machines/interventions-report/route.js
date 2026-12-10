import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const machineId = searchParams.get('machineId');
  const plant = searchParams.get('plant');
  const fromMonth = searchParams.get('fromMonth'); // YYYY-MM
  const toMonth = searchParams.get('toMonth');     // YYYY-MM

  if (!machineId) {
    return NextResponse.json({ error: 'machineId es requerido' }, { status: 400 });
  }

  try {
    // Calcular fechas inicio y fin
    let startDateStr = '2000-01-01';
    let endDateStr = '2099-12-31';

    if (fromMonth) {
      startDateStr = `${fromMonth}-01`;
    }
    if (toMonth) {
      const [yearStr, monthStr] = toMonth.split('-');
      const y = parseInt(yearStr, 10);
      const m = parseInt(monthStr, 10);
      const lastDay = new Date(y, m, 0).getDate();
      endDateStr = `${toMonth}-${String(lastDay).padStart(2, '0')}`;
    }

    // 1. Obtener datos de la máquina
    const machRes = await query(
      `SELECT id, name, plant, sector, productive_start, productive_end
       FROM machines
       WHERE id = $1`,
      [machineId]
    );

    const machine = machRes.rows[0] || null;

    // 2. Obtener tareas de la máquina en el período ordenadas por tiempo de intervención DESC
    // Nota: total_time_minutes es la duración en minutos de la intervención
    const tasksRes = await query(
      `SELECT 
         t.id,
         t.plant,
         FORMAT(t.task_date, 'dd/MM/yyyy') as task_date_fmt,
         t.task_date,
         CONVERT(VARCHAR(5), t.start_time, 108) as start_time_fmt,
         CONVERT(VARCHAR(5), t.end_time, 108) as end_time_fmt,
         COALESCE(t.total_time_minutes, 0) as total_time_minutes,
         COALESCE(t.man_hours, 0) as man_hours,
         COALESCE(t.stop_time_minutes, 0) as stop_time_minutes,
         t.task_type,
         t.nature,
         t.category,
         t.description,
         t.deviation,
         t.operator_id,
         o.full_name as operator_name,
         t.companions
       FROM tasks t
       LEFT JOIN users o ON t.operator_id = o.id
       WHERE t.status = 'APPROVED'
         AND t.machine_id = $1
         AND t.task_date >= $2 AND t.task_date <= $3
       ORDER BY COALESCE(t.total_time_minutes, 0) DESC, t.task_date DESC`,
      [machineId, startDateStr, endDateStr]
    );

    // Obtener nombres de todos los usuarios para resolver companions
    const usersRes = await query(`SELECT id, full_name FROM users`);
    const usersMap = new Map();
    usersRes.rows.forEach(u => usersMap.set(u.id, u.full_name));

    const tasks = tasksRes.rows.map(t => {
      // Parsear acompañantes
      let companionNames = [];
      if (t.companions) {
        try {
          const comps = typeof t.companions === 'string' ? JSON.parse(t.companions) : t.companions;
          if (Array.isArray(comps)) {
            companionNames = comps
              .filter(id => id && id !== t.operator_id)
              .map(id => usersMap.get(id) || `ID:${id}`);
          }
        } catch (e) {}
      }

      // ¿Afectó la disponibilidad de la máquina?
      // Afecta cuando la máquina tuvo tiempo de parada por la tarea (stop_time_minutes > 0)
      const afectoDisponibilidad = (t.stop_time_minutes && t.stop_time_minutes > 0);

      return {
        id: t.id,
        task_date: t.task_date_fmt,
        start_time: t.start_time_fmt,
        end_time: t.end_time_fmt,
        total_time_minutes: t.total_time_minutes,
        man_hours: t.man_hours,
        stop_time_minutes: t.stop_time_minutes,
        task_type: t.task_type || '-',
        nature: t.nature || '-',
        category: t.category || '-',
        description: t.description || 'Sin descripción',
        deviation: t.deviation || '-',
        operator_name: t.operator_name || 'No asignado',
        companions: companionNames.length > 0 ? companionNames.join(', ') : '-',
        afecto_disponibilidad: afectoDisponibilidad ? 'SÍ' : 'NO'
      };
    });

    return NextResponse.json({
      machine,
      period: {
        fromMonth: fromMonth || 'Inicio',
        toMonth: toMonth || 'Actual',
        startDate: startDateStr,
        endDate: endDateStr
      },
      total_tasks: tasks.length,
      tasks
    });

  } catch (error) {
    console.error('Error fetching machine interventions report:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

