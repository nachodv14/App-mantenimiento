const sql = require('mssql');
require('dotenv').config({ path: '.env' });

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: '127.0.0.1',
  database: process.env.DB_NAME,
  port: 1433,
  options: {
    encrypt: false,
    trustServerCertificate: true
  },
  pool: { max: 1, min: 1, idleTimeoutMillis: 5000 }
};

// 2. RPMTO156 - SEC01 SEMESTRAL (16 tareas)
const itemsSec01Semestral = [
  { seccion: 'CONDICIONES OPERATIVAS', descripcion: 'Máquina parada, sin suministro de energía' },
  { seccion: 'CONDICIONES OPERATIVAS', descripcion: 'Señalizar en tablero eléctrico el corte de energía' },
  { seccion: 'NEUMATICA', descripcion: 'Inspección pérdidas de aire. Notificar. Reparar' },
  { seccion: 'LIMPIEZA', descripcion: 'Higiene general del equipo' },
  { seccion: 'LIMPIEZA', descripcion: 'Higiene del condensador de aire con aire comprimido' },
  { seccion: 'DRENAJE', descripcion: 'Control correcto funcionamiento del colector de drenaje del condensador. Notificar anomalías' },
  { seccion: 'DRENAJE', descripcion: 'Higiene del colector de drenaje del condensador' },
  { seccion: 'DRENAJE', descripcion: 'Higiene de tamiz de drenaje dentro de la válvula de bola de drenaje' },
  { seccion: 'DRENAJE', descripcion: 'Control de válvula de membrana de drenaje' },
  { seccion: 'CONTROL OPERATIVO', descripcion: 'Controlar presiones de funcionamiento, temperaturas y configuración de tiempo. Notificar desviaciones' },
  { seccion: 'ELECTRICO', descripcion: 'Verificar en pantalla estado de motores. Notificar desviaciones' },
  { seccion: 'FILTRACION', descripcion: 'Cambio del cartucho del prefiltro (partículas)' },
  { seccion: 'FILTRACION', descripcion: 'Cambio del cartucho del postfiltro (coalescente)' },
  { seccion: 'PARAMETROS Y LECTURAS', descripcion: 'Control de Temperatura de entrada (°C)' },
  { seccion: 'PARAMETROS Y LECTURAS', descripcion: 'Control de Temperatura de salida (°C)' },
  { seccion: 'PARAMETROS Y LECTURAS', descripcion: 'Control de Temperatura ambiente (°C)' },
  { seccion: 'HOROMETRO / FUNCIONAMIENTO', descripcion: 'Lectura de Tiempo total (HS)' },
  { seccion: 'HOROMETRO / FUNCIONAMIENTO', descripcion: 'Lectura de Tiempo (HS) para cambio de filtro' }
];

// 3. RPMTO157 - SEC01 ANUAL (15 tareas)
const itemsSec01Anual = [
  { seccion: 'CONDICIONES OPERATIVAS', descripcion: 'Máquina parada, sin suministro de energía' },
  { seccion: 'CONDICIONES OPERATIVAS', descripcion: 'Señalizar en tablero eléctrico el corte de energía' },
  { seccion: 'NEUMATICA', descripcion: 'Inspección pérdidas de aire. Notificar. Reparar' },
  { seccion: 'LIMPIEZA', descripcion: 'Higiene general del equipo' },
  { seccion: 'LIMPIEZA', descripcion: 'Higiene del condensador de aire con aire comprimido' },
  { seccion: 'DRENAJE', descripcion: 'Higiene y control correcto funcionamiento del colector de drenaje del condensador. Notificar anomalías' },
  { seccion: 'DRENAJE', descripcion: 'Higiene de tamiz de drenaje dentro de la válvula de bola de drenaje' },
  { seccion: 'DRENAJE', descripcion: 'Cambio de válvula de membrana de drenaje' },
  { seccion: 'CONTROL OPERATIVO', descripcion: 'Controlar presiones de funcionamiento, temperaturas y configuración de tiempo. Notificar desviaciones' },
  { seccion: 'ELECTRICO', descripcion: 'Verificar en pantalla estado de motores. Notificar desviaciones' },
  { seccion: 'FILTRACION', descripcion: 'Cambio del cartucho del prefiltro (partículas)' },
  { seccion: 'FILTRACION', descripcion: 'Cambio del cartucho del postfiltro (coalescente)' },
  { seccion: 'PARAMETROS Y LECTURAS', descripcion: 'Control de Temperatura de entrada (°C)' },
  { seccion: 'PARAMETROS Y LECTURAS', descripcion: 'Control de Temperatura de salida (°C)' },
  { seccion: 'PARAMETROS Y LECTURAS', descripcion: 'Control de Temperatura ambiente (°C)' },
  { seccion: 'HOROMETRO / FUNCIONAMIENTO', descripcion: 'Lectura de Tiempo total (HS)' },
  { seccion: 'HOROMETRO / FUNCIONAMIENTO', descripcion: 'Lectura de Tiempo (HS) para cambio de filtro' }
];

// 4. RPMTO185 - HD01 / HD02 SEMANAL (9 tareas)
const itemsHidroSemanal = [
  { seccion: 'CONDICIONES OPERATIVAS', descripcion: 'Máquina parada, sin suministro de energía' },
  { seccion: 'ELECTRICO', descripcion: 'Verificar estado de cable de alimentación. Notificar en caso que esté dañado' },
  { seccion: 'MECANICA / MANGUERAS', descripcion: 'Verificar estado de mangueras. Notificar ante desviaciones' },
  { seccion: 'VALVULAS', descripcion: 'Verificar estado y funcionamiento correcto de válvulas. Limpiar con WD40' },
  { seccion: 'PICOS Y BOQUILLAS', descripcion: 'Verificar estado de picos y boquilla. Lavar con agua y detergente' },
  { seccion: 'FILTRACION DE AGUA', descripcion: 'Verificar estado de filtro de agua. Higienizar. Notificar en caso de ser necesario cambiar' },
  { seccion: 'LUBRICACION', descripcion: 'Verificar nivel de aceite. Completar en caso de ser necesario, notificar' },
  { seccion: 'ESTRUCTURA / PARTES', descripcion: 'Verificar estado de las partes. Notificar ante desviaciones' },
  { seccion: 'LIMPIEZA', descripcion: 'Orden e higiene del equipo con aire comprimido' }
];

async function insertItems(pool, plantillaId, items) {
  const req = pool.request();
  req.input('plantillaId', sql.Int, plantillaId);
  await req.query('DELETE FROM mto_checklist_items WHERE id_plantilla = @plantillaId');

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const r = pool.request();
    r.input('pId', sql.Int, plantillaId);
    r.input('sec', sql.NVarChar(150), it.seccion);
    r.input('desc', sql.NVarChar(sql.MAX), it.descripcion);
    r.input('ord', sql.Int, i + 1);
    await r.query('INSERT INTO mto_checklist_items (id_plantilla, seccion, descripcion, orden, es_critico, activo) VALUES (@pId, @sec, @desc, @ord, 0, 1)');
  }
  console.log(`Plantilla ${plantillaId}: ${items.length} items.`);
}

async function getOrCreatePlantilla(pool, idPrograma, titulo, instrucciones) {
  const r = await pool.request()
    .input('id_programa', sql.Int, idPrograma)
    .query('SELECT id_plantilla FROM mto_checklist_plantillas WHERE id_programa = @id_programa');
  if (r.recordset.length > 0) {
    return r.recordset[0].id_plantilla;
  }
  const ins = await pool.request()
    .input('id_programa', sql.Int, idPrograma)
    .input('titulo', sql.NVarChar, titulo)
    .input('instrucciones', sql.NVarChar, instrucciones)
    .query('INSERT INTO mto_checklist_plantillas (id_programa, titulo, instrucciones, requiere_horometro, activo) OUTPUT INSERTED.id_plantilla VALUES (@id_programa, @titulo, @instrucciones, 0, 1)');
  return ins.recordset[0].id_plantilla;
}

(async () => {
  const pool = await sql.connect(config);
  console.log('Conectado a SQL Server.');

  // SEC01 Semestral y Anual
  await insertItems(pool, 332, itemsSec01Semestral);
  await insertItems(pool, 330, itemsSec01Anual);

  // HD01 (id_programa 557)
  const pHD01 = await getOrCreatePlantilla(pool, 557, 'PREVENTIVO SEMANAL - HIDROLAVADORA (HD01)', 'Máquina parada, sin suministro de energía.');
  await insertItems(pool, pHD01, itemsHidroSemanal);

  // HD02 (id_programa 558)
  const pHD02 = await getOrCreatePlantilla(pool, 558, 'PREVENTIVO SEMANAL - HIDROLAVADORA (HD02)', 'Máquina parada, sin suministro de energía.');
  await insertItems(pool, pHD02, itemsHidroSemanal);

  await pool.close();
  console.log('Finalizado correctamente.');
})().catch(console.error);
