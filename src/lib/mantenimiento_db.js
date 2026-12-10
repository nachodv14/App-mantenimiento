import { query } from './db.js';

/**
 * Inicializa las tablas necesarias para Mantenimiento Autónomo y Preventivo en SQL Server
 */
export async function initMantenimientoTables() {
  await query(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_programacion_mes')
    BEGIN
      CREATE TABLE mto_programacion_mes (
        id_programacion INT IDENTITY(1,1) PRIMARY KEY,
        tipo_mantenimiento VARCHAR(20) NOT NULL, -- 'AUTONOMO' | 'PREVENTIVO'
        id_equipo UNIQUEIDENTIFIER NULL,
        codigo_equipo NVARCHAR(100) NOT NULL,
        nombre_equipo NVARCHAR(200) NOT NULL,
        ubicacion_planta NVARCHAR(100) NOT NULL,
        anio INT NOT NULL,
        mes INT NOT NULL,
        frecuencia NVARCHAR(50) NOT NULL, -- 'DIARIO', 'SEMANAL', 'MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL'
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        usuario_creador NVARCHAR(100) NULL
      );
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_detalles_programacion_semanal')
    BEGIN
      CREATE TABLE mto_detalles_programacion_semanal (
        id_detalle INT IDENTITY(1,1) PRIMARY KEY,
        id_programacion INT NOT NULL,
        semana_numero INT NOT NULL, -- 1 a 5
        rango_fechas_semana NVARCHAR(100) NULL,
        estado_programado BIT NOT NULL DEFAULT 0,
        CONSTRAINT FK_mto_detalles_prog FOREIGN KEY (id_programacion) 
          REFERENCES mto_programacion_mes(id_programacion) ON DELETE CASCADE
      );
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_registro_ejecucion')
    BEGIN
      CREATE TABLE mto_registro_ejecucion (
        id_ejecucion INT IDENTITY(1,1) PRIMARY KEY,
        id_detalle INT NOT NULL,
        estado_cumplimiento INT NOT NULL DEFAULT 0, -- 1 = Cumplido, 0 = No Cumplido / Pendiente
        fecha_ejecucion_real DATE NULL,
        es_reprogramado BIT NOT NULL DEFAULT 0,
        fecha_reprogramada DATE NULL,
        observaciones NVARCHAR(MAX) NULL,
        id_rpmto001_asociado INT NULL,
        usuario_registro NVARCHAR(100) NULL,
        fecha_registro DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT FK_mto_registro_detalle FOREIGN KEY (id_detalle) 
          REFERENCES mto_detalles_programacion_semanal(id_detalle) ON DELETE CASCADE
      );
    END;
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_reglas_recurrentes')
    BEGIN
      CREATE TABLE mto_reglas_recurrentes (
        id_regla INT IDENTITY(1,1) PRIMARY KEY,
        tipo_mantenimiento VARCHAR(20) NOT NULL, -- 'AUTONOMO' | 'PREVENTIVO'
        id_equipo UNIQUEIDENTIFIER NULL,
        codigo_equipo NVARCHAR(100) NOT NULL,
        nombre_equipo NVARCHAR(200) NOT NULL,
        ubicacion_planta NVARCHAR(100) NOT NULL,
        frecuencia NVARCHAR(50) NOT NULL,
        anio_inicio INT NOT NULL,
        mes_inicio INT NOT NULL,
        activo BIT NOT NULL DEFAULT 1,
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        usuario_creador NVARCHAR(100) NULL
      );
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_reglas_recurrentes_exclusiones')
    BEGIN
      CREATE TABLE mto_reglas_recurrentes_exclusiones (
        id_exclusion INT IDENTITY(1,1) PRIMARY KEY,
        id_regla INT NOT NULL,
        anio INT NOT NULL,
        mes INT NOT NULL,
        fecha_exclusion DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END;

    IF COL_LENGTH('mto_programacion_mes', 'id_regla_recurrente') IS NULL
    BEGIN
      ALTER TABLE mto_programacion_mes ADD id_regla_recurrente INT NULL;
    END;

    IF COL_LENGTH('mto_registro_ejecucion', 'es_postergado') IS NULL
    BEGIN
      ALTER TABLE mto_registro_ejecucion ADD es_postergado BIT NOT NULL DEFAULT 0;
    END;

    IF COL_LENGTH('mto_registro_ejecucion', 'motivo_postergacion') IS NULL
    BEGIN
      ALTER TABLE mto_registro_ejecucion ADD motivo_postergacion NVARCHAR(100) NULL;
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_tareas_programadas')
    BEGIN
      CREATE TABLE mto_tareas_programadas (
        id_tarea_prog INT IDENTITY(1,1) PRIMARY KEY,
        planta NVARCHAR(100) NOT NULL,
        anio INT NOT NULL,
        mes INT NOT NULL,
        descripcion NVARCHAR(MAX) NOT NULL,
        tipo_asociacion NVARCHAR(50) NOT NULL DEFAULT 'GENERAL', -- 'MAQUINA' | 'SECTOR' | 'GENERAL'
        id_equipo UNIQUEIDENTIFIER NULL,
        nombre_equipo_o_sector NVARCHAR(200) NULL,
        estado_cumplimiento INT NOT NULL DEFAULT 0, -- 1 = Realizada, 0 = Pendiente
        fecha_realizada DATE NULL,
        es_reprogramada BIT NOT NULL DEFAULT 0,
        anio_origen INT NULL,
        mes_origen INT NULL,
        observaciones NVARCHAR(MAX) NULL,
        usuario_creador NVARCHAR(100) NULL,
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        fecha_modificacion DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END;

    IF COL_LENGTH('mto_tareas_programadas', 'id_rpmto001') IS NULL
    BEGIN
      ALTER TABLE mto_tareas_programadas ADD id_rpmto001 INT NULL;
    END;

    IF COL_LENGTH('mto_tareas_programadas', 'fecha_ejecucion_programada') IS NULL
    BEGIN
      ALTER TABLE mto_tareas_programadas ADD fecha_ejecucion_programada DATE NULL;
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_programas_catalogo')
    BEGIN
      CREATE TABLE mto_programas_catalogo (
        id_programa INT IDENTITY(1,1) PRIMARY KEY,
        codigo_maquina NVARCHAR(100) NOT NULL,
        nombre_equipo NVARCHAR(200) NULL,
        tipo_mantenimiento VARCHAR(20) NOT NULL, -- 'AUTONOMO' | 'PREVENTIVO'
        frecuencia NVARCHAR(50) NOT NULL,
        nro_registro NVARCHAR(100) NOT NULL,
        nombre_tarea NVARCHAR(200) NULL,
        activo BIT NOT NULL DEFAULT 1,
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        fecha_modificacion DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END;

    -- Tablas para Checklist Dinámicos gestionados por el Administrador
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_checklist_plantillas')
    BEGIN
      CREATE TABLE mto_checklist_plantillas (
        id_plantilla INT IDENTITY(1,1) PRIMARY KEY,
        id_programa INT NOT NULL, -- Referencia a mto_programas_catalogo
        titulo NVARCHAR(250) NULL,
        requiere_horometro BIT NOT NULL DEFAULT 0,
        tipo_control_especial VARCHAR(50) NULL, -- NULL | 'SECADOR' | 'HOROMETRO_SIMPLE'
        instrucciones NVARCHAR(MAX) NULL,
        activo BIT NOT NULL DEFAULT 1,
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        fecha_modificacion DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_checklist_items')
    BEGIN
      CREATE TABLE mto_checklist_items (
        id_item INT IDENTITY(1,1) PRIMARY KEY,
        id_plantilla INT NOT NULL,
        seccion NVARCHAR(150) NOT NULL, -- Ej: 'CONFORMADO Y CALIBRADO', 'SIERRA DE CORTE'
        descripcion NVARCHAR(MAX) NOT NULL, -- Tarea o punto de inspección
        orden INT NOT NULL DEFAULT 1,
        es_critico BIT NOT NULL DEFAULT 0,
        activo BIT NOT NULL DEFAULT 1,
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_checklist_respuestas')
    BEGIN
      CREATE TABLE mto_checklist_respuestas (
        id_respuesta INT IDENTITY(1,1) PRIMARY KEY,
        task_id UNIQUEIDENTIFIER NULL, -- Vinculado a tasks(id)
        id_plantilla INT NOT NULL,
        id_programa INT NULL,
        operator_id NVARCHAR(100) NULL,
        fecha_ejecucion DATE NOT NULL,
        -- Variables de control y horómetros
        horometro_valor DECIMAL(10,2) NULL,
        temperatura_ambiente DECIMAL(5,2) NULL,
        hs_unidad_hse DECIMAL(10,2) NULL,
        hs_filtro_hfi DECIMAL(10,2) NULL,
        presion_succion DECIMAL(6,2) NULL,
        temp_succion DECIMAL(5,2) NULL,
        presion_descarga DECIMAL(6,2) NULL,
        temp_descarga DECIMAL(5,2) NULL,
        -- Respuestas detalladas en JSON: [{ id_item, seccion, descripcion, cumple: true/false, observacion: string }]
        detalles_json NVARCHAR(MAX) NOT NULL,
        observaciones_generales NVARCHAR(MAX) NULL,
        completo_100 BIT NOT NULL DEFAULT 1,
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'mto_horometros_registros')
    BEGIN
      CREATE TABLE mto_horometros_registros (
        id_registro INT IDENTITY(1,1) PRIMARY KEY,
        machine_id UNIQUEIDENTIFIER NOT NULL,
        fecha_lectura DATE NOT NULL,
        horometro_valor DECIMAL(10,2) NOT NULL,
        temperatura_ambiente DECIMAL(5,2) NULL,
        hs_unidad_hse DECIMAL(10,2) NULL,
        hs_filtro_hfi DECIMAL(10,2) NULL,
        origen VARCHAR(20) NOT NULL DEFAULT 'MANUAL', -- 'MANUAL' | 'CHECKLIST'
        tipo_mantenimiento_realizado NVARCHAR(100) NULL,
        es_service_reset BIT DEFAULT 0,
        task_id UNIQUEIDENTIFIER NULL,
        id_respuesta_checklist INT NULL,
        usuario_registro NVARCHAR(100) NULL,
        observaciones NVARCHAR(MAX) NULL,
        fecha_creacion DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        fecha_modificacion DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT FK_horometros_machine FOREIGN KEY (machine_id) REFERENCES machines(id) ON DELETE CASCADE
      );
    END;
  `);

  // Auto-seed catálogo inicial si la tabla está vacía
  const checkCount = await query(`SELECT COUNT(*) as cnt FROM mto_programas_catalogo`);
  if (parseInt(checkCount.rows[0]?.cnt || 0, 10) === 0) {
    const { MANTENIMIENTO_CATALOGO } = await import('./mantenimientoCatalogo.js');
    for (const item of MANTENIMIENTO_CATALOGO) {
      await query(`
        INSERT INTO mto_programas_catalogo 
          (codigo_maquina, nombre_equipo, tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea, activo)
        VALUES ($1, $2, $3, $4, $5, $6, 1)
      `, [
        item.codigo,
        item.equipo || item.codigo,
        item.tipo,
        item.frecuencia,
        item.nro_registro,
        item.nombre_tarea || null
      ]);
    }
  }
}

/**
 * Asegura que todas las reglas recurrentes activas se encuentren instanciadas en el mes/año solicitado
 */
export async function ensureRecurrentSchedules(planta, anio, mes, tipo_mantenimiento) {
  await initMantenimientoTables();

  const anioNum = parseInt(anio, 10);
  const mesNum = parseInt(mes, 10);

  let sqlReglas = `
    SELECT r.*
    FROM mto_reglas_recurrentes r
    WHERE r.activo = 1
      AND r.tipo_mantenimiento = $1
      AND (r.anio_inicio < $2 OR (r.anio_inicio = $2 AND r.mes_inicio <= $3))
  `;
  const params = [tipo_mantenimiento, anioNum, mesNum];

  if (planta && planta !== 'Todas') {
    sqlReglas += ` AND r.ubicacion_planta = $4`;
    params.push(planta);
  }

  const reglasRes = await query(sqlReglas, params);
  const semanasInfo = getSemanasDelMes(anioNum, mesNum);

  for (const regla of reglasRes.rows) {
    // 1. Verificar si está excluida para este mes/año
    const exclRes = await query(`
      SELECT 1 FROM mto_reglas_recurrentes_exclusiones 
      WHERE id_regla = $1 AND anio = $2 AND mes = $3
    `, [regla.id_regla, anioNum, mesNum]);

    if (exclRes.rows.length > 0) continue;

    // 2. Verificar si ya existe programación en mto_programacion_mes
    const progRes = await query(`
      SELECT id_programacion FROM mto_programacion_mes
      WHERE id_regla_recurrente = $1 AND anio = $2 AND mes = $3
    `, [regla.id_regla, anioNum, mesNum]);

    if (progRes.rows.length > 0) continue;

    // 3. Crear registro en mto_programacion_mes
    const insertProg = await query(`
      INSERT INTO mto_programacion_mes (
        tipo_mantenimiento, id_equipo, codigo_equipo, nombre_equipo,
        ubicacion_planta, anio, mes, frecuencia, usuario_creador,
        id_regla_recurrente
      )
      OUTPUT INSERTED.id_programacion
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [
      regla.tipo_mantenimiento,
      regla.id_equipo || null,
      regla.codigo_equipo,
      regla.nombre_equipo,
      regla.ubicacion_planta,
      anioNum,
      mesNum,
      regla.frecuencia,
      regla.usuario_creador || 'Sistema',
      regla.id_regla
    ]);

    const id_prog = insertProg.rows[0].id_programacion;

    // 4. Crear las 5 semanas: Semanas 1 a 4 programadas por defecto, Semana 5 no programada
    for (let i = 0; i < 5; i++) {
      const semNum = i + 1;
      const estaProgramada = semNum <= 4 ? 1 : 0;
      const rango = semanasInfo[i]?.rango || `Semana ${semNum}`;

      const resDetalle = await query(`
        INSERT INTO mto_detalles_programacion_semanal (
          id_programacion, semana_numero, rango_fechas_semana, estado_programado
        )
        OUTPUT INSERTED.id_detalle
        VALUES ($1, $2, $3, $4)
      `, [id_prog, semNum, rango, estaProgramada]);

      const id_detalle = resDetalle.rows[0].id_detalle;

      await query(`
        INSERT INTO mto_registro_ejecucion (
          id_detalle, estado_cumplimiento, es_reprogramado
        )
        VALUES ($1, 0, 0)
      `, [id_detalle]);
    }
  }
}

/**
 * Calcula rangos aproximados de fechas para las 5 semanas de un mes y año dados
 */
export function getSemanasDelMes(anio, mes) {
  // mes viene 1-12
  const primerDia = new Date(anio, mes - 1, 1);
  const ultimoDia = new Date(anio, mes, 0).getDate();

  // Dividir el mes en 5 semanas estándar de trabajo
  const s1Fin = Math.min(7, ultimoDia);
  const s2Ini = 8;
  const s2Fin = Math.min(14, ultimoDia);
  const s3Ini = 15;
  const s3Fin = Math.min(21, ultimoDia);
  const s4Ini = 22;
  const s4Fin = Math.min(28, ultimoDia);
  const s5Ini = 29;
  const s5Fin = ultimoDia;

  return [
    { semana: 1, rango: `1/${mes} al ${s1Fin}/${mes}` },
    { semana: 2, rango: `${s2Ini}/${mes} al ${s2Fin}/${mes}` },
    { semana: 3, rango: `${s3Ini}/${mes} al ${s3Fin}/${mes}` },
    { semana: 4, rango: `${s4Ini}/${mes} al ${s4Fin}/${mes}` },
    { semana: 5, rango: s5Ini <= ultimoDia ? `${s5Ini}/${mes} al ${s5Fin}/${mes}` : `N/A` }
  ];
}

/**
 * Sincroniza una tarea de RPMTO001 hacia mto_tareas_programadas
 * - Si tiene execution_date: se crea o actualiza en mto_tareas_programadas para el año/mes correspondiente.
 * - Si execution_date fue removida/null: se elimina de mto_tareas_programadas.
 * - Sincroniza estado de cumplimiento: si status es 'Verde: Tarea realizada', se marca como realizada (estado_cumplimiento = 1).
 */
export async function syncRpmtoToTareasProgramadas(rpmtoTask) {
  if (!rpmtoTask || !rpmtoTask.id) return;
  await initMantenimientoTables();

  const taskId = rpmtoTask.id;
  const rawDate = rpmtoTask.execution_date;

  // Si no tiene fecha de ejecución, eliminar de tareas programadas si existía
  if (!rawDate) {
    await query(`DELETE FROM mto_tareas_programadas WHERE id_rpmto001 = $1`, [taskId]);
    return;
  }

  // Parsear año y mes de execution_date
  let execDateStr = '';
  if (rawDate instanceof Date) {
    execDateStr = rawDate.toISOString().slice(0, 10);
  } else if (typeof rawDate === 'string') {
    execDateStr = rawDate.slice(0, 10);
  }

  const parts = execDateStr.split('-');
  if (parts.length < 3) return;
  const anio = parseInt(parts[0], 10);
  const mes = parseInt(parts[1], 10);

  const isRealizada = rpmtoTask.status && rpmtoTask.status.includes('Verde');
  const estadoCumplimiento = isRealizada ? 1 : 0;
  const fechaRealizada = isRealizada ? execDateStr : null;

  // Buscar si ya existe una tarea programada enlazada a esta tarea RPMTO001
  const existingRes = await query(`
    SELECT id_tarea_prog, anio, mes, estado_cumplimiento, fecha_realizada
    FROM mto_tareas_programadas
    WHERE id_rpmto001 = $1
  `, [taskId]);

  const descripcion = rpmtoTask.pending_work || 'Tarea RPMTO001';
  const tipoAsociacion = rpmtoTask.machine_code ? 'MAQUINA' : 'GENERAL';
  const nombreEquipo = rpmtoTask.machine_code || null;
  const observaciones = rpmtoTask.observation || null;

  if (existingRes.rows.length > 0) {
    // Ya existía: actualizarla (incluyendo moverla de anio/mes si cambió la fecha)
    const existing = existingRes.rows[0];
    await query(`
      UPDATE mto_tareas_programadas
      SET planta = $1,
          anio = $2,
          mes = $3,
          descripcion = $4,
          tipo_asociacion = $5,
          nombre_equipo_o_sector = $6,
          estado_cumplimiento = $7,
          fecha_realizada = $8,
          fecha_ejecucion_programada = $9,
          observaciones = $10,
          fecha_modificacion = CURRENT_TIMESTAMP
      WHERE id_tarea_prog = $11
    `, [
      rpmtoTask.plant,
      anio,
      mes,
      descripcion,
      tipoAsociacion,
      nombreEquipo,
      estadoCumplimiento,
      fechaRealizada,
      execDateStr,
      observaciones,
      existing.id_tarea_prog
    ]);
  } else {
    // No existía: crear nueva tarea programada
    await query(`
      INSERT INTO mto_tareas_programadas (
        planta, anio, mes, descripcion, tipo_asociacion,
        nombre_equipo_o_sector, estado_cumplimiento, fecha_realizada,
        fecha_ejecucion_programada, observaciones, usuario_creador,
        id_rpmto001, fecha_creacion, fecha_modificacion
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `, [
      rpmtoTask.plant,
      anio,
      mes,
      descripcion,
      tipoAsociacion,
      nombreEquipo,
      estadoCumplimiento,
      fechaRealizada,
      execDateStr,
      observaciones,
      rpmtoTask.requested_by || 'RPMTO001',
      taskId
    ]);
  }
}

/**
 * Sincroniza desde mto_tareas_programadas hacia rpmto001_tasks cuando cambia estado_cumplimiento o fecha_realizada
 */
export async function syncTareasProgramadasToRpmto(id_tarea_prog, estado_cumplimiento, fecha_realizada) {
  if (!id_tarea_prog) return;
  await initMantenimientoTables();

  const progRes = await query(`
    SELECT id_rpmto001, estado_cumplimiento, fecha_realizada
    FROM mto_tareas_programadas
    WHERE id_tarea_prog = $1
  `, [id_tarea_prog]);

  if (progRes.rows.length === 0 || !progRes.rows[0].id_rpmto001) {
    return; // No está vinculada a RPMTO001
  }

  const idRpmto = progRes.rows[0].id_rpmto001;
  const isCumplida = estado_cumplimiento === 1;

  if (isCumplida) {
    const newStatus = 'Verde: Tarea realizada';
    await query(`
      UPDATE rpmto001_tasks
      SET status = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [newStatus, idRpmto]);
  } else {
    // Si se desmarca (estado = 0): regresa a Azul
    const newStatus = 'Azul: En posibilidad de realización';
    await query(`
      UPDATE rpmto001_tasks
      SET status = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [newStatus, idRpmto]);
  }
}

