const sql = require('mssql');
require('dotenv').config({ path: '.env' });

async function checkP04Fast() {
  const conn = new sql.ConnectionPool({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: '127.0.0.1',
    database: process.env.DB_NAME,
    port: 1433,
    options: { encrypt: false, trustServerCertificate: true, requestTimeout: 30000 },
    pool: { max: 1, min: 1, idleTimeoutMillis: 5000 }
  });
  await conn.connect();

  const items = await conn.request().query(`
    SELECT i.orden, i.seccion, i.descripcion
    FROM mto_checklist_items i
    WHERE i.id_plantilla = 321
    ORDER BY i.orden
  `);
  console.log('--- ITEMS DE PLANTILLA 321 (SEMANAL P04):');
  console.table(items.recordset);

  await conn.close();
}

checkP04Fast().catch(console.error);
