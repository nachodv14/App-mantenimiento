import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables, syncTareasProgramadasToRpmto } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const planta = searchParams.get('planta');
    const anio = parseInt(searchParams.get('anio') || new Date().getFullYear(), 10);
    const mes = parseInt(searchParams.get('mes') || (new Date().getMonth() + 1), 10);

    let whereClause = 'WHERE anio = $1 AND mes = $2';
    const params = [anio, mes];
    let paramIndex = 3;

    if (planta && planta !== 'Todas') {
      whereClause += ` AND planta = $${paramIndex++}`;
      params.push(planta);
    }

    // 1. Obtener listado de tareas del mes
    const res = await query(`
      SELECT 
        id_tarea_prog,
        planta,
        anio,
        mes,
        descripcion,
        tipo_asociacion,
        id_equipo,
        nombre_equipo_o_sector,
        estado_cumplimiento,
        CONVERT(varchar, fecha_realizada, 23) AS fecha_realizada,
        CONVERT(varchar, fecha_ejecucion_programada, 23) AS fecha_ejecucion_programada,
        id_rpmto001,
        es_reprogramada,
        anio_origen,
        mes_origen,
        observaciones,
        usuario_creador,
        fecha_creacion,
        fecha_modificacion
      FROM mto_tareas_programadas
      ${whereClause}
      ORDER BY id_tarea_prog DESC
    `, params);

    const data = res.rows;

    // 2. Calcular KPIs del mes
    const total_programadas = data.length;
    const total_cumplidas = data.filter(t => t.estado_cumplimiento === 1).length;
    const total_pendientes = total_programadas - total_cumplidas;
    const total_reprogramadas = data.filter(t => t.es_reprogramada === 1 || t.es_reprogramada === true).length;
    const porcentaje_cumplimiento = total_programadas > 0
      ? Math.round((total_cumplidas / total_programadas) * 100)
      : 0;

    return NextResponse.json({
      success: true,
      data,
      kpis: {
        total_programadas,
        total_cumplidas,
        total_pendientes,
        total_reprogramadas,
        porcentaje_cumplimiento
      }
    });
  } catch (error) {
    console.error('Error fetching tareas programadas:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();
    const {
      planta,
      anio,
      mes,
      descripcion,
      tipo_asociacion,
      id_equipo,
      nombre_equipo_o_sector,
      observaciones,
      usuario_creador
    } = body;

    if (!planta || !anio || !mes || !descripcion?.trim()) {
      return NextResponse.json({ error: 'Faltan campos obligatorios (planta, anio, mes, descripcion)' }, { status: 400 });
    }

    const res = await query(`
      INSERT INTO mto_tareas_programadas (
        planta,
        anio,
        mes,
        descripcion,
        tipo_asociacion,
        id_equipo,
        nombre_equipo_o_sector,
        estado_cumplimiento,
        es_reprogramada,
        observaciones,
        usuario_creador
      )
      OUTPUT INSERTED.id_tarea_prog
      VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 0, $8, $9)
    `, [
      planta,
      parseInt(anio, 10),
      parseInt(mes, 10),
      descripcion.trim(),
      tipo_asociacion || 'GENERAL',
      id_equipo || null,
      nombre_equipo_o_sector ? nombre_equipo_o_sector.trim() : null,
      observaciones ? observaciones.trim() : null,
      usuario_creador || 'Supervisor'
    ]);

    return NextResponse.json({
      success: true,
      id_tarea_prog: res.rows[0].id_tarea_prog,
      message: 'Tarea programada creada exitosamente'
    });
  } catch (error) {
    console.error('Error creating tarea programada:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();
    const {
      id_tarea_prog,
      estado_cumplimiento,
      fecha_realizada,
      observaciones,
      descripcion,
      tipo_asociacion,
      nombre_equipo_o_sector
    } = body;

    if (!id_tarea_prog) {
      return NextResponse.json({ error: 'ID de tarea programada obligatorio' }, { status: 400 });
    }

    let updateFields = [];
    let params = [];
    let paramIndex = 1;

    if (estado_cumplimiento !== undefined) {
      updateFields.push(`estado_cumplimiento = $${paramIndex++}`);
      params.push(estado_cumplimiento ? 1 : 0);

      updateFields.push(`fecha_realizada = $${paramIndex++}`);
      params.push(estado_cumplimiento ? (fecha_realizada || new Date().toISOString().slice(0, 10)) : null);
    } else if (fecha_realizada !== undefined) {
      updateFields.push(`fecha_realizada = $${paramIndex++}`);
      params.push(fecha_realizada || null);
    }

    if (observaciones !== undefined) {
      updateFields.push(`observaciones = $${paramIndex++}`);
      params.push(observaciones ? observaciones.trim() : null);
    }

    if (descripcion !== undefined) {
      updateFields.push(`descripcion = $${paramIndex++}`);
      params.push(descripcion.trim());
    }

    if (tipo_asociacion !== undefined) {
      updateFields.push(`tipo_asociacion = $${paramIndex++}`);
      params.push(tipo_asociacion);
    }

    if (nombre_equipo_o_sector !== undefined) {
      updateFields.push(`nombre_equipo_o_sector = $${paramIndex++}`);
      params.push(nombre_equipo_o_sector ? nombre_equipo_o_sector.trim() : null);
    }

    updateFields.push(`fecha_modificacion = CURRENT_TIMESTAMP`);

    params.push(id_tarea_prog);
    const queryStr = `
      UPDATE mto_tareas_programadas
      SET ${updateFields.join(', ')}
      WHERE id_tarea_prog = $${paramIndex}
    `;

    await query(queryStr, params);

    if (estado_cumplimiento !== undefined) {
      try {
        const finalFecha = estado_cumplimiento ? (fecha_realizada || new Date().toISOString().slice(0, 10)) : null;
        await syncTareasProgramadasToRpmto(id_tarea_prog, estado_cumplimiento ? 1 : 0, finalFecha);
      } catch (sErr) {
        console.error('Error syncing Tareas Programadas to RPMTO001:', sErr);
      }
    } else if (fecha_realizada !== undefined) {
      try {
        await syncTareasProgramadasToRpmto(id_tarea_prog, 1, fecha_realizada);
      } catch (sErr) {
        console.error('Error syncing updated fecha_realizada to RPMTO001:', sErr);
      }
    }

    return NextResponse.json({ success: true, message: 'Tarea programada actualizada' });
  } catch (error) {
    console.error('Error updating tarea programada:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID requerido' }, { status: 400 });
    }

    await query('DELETE FROM mto_tareas_programadas WHERE id_tarea_prog = $1', [id]);
    return NextResponse.json({ success: true, message: 'Tarea programada eliminada' });
  } catch (error) {
    console.error('Error deleting tarea programada:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
