import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

/**
 * PUT /api/admin/programas-mantenimiento/[id]
 * Edita un programa de mantenimiento (frecuencia, nro_registro, nombre_tarea, activo)
 */
export async function PUT(request, { params }) {
  try {
    await initMantenimientoTables();
    const { id } = await params;
    const body = await request.json();
    const { tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea, codigo_maquina, nombre_equipo } = body;

    if (!frecuencia || !nro_registro) {
      return NextResponse.json({ error: 'Frecuencia y nro de registro son obligatorios' }, { status: 400 });
    }

    const cleanFrec = frecuencia.trim().toUpperCase();
    const cleanReg = nro_registro.trim().toUpperCase();
    const cleanTipo = tipo_mantenimiento ? tipo_mantenimiento.trim().toUpperCase() : null;

    let sql = `
      UPDATE mto_programas_catalogo
      SET frecuencia = $1,
          nro_registro = $2,
          nombre_tarea = $3,
          fecha_modificacion = CURRENT_TIMESTAMP
    `;
    const values = [cleanFrec, cleanReg, nombre_tarea || null];
    let vIdx = 4;

    if (cleanTipo) {
      sql += `, tipo_mantenimiento = $${vIdx}`;
      values.push(cleanTipo);
      vIdx++;
    }
    if (codigo_maquina) {
      sql += `, codigo_maquina = $${vIdx}`;
      values.push(codigo_maquina.trim().toUpperCase());
      vIdx++;
    }
    if (nombre_equipo) {
      sql += `, nombre_equipo = $${vIdx}`;
      values.push(nombre_equipo.trim());
      vIdx++;
    }

    sql += ` WHERE id_programa = $${vIdx}`;
    values.push(parseInt(id, 10));

    await query(sql, values);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al editar programa de mantenimiento:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/programas-mantenimiento/[id]
 * Elimina un programa de mantenimiento (desactiva o borra)
 */
export async function DELETE(request, { params }) {
  try {
    await initMantenimientoTables();
    const { id } = await params;

    // Eliminación lógica marcando activo = 0
    await query(`
      UPDATE mto_programas_catalogo
      SET activo = 0, fecha_modificacion = CURRENT_TIMESTAMP
      WHERE id_programa = $1
    `, [parseInt(id, 10)]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al eliminar programa de mantenimiento:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
