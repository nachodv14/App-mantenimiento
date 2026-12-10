import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();
    const {
      id_tarea_prog,
      anio_destino,
      mes_destino,
      observaciones_reprogramacion,
      usuario_registro
    } = body;

    if (!id_tarea_prog || !anio_destino || !mes_destino) {
      return NextResponse.json({ error: 'Faltan parámetros requeridos (id_tarea_prog, anio_destino, mes_destino)' }, { status: 400 });
    }

    if (!observaciones_reprogramacion?.trim()) {
      return NextResponse.json({ error: 'La justificación en observaciones es obligatoria para reprogramar.' }, { status: 400 });
    }

    // 1. Obtener los datos actuales de la tarea origen
    const resOrigen = await query(`
      SELECT * FROM mto_tareas_programadas WHERE id_tarea_prog = $1
    `, [id_tarea_prog]);

    if (resOrigen.rows.length === 0) {
      return NextResponse.json({ error: 'Tarea programada no encontrada' }, { status: 404 });
    }

    const tarea = resOrigen.rows[0];

    // 2. Registrar en la tarea actual la marca de que fue reprogramada y su motivo
    const notaReprog = `[Reprogramada a ${mes_destino}/${anio_destino}]: ${observaciones_reprogramacion.trim()}`;
    const obsActualizadas = tarea.observaciones 
      ? `${tarea.observaciones}\n${notaReprog}` 
      : notaReprog;

    await query(`
      UPDATE mto_tareas_programadas
      SET es_reprogramada = 1,
          observaciones = $1,
          fecha_modificacion = CURRENT_TIMESTAMP
      WHERE id_tarea_prog = $2
    `, [obsActualizadas, id_tarea_prog]);

    // 3. Crear la nueva tarea en el mes y año destino seleccionados
    const obsDestino = `[Reprogramada desde ${tarea.mes}/${tarea.anio}]: ${observaciones_reprogramacion.trim()}`;
    const resNuevo = await query(`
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
        anio_origen,
        mes_origen,
        observaciones,
        usuario_creador
      )
      OUTPUT INSERTED.id_tarea_prog
      VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 1, $8, $9, $10, $11)
    `, [
      tarea.planta,
      parseInt(anio_destino, 10),
      parseInt(mes_destino, 10),
      tarea.descripcion,
      tarea.tipo_asociacion,
      tarea.id_equipo,
      tarea.nombre_equipo_o_sector,
      tarea.anio_origen || tarea.anio,
      tarea.mes_origen || tarea.mes,
      obsDestino,
      usuario_registro || 'Supervisor'
    ]);

    return NextResponse.json({
      success: true,
      message: 'Tarea reprogramada con éxito para el período seleccionado',
      id_nueva_tarea: resNuevo.rows[0].id_tarea_prog
    });
  } catch (error) {
    console.error('Error reprogramando tarea:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
