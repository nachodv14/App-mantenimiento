const sql = require('mssql');
require('dotenv').config({ path: '.env' });

async function checkP04() {
  const pool = await sql.connect({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: '127.0.0.1',
    database: process.env.DB_NAME,
    port: 1433,
    options: { encrypt: false, trustServerCertificate: true },
    pool: { max: 1, min: 1, idleTimeoutMillis: 5000 }
  });

  const plantillas = await pool.request().query(`
    SELECT p.id_plantilla, p.id_programa, p.titulo, p.requiere_horometro, p.tipo_control_especial,
           c.codigo_maquina, c.frecuencia, c.nro_registro
    FROM mto_checklist_plantillas p
    JOIN mto_programas_catalogo c ON p.id_programa = c.id_programa
    WHERE c.codigo_maquina IN ('P04', 'P08', 'P09', 'P05', 'P06')
    ORDER BY c.codigo_maquina, c.frecuencia
  `);
  console.log('--- PLANTILLAS COMPRESORES:');
  console.table(plantillas.recordset);

  const items = await pool.request().query(`
    SELECT i.id_plantilla, c.codigo_maquina, c.frecuencia, i.orden, i.seccion, i.descripcion
    FROM mto_checklist_items i
    JOIN mto_checklist_plantillas p ON i.id_plantilla = p.id_plantilla
    JOIN mto_programas_catalogo c ON p.id_programa = c.id_programa
    WHERE c.codigo_maquina IN ('P04', 'P08', 'P09')
    ORDER BY c.frecuencia, i.orden
  `);
  console.log('--- ITEMS DE P04 / P08 / P09:');
  console.table(items.recordset);

  await pool.close();
}

checkP04().catch(console.error);
