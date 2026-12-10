import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables, getSemanasDelMes } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();

    const {
      tipo_mantenimiento, // 'AUTONOMO' | 'PREVENTIVO'
      id_equipo,
      codigo_equipo,
      nombre_equipo,
      ubicacion_planta,
      anio,
      mes,
      frecuencia,
      semanas_programadas, // Array de booleanos o números [true, false, true, false, false]
      es_recurrente, // boolean: programado por siempre
      usuario_creador
    } = body;

    if (!tipo_mantenimiento || !codigo_equipo || !ubicacion_planta || !anio || !mes) {
      return NextResponse.json({ error: 'Faltan campos obligatorios' }, { status: 400 });
    }

    const freqNormalized = (frecuencia || 'SEMANAL').trim();
    const codNormalized = codigo_equipo.trim();
    const anioNum = parseInt(anio, 10);
    const mesNum = parseInt(mes, 10);

    // Validar si ya se encuentra programada esa frecuencia para el mismo equipo en este período (año/mes)
    const checkDup = await query(`
      SELECT id_programacion 
      FROM mto_programacion_mes
      WHERE tipo_mantenimiento = $1
        AND ubicacion_planta = $2
        AND anio = $3
        AND mes = $4
        AND (
          codigo_equipo = $5 
          OR ($6 IS NOT NULL AND id_equipo = $6)
        )
        AND UPPER(LTRIM(RTRIM(frecuencia))) = UPPER($7)
    `, [
      tipo_mantenimiento.toUpperCase(),
      ubicacion_planta,
      anioNum,
      mesNum,
      codNormalized,
      id_equipo || null,
      freqNormalized
    ]);

    if (checkDup.rows.length > 0) {
      return NextResponse.json({
        error: `Esta máquina ya tiene programada la frecuencia ${freqNormalized} para este período (${mesNum}/${anioNum}).`
      }, { status: 400 });
    }

    let idReglaRecurrente = null;

    // Si es recurrente ('Programado por siempre'), crear regla permanente
    if (es_recurrente) {
      const reglaRes = await query(`
        INSERT INTO mto_reglas_recurrentes (
          tipo_mantenimiento, id_equipo, codigo_equipo, nombre_equipo,
          ubicacion_planta, frecuencia, anio_inicio, mes_inicio,
          activo, usuario_creador
        )
        OUTPUT INSERTED.id_regla
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9)
      `, [
        tipo_mantenimiento.toUpperCase(),
        id_equipo || null,
        codigo_equipo,
        nombre_equipo || codigo_equipo,
        ubicacion_planta,
        frecuencia || 'SEMANAL',
        parseInt(anio, 10),
        parseInt(mes, 10),
        usuario_creador || 'Supervisor'
      ]);
      idReglaRecurrente = reglaRes.rows[0].id_regla;
    }

    // 1. Insertar en mto_programacion_mes
    const insertProg = await query(`
      INSERT INTO mto_programacion_mes (
        tipo_mantenimiento, id_equipo, codigo_equipo, nombre_equipo,
        ubicacion_planta, anio, mes, frecuencia, usuario_creador,
        id_regla_recurrente
      )
      OUTPUT INSERTED.id_programacion
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [
      tipo_mantenimiento.toUpperCase(),
      id_equipo || null,
      codigo_equipo,
      nombre_equipo || codigo_equipo,
      ubicacion_planta,
      parseInt(anio, 10),
      parseInt(mes, 10),
      frecuencia || 'SEMANAL',
      usuario_creador || 'Supervisor',
      idReglaRecurrente
    ]);

    const id_programacion = insertProg.rows[0].id_programacion;
    const semanasInfo = getSemanasDelMes(parseInt(anio, 10), parseInt(mes, 10));

    // 2. Insertar los 5 detalles semanales y sus registros iniciales de ejecución
    for (let i = 0; i < 5; i++) {
      const semanaNum = i + 1;
      const estaProgramada = semanas_programadas && semanas_programadas[i] ? 1 : 0;
      const rango = semanasInfo[i]?.rango || `Semana ${semanaNum}`;

      const resDetalle = await query(`
        INSERT INTO mto_detalles_programacion_semanal (
          id_programacion, semana_numero, rango_fechas_semana, estado_programado
        )
        OUTPUT INSERTED.id_detalle
        VALUES ($1, $2, $3, $4)
      `, [id_programacion, semanaNum, rango, estaProgramada]);

      const id_detalle = resDetalle.rows[0].id_detalle;

      // Crear registro de ejecución inicial
      await query(`
        INSERT INTO mto_registro_ejecucion (
          id_detalle, estado_cumplimiento, es_reprogramado
        )
        VALUES ($1, 0, 0)
      `, [id_detalle]);
    }

    return NextResponse.json({
      success: true,
      message: 'Programación creada con éxito',
      id_programacion,
      id_regla_recurrente: idReglaRecurrente
    });

  } catch (error) {
    console.error('Error al guardar programación:', error);
    return NextResponse.json({ error: error.message || 'Error al guardar programación' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();
    const { id_detalle, estado_programado } = body;

    if (!id_detalle || estado_programado === undefined) {
      return NextResponse.json({ error: 'Faltan campos obligatorios' }, { status: 400 });
    }

    await query(`
      UPDATE mto_detalles_programacion_semanal
      SET estado_programado = $1
      WHERE id_detalle = $2
    `, [estado_programado ? 1 : 0, id_detalle]);

    // Si se desprograma (elimina la semana) o se vuelve a programar limpia:
    // Limpiar cualquier estado de reprogramación, postergación u observaciones previas
    // para que nazca o quede en estado Programado limpio / sin reprogramar.
    if (!estado_programado) {
      await query(`
        UPDATE mto_registro_ejecucion
        SET estado_cumplimiento = 0,
            es_reprogramado = 0,
            fecha_reprogramada = NULL,
            es_postergado = 0,
            motivo_postergacion = NULL,
            observaciones = NULL,
            fecha_ejecucion_real = NULL,
            operario_ejecucion = NULL
        WHERE id_detalle = $1
      `, [id_detalle]);
    } else {
      // Al volver a activar la semana, asegurar que no conserve reprogramación previa
      await query(`
        UPDATE mto_registro_ejecucion
        SET es_reprogramado = 0,
            fecha_reprogramada = NULL,
            es_postergado = 0,
            motivo_postergacion = NULL
        WHERE id_detalle = $1
      `, [id_detalle]);
    }

    return NextResponse.json({ success: true, message: 'Semana actualizada con éxito' });
  } catch (error) {
    console.error('Error al actualizar semana:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const scope = searchParams.get('scope') || 'mes'; // 'mes' | 'futuro'

    if (!id) {
      return NextResponse.json({ error: 'ID de programación requerido' }, { status: 400 });
    }

    const progRes = await query(`
      SELECT id_programacion, id_regla_recurrente, anio, mes 
      FROM mto_programacion_mes 
      WHERE id_programacion = $1
    `, [parseInt(id, 10)]);

    if (progRes.rows.length === 0) {
      return NextResponse.json({ error: 'Programación no encontrada' }, { status: 404 });
    }

    const prog = progRes.rows[0];

    if (prog.id_regla_recurrente) {
      if (scope === 'futuro') {
        // Desactivar regla permanente
        await query(`
          UPDATE mto_reglas_recurrentes 
          SET activo = 0 
          WHERE id_regla = $1
        `, [prog.id_regla_recurrente]);

        // Eliminar este mes y todos los meses futuros generados por esta regla
        await query(`
          DELETE FROM mto_programacion_mes 
          WHERE id_regla_recurrente = $1 
            AND (anio > $2 OR (anio = $2 AND mes >= $3))
        `, [prog.id_regla_recurrente, prog.anio, prog.mes]);

        return NextResponse.json({ 
          success: true, 
          message: 'Regla permanente cancelada y programaciones futuras eliminadas' 
        });
      } else {
        // Eliminar solo de este mes: registrar exclusión para que no se autogenere
        await query(`
          INSERT INTO mto_reglas_recurrentes_exclusiones (id_regla, anio, mes)
          VALUES ($1, $2, $3)
        `, [prog.id_regla_recurrente, prog.anio, prog.mes]);

        await query(`
          DELETE FROM mto_programacion_mes 
          WHERE id_programacion = $1
        `, [prog.id_programacion]);

        return NextResponse.json({ 
          success: true, 
          message: 'Programación eliminada únicamente para este mes' 
        });
      }
    } else {
      // Programación estándar de un solo mes
      await query(`DELETE FROM mto_programacion_mes WHERE id_programacion = $1`, [prog.id_programacion]);
      return NextResponse.json({ success: true, message: 'Programación eliminada' });
    }
  } catch (error) {
    console.error('Error al eliminar programación:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
