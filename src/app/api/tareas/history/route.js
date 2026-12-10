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
    const limit = parseInt(searchParams.get('limit') || '500', 10);
    const q = `
      SELECT t.*, 
             FORMAT(t.task_date, 'dd/MM/yyyy') as task_date_fmt,
             CONVERT(VARCHAR(5), t.start_time, 108) as start_time_fmt,
             CONVERT(VARCHAR(5), t.end_time, 108) as end_time_fmt,
             o.full_name as operator_name, 
             m.name as machine_name,
             CASE WHEN cr.id_respuesta IS NOT NULL THEN 1 ELSE 0 END as has_checklist,
             cr.id_respuesta as checklist_respuesta_id,
             cr.horometro_valor as checklist_horometro
      FROM tasks t 
      LEFT JOIN users o ON t.operator_id = o.id
      LEFT JOIN machines m ON t.machine_id = m.id
      LEFT JOIN mto_checklist_respuestas cr ON t.id = cr.task_id
      WHERE ($1 = 'ALL' OR t.plant = $1) 
      ORDER BY t.task_date DESC, t.created_at DESC
      OFFSET 0 ROWS FETCH NEXT $2 ROWS ONLY
    `;
    const result = await query(q, [plant, limit]);
    return NextResponse.json({ tasks: result.rows });
  } catch (error) {
    console.error('Error fetching history tasks:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
