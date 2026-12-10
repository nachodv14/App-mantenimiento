import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'ID de tarea requerido' }, { status: 400 });
    }

    const res = await query(`
      SELECT cr.*, 
             u.full_name as operator_name,
             p.frecuencia,
             p.nro_registro,
             p.nombre_tarea,
             m.name as machine_name
      FROM mto_checklist_respuestas cr
      LEFT JOIN users u ON cr.operator_id = u.id
      LEFT JOIN mto_programas_catalogo p ON cr.id_programa = p.id_programa
      LEFT JOIN tasks t ON cr.task_id = t.id
      LEFT JOIN machines m ON t.machine_id = m.id
      WHERE cr.task_id = $1
    `, [id]);

    if (res.rows.length === 0) {
      return NextResponse.json({ hasChecklist: false, message: 'No hay checklist asociado a esta tarea' });
    }

    const row = res.rows[0];
    let detalles = [];
    try {
      detalles = typeof row.detalles_json === 'string' ? JSON.parse(row.detalles_json) : (row.detalles_json || []);
    } catch (e) {
      detalles = [];
    }

    return NextResponse.json({
      hasChecklist: true,
      checklist: {
        ...row,
        detalles
      }
    });
  } catch (error) {
    console.error('Error fetching task checklist:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
