import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PUT(request, { params }) {
  const { id } = await params;

  try {
    const body = await request.json();
    if (!body.name || !body.plant) return NextResponse.json({ error: 'Nombre y planta son obligatorios' }, { status: 400 });

    await query(`UPDATE machines SET name = $1, plant = $2, sector = $3, is_active = $4 WHERE id = $5`, [
      body.name, body.plant, body.sector || null, body.is_active !== false, id
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { id } = await params;

  try {
    // 1. Desvincular referencias históricas para mantener integridad de reportes
    await query(`UPDATE tasks SET machine_id = NULL WHERE machine_id = $1`, [id]);
    await query(`
      IF OBJECT_ID('machines_out_of_service', 'U') IS NOT NULL
        UPDATE machines_out_of_service SET machine_id = NULL WHERE machine_id = $1;
    `, [id]);

    // 2. Eliminar la máquina
    await query(`DELETE FROM machines WHERE id = $1`, [id]);
    return NextResponse.json({ success: true, message: 'Máquina eliminada correctamente' });
  } catch (error) {
    console.error('Error deleting machine:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}


