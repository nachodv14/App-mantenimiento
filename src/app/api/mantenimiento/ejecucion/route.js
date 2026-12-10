import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables, getSemanasDelMes } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

export async function PUT(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();
    const { id_ejecucion, id_detalle, estado_cumplimiento, fecha_ejecucion_real, usuario_registro } = body;

    if (!id_ejecucion && !id_detalle) {
      return NextResponse.json({ error: 'id_ejecucion o id_detalle requerido' }, { status: 400 });
    }

    const nuevoEstado = estado_cumplimiento === 1 || estado_cumplimiento === true ? 1 : 0;
    const fechaReal = nuevoEstado === 1 ? (fecha_ejecucion_real || new Date().toISOString().slice(0, 10)) : null;

    if (id_ejecucion) {
      await query(`
        UPDATE mto_registro_ejecucion
        SET estado_cumplimiento = $1,
            fecha_ejecucion_real = $2,
            usuario_registro = $3,
            fecha_registro = CURRENT_TIMESTAMP
        WHERE id_ejecucion = $4
      `, [nuevoEstado, fechaReal, usuario_registro || 'Supervisor', id_ejecucion]);
    } else {
      // Si no existía, buscar o insertar por id_detalle
      const check = await query(`SELECT id_ejecucion FROM mto_registro_ejecucion WHERE id_detalle = $1`, [id_detalle]);
      if (check.rows.length > 0) {
        await query(`
          UPDATE mto_registro_ejecucion
          SET estado_cumplimiento = $1,
              fecha_ejecucion_real = $2,
              usuario_registro = $3,
              fecha_registro = CURRENT_TIMESTAMP
          WHERE id_detalle = $4
        `, [nuevoEstado, fechaReal, usuario_registro || 'Supervisor', id_detalle]);
      } else {
        await query(`
          INSERT INTO mto_registro_ejecucion (id_detalle, estado_cumplimiento, fecha_ejecucion_real, usuario_registro)
          VALUES ($1, $2, $3, $4)
        `, [id_detalle, nuevoEstado, fechaReal, usuario_registro || 'Supervisor']);
      }
    }

    return NextResponse.json({ success: true, message: 'Estado de cumplimiento actualizado' });

  } catch (error) {
    console.error('Error al actualizar ejecución:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();

    const {
      id_ejecucion,
      id_detalle,
      accion, // 'REPROGRAMAR' | 'DERIVAR_RPMTO' | 'POSTERGAR_AUTONOMO'
      // Para Reprogramación:
      fecha_reprogramada,
      observaciones,
      usuario_registro,
      // Para Postergación Autónomos:
      motivo_postergacion,
      // Para Derivación RPMTO001:
      plant,
      machine_code,
      pending_work,
      criticality,
      supplies_needed,
      supplies_status
    } = body;

    if (accion === 'POSTERGAR_AUTONOMO') {
      const motivosValidos = ['Carencia de personal', 'Necesidad productiva', 'Maquina sin uso'];
      if (!motivo_postergacion || !motivosValidos.includes(motivo_postergacion)) {
        return NextResponse.json({ error: 'Debe seleccionar un motivo válido de postergación.' }, { status: 400 });
      }

      if (!id_detalle) {
        return NextResponse.json({ error: 'id_detalle requerido para postergar' }, { status: 400 });
      }

      const fechaHoy = new Date().toISOString().slice(0, 10);
      const obsTexto = observaciones && observaciones.trim() 
        ? `[Postergado - ${motivo_postergacion}]: ${observaciones.trim()}`
        : `[Postergado - ${motivo_postergacion}]`;

      const check = await query(`SELECT id_ejecucion FROM mto_registro_ejecucion WHERE id_detalle = $1`, [id_detalle]);
      if (check.rows.length > 0) {
        await query(`
          UPDATE mto_registro_ejecucion
          SET estado_cumplimiento = 1,
              fecha_ejecucion_real = COALESCE(fecha_ejecucion_real, $1),
              es_postergado = 1,
              motivo_postergacion = $2,
              observaciones = $3,
              usuario_registro = $4,
              fecha_registro = CURRENT_TIMESTAMP
          WHERE id_detalle = $5
        `, [fechaHoy, motivo_postergacion, obsTexto, usuario_registro || 'Supervisor', id_detalle]);
      } else {
        await query(`
          INSERT INTO mto_registro_ejecucion (
            id_detalle, estado_cumplimiento, fecha_ejecucion_real, es_postergado, motivo_postergacion, observaciones, usuario_registro
          ) VALUES ($1, 1, $2, 1, $3, $4, $5)
        `, [id_detalle, fechaHoy, motivo_postergacion, obsTexto, usuario_registro || 'Supervisor']);
      }

      return NextResponse.json({
        success: true,
        message: 'Mantenimiento autónomo marcado como postergado y realizado con justificación.'
      });
    }

    if (accion === 'REPROGRAMAR') {
      if (!observaciones || !observaciones.trim()) {
        return NextResponse.json({ error: 'La justificación en observaciones es obligatoria para reprogramar' }, { status: 400 });
      }

      if (!fecha_reprogramada) {
        return NextResponse.json({ error: 'Debe ingresar la fecha de reprogramación' }, { status: 400 });
      }

      if (!id_detalle) {
        return NextResponse.json({ error: 'id_detalle requerido para reprogramar' }, { status: 400 });
      }

      // Obtener detalle y programación original
      const detRes = await query(`
        SELECT 
          d.id_detalle,
          d.id_programacion,
          d.semana_numero,
          p.tipo_mantenimiento,
          p.id_equipo,
          p.codigo_equipo,
          p.nombre_equipo,
          p.ubicacion_planta,
          p.anio,
          p.mes,
          p.frecuencia
        FROM mto_detalles_programacion_semanal d
        JOIN mto_programacion_mes p ON d.id_programacion = p.id_programacion
        WHERE d.id_detalle = $1
      `, [id_detalle]);

      if (detRes.rows.length === 0) {
        return NextResponse.json({ error: 'Detalle de programación no encontrado' }, { status: 404 });
      }

      const orig = detRes.rows[0];

      // Los autónomos no deben tener la opción de reprogramarse
      if (orig.tipo_mantenimiento === 'AUTONOMO') {
        return NextResponse.json({ error: 'Los mantenimientos autónomos no pueden ser reprogramados.' }, { status: 400 });
      }

      // Parsear fecha_reprogramada (YYYY-MM-DD)
      const [repY, repM, repD] = fecha_reprogramada.split('-').map(Number);
      const targetYear = repY;
      const targetMonth = repM;
      const targetDay = repD;

      // Determinar la semana de destino según el día del mes
      let targetWeek = 1;
      if (targetDay <= 7) targetWeek = 1;
      else if (targetDay <= 14) targetWeek = 2;
      else if (targetDay <= 21) targetWeek = 3;
      else if (targetDay <= 28) targetWeek = 4;
      else targetWeek = 5;

      // 1. Dejar la semana marcada como programada en el mes de origen, pero
      // actualizar (o insertar) el registro de ejecución marcándolo como NO cumplida y REPROGRAMADA
      const textoObsOrigen = `[Reprogramado a ${String(targetMonth).padStart(2, '0')}/${targetYear} Sem.${targetWeek}]: ${observaciones.trim()}`;
      
      const checkOrigExec = await query(`SELECT id_ejecucion FROM mto_registro_ejecucion WHERE id_detalle = $1`, [id_detalle]);
      if (checkOrigExec.rows.length > 0) {
        await query(`
          UPDATE mto_registro_ejecucion
          SET estado_cumplimiento = 0,
              es_reprogramado = 1,
              fecha_reprogramada = $1,
              observaciones = $2,
              usuario_registro = $3,
              fecha_registro = CURRENT_TIMESTAMP
          WHERE id_detalle = $4
        `, [fecha_reprogramada, textoObsOrigen, usuario_registro || 'Supervisor', id_detalle]);
      } else {
        await query(`
          INSERT INTO mto_registro_ejecucion (
            id_detalle, estado_cumplimiento, es_reprogramado, fecha_reprogramada, observaciones, usuario_registro
          ) VALUES ($1, 0, 1, $2, $3, $4)
        `, [id_detalle, fecha_reprogramada, textoObsOrigen, usuario_registro || 'Supervisor']);
      }

      // 2. Agendar en el nuevo mes y semana destino
      let targetIdProg = null;
      const checkDest = await query(`
        SELECT id_programacion 
        FROM mto_programacion_mes
        WHERE tipo_mantenimiento = 'PREVENTIVO'
          AND anio = $1 AND mes = $2
          AND ubicacion_planta = $3
          AND (id_equipo = $4 OR codigo_equipo = $5)
      `, [targetYear, targetMonth, orig.ubicacion_planta, orig.id_equipo, orig.codigo_equipo]);

      if (checkDest.rows.length > 0) {
        targetIdProg = checkDest.rows[0].id_programacion;
      } else {
        const insProg = await query(`
          INSERT INTO mto_programacion_mes (
            tipo_mantenimiento, id_equipo, codigo_equipo, nombre_equipo,
            ubicacion_planta, anio, mes, frecuencia, usuario_creador
          ) 
          OUTPUT INSERTED.id_programacion
          VALUES ('PREVENTIVO', $1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          orig.id_equipo,
          orig.codigo_equipo,
          orig.nombre_equipo,
          orig.ubicacion_planta,
          targetYear,
          targetMonth,
          orig.frecuencia || 'MENSUAL',
          usuario_registro || 'Supervisor'
        ]);
        targetIdProg = insProg.rows[0].id_programacion;

        const semanasInfo = getSemanasDelMes(targetYear, targetMonth);
        for (const s of semanasInfo) {
          await query(`
            INSERT INTO mto_detalles_programacion_semanal (
              id_programacion, semana_numero, rango_fechas_semana, estado_programado
            ) VALUES ($1, $2, $3, 0)
          `, [targetIdProg, s.semana, s.rango]);
        }
      }

      // Marcar la semana destino como programada
      await query(`
        UPDATE mto_detalles_programacion_semanal
        SET estado_programado = 1
        WHERE id_programacion = $1 AND semana_numero = $2
      `, [targetIdProg, targetWeek]);

      // Obtener el id_detalle de la semana destino
      const targetDetRes = await query(`
        SELECT id_detalle 
        FROM mto_detalles_programacion_semanal 
        WHERE id_programacion = $1 AND semana_numero = $2
      `, [targetIdProg, targetWeek]);

      if (targetDetRes.rows.length > 0) {
        const targetIdDetalle = targetDetRes.rows[0].id_detalle;
        const textoObsDestino = `[Viene reprogramado de ${String(orig.mes).padStart(2, '0')}/${orig.anio} Sem.${orig.semana_numero}]: ${observaciones.trim()}`;

        // Registrar en mto_registro_ejecucion del nuevo mes (pero NO marcarlo como reprogramado, es una tarea nueva a cumplir)
        const checkExec = await query(`SELECT id_ejecucion FROM mto_registro_ejecucion WHERE id_detalle = $1`, [targetIdDetalle]);
        if (checkExec.rows.length > 0) {
          await query(`
            UPDATE mto_registro_ejecucion
            SET observaciones = $1,
                usuario_registro = $2,
                fecha_registro = CURRENT_TIMESTAMP
            WHERE id_detalle = $3
          `, [textoObsDestino, usuario_registro || 'Supervisor', targetIdDetalle]);
        } else {
          await query(`
            INSERT INTO mto_registro_ejecucion (
              id_detalle, estado_cumplimiento, es_reprogramado, observaciones, usuario_registro
            ) VALUES ($1, 0, 0, $2, $3)
          `, [targetIdDetalle, textoObsDestino, usuario_registro || 'Supervisor']);
        }
      }

      return NextResponse.json({
        success: true,
        message: `Tarea marcada como reprogramada y agendada para ${targetYear}-${String(targetMonth).padStart(2, '0')} (Semana ${targetWeek}).`
      });
    }

    let targetIdEjecucion = id_ejecucion;

    // Asegurar que existe el registro de ejecución para derivación RPMTO001
    if (!targetIdEjecucion && id_detalle) {
      const check = await query(`SELECT id_ejecucion FROM mto_registro_ejecucion WHERE id_detalle = $1`, [id_detalle]);
      if (check.rows.length > 0) {
        targetIdEjecucion = check.rows[0].id_ejecucion;
      } else {
        const ins = await query(`
          INSERT INTO mto_registro_ejecucion (id_detalle, estado_cumplimiento, es_reprogramado)
          OUTPUT INSERTED.id_ejecucion
          VALUES ($1, 0, 0)
        `, [id_detalle]);
        targetIdEjecucion = ins.rows[0].id_ejecucion;
      }
    }

    if (!targetIdEjecucion) {
      return NextResponse.json({ error: 'Registro de ejecución no identificado' }, { status: 400 });
    } else if (accion === 'DERIVAR_RPMTO') {
      if (!pending_work || !pending_work.trim()) {
        return NextResponse.json({ error: 'La descripción del trabajo/anomalía es obligatoria para RPMTO001' }, { status: 400 });
      }

      // Mapear supplies_status y status de forma bidireccional y consistente
      const isEnEsperaRepuestos = supplies_status === 'En espera de repuestos' || supplies_status === 'Necesario compra/fabricación';
      const rpmtoStatus = isEnEsperaRepuestos 
        ? 'Amarillo: Tarea pendiente insumos' 
        : 'Azul: En posibilidad de realización';
      const finalSuppliesStatus = isEnEsperaRepuestos 
        ? 'Necesario compra/fabricación' 
        : 'Recursos disponibles';

      // Insertar en rpmto001_tasks
      const insRpmto = await query(`
        INSERT INTO rpmto001_tasks (
          plant, status, machine_code, pending_work, criticality,
          requested_by, request_date, supplies_needed, supplies_status, observation
        )
        OUTPUT INSERTED.id
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `, [
        plant || 'General',
        rpmtoStatus,
        machine_code || '',
        pending_work.trim(),
        criticality || 50,
        usuario_registro || 'Supervisor',
        new Date().toISOString().slice(0, 10),
        supplies_needed || '',
        finalSuppliesStatus,
        observaciones ? `[Derivado de Mantenimiento]: ${observaciones}` : '[Derivado de Mantenimiento]'
      ]);

      const id_rpmto = insRpmto.rows[0].id;

      // Vincular en mto_registro_ejecucion
      await query(`
        UPDATE mto_registro_ejecucion
        SET id_rpmto001_asociado = $1,
            observaciones = CONCAT(ISNULL(observaciones, ''), ' [RPMTO001 #', $1, ' generado]')
        WHERE id_ejecucion = $2
      `, [id_rpmto, targetIdEjecucion]);

      return NextResponse.json({
        success: true,
        message: `Anomalía derivada con éxito a RPMTO001 (#${id_rpmto})`,
        id_rpmto
      });
    }

    return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });

  } catch (error) {
    console.error('Error en ejecución/reprogramación:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
