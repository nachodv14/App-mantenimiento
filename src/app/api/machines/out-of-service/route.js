import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const plant = searchParams.get('plant');

  if (!plant) {
    return NextResponse.json({ error: 'Planta requerida' }, { status: 400 });
  }

  try {
    // Se consultan todas las paradas:
    // 1. Registros en machines_out_of_service (máquinas reportadas fuera de servicio / paradas abiertas o cerradas)
    // 2. Tareas aprobadas o registradas que afectaron la disponibilidad o tuvieron tiempo de parada neto
    // Se unifican mediante UNION ALL evitando duplicados vía task_id
    const q = `
      WITH all_paradas AS (
        -- 1. Registros de machines_out_of_service
        SELECT 
          mos.id,
          mos.plant,
          mos.machine_id,
          mos.reported_by,
          mos.start_time,
          FORMAT(mos.start_time AT TIME ZONE 'Argentina Standard Time', 'dd/MM/yyyy HH:mm') as start_time_fmt,
          FORMAT(mos.resolved_at AT TIME ZONE 'Argentina Standard Time', 'dd/MM/yyyy HH:mm') as resolved_at_fmt,
          mos.deviation,
          mos.is_resolved,
          mos.created_at,
          mos.resolved_at,
          mos.task_id,
          m.name as machine_name,
          m.sector,
          u.full_name as reporter_name,
          COALESCE(
            DATEDIFF(MINUTE, mos.start_time, mos.resolved_at),
            CASE WHEN mos.is_resolved = 0 THEN DATEDIFF(MINUTE, mos.start_time, GETDATE()) ELSE 0 END
          ) as stop_time_minutes
        FROM machines_out_of_service mos
        LEFT JOIN machines m ON mos.machine_id = m.id
        LEFT JOIN users u ON mos.reported_by = u.id

        UNION ALL

        -- 2. Tareas que afectaron disponibilidad y no tienen registro previo en machines_out_of_service
        SELECT 
          t.id,
          t.plant,
          t.machine_id,
          t.operator_id as reported_by,
          COALESCE(t.start_out_time, t.created_at) as start_time,
          FORMAT(COALESCE(t.start_out_time, t.created_at) AT TIME ZONE 'Argentina Standard Time', 'dd/MM/yyyy HH:mm') as start_time_fmt,
          FORMAT(CASE WHEN t.final_state = 'No Funcional' THEN NULL ELSE COALESCE(t.end_out_time, t.created_at) END AT TIME ZONE 'Argentina Standard Time', 'dd/MM/yyyy HH:mm') as resolved_at_fmt,
          COALESCE(t.deviation, t.description) as deviation,
          CASE 
            WHEN t.final_state = 'No Funcional'
              AND NOT EXISTS (
                SELECT 1 FROM tasks t2
                WHERE t2.machine_id = t.machine_id
                  AND t2.status <> 'REJECTED'
                  AND t2.final_state <> 'No Funcional'
                  AND COALESCE(t2.end_out_time, t2.created_at) >= COALESCE(t.start_out_time, t.created_at)
              )
            THEN 0
            ELSE 1
          END as is_resolved,
          t.created_at,
          CASE WHEN t.final_state = 'No Funcional' THEN NULL ELSE COALESCE(t.end_out_time, t.created_at) END as resolved_at,
          t.id as task_id,
          m.name as machine_name,
          m.sector,
          u.full_name as reporter_name,
          COALESCE(
            NULLIF(t.stop_time_minutes, 0),
            DATEDIFF(MINUTE, COALESCE(t.start_out_time, t.created_at), CASE WHEN t.final_state = 'No Funcional' THEN GETDATE() ELSE COALESCE(t.end_out_time, t.created_at) END)
          ) as stop_time_minutes
        FROM tasks t
        LEFT JOIN machines m ON t.machine_id = m.id
        LEFT JOIN users u ON t.operator_id = u.id
        WHERE (t.affects_availability = 1 OR t.stop_time_minutes > 0 OR t.final_state = 'No Funcional')
          AND t.status <> 'REJECTED'
          AND NOT EXISTS (
            SELECT 1 FROM machines_out_of_service mos 
            WHERE mos.task_id = t.id OR mos.resolution_task_id = t.id
          )
      )
      SELECT * FROM all_paradas
      WHERE ($1 = 'ALL' OR plant = $1)
      ORDER BY created_at DESC
    `;
    const result = await query(q, [plant]);
    return NextResponse.json({ machines: result.rows });
  } catch (error) {
    console.error('Error fetching machines out of service:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
