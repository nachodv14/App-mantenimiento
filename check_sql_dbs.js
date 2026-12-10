const sql = require('mssql');
require('dotenv').config({ path: '.env' });

async function listDbs() {
  const config = {
    server: process.env.DB_SERVER || 'localhost',
    port: parseInt(process.env.DB_PORT || '1433', 10),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: {
      encrypt: false,
      trustServerCertificate: true
    }
  };

  try {
    const pool = await sql.connect(config);
    const res = await pool.request().query("SELECT name FROM sys.databases");
    console.log("Databases en SQL Server:", res.recordset.map(r => r.name));
    
    // Ver si en alguna otra base hay tasks o algo
    for (const db of res.recordset) {
      if (['master', 'tempdb', 'model', 'msdb'].includes(db.name)) continue;
      try {
        const tCount = await pool.request().query(`SELECT COUNT(*) as c FROM [${db.name}].sys.tables WHERE name = 'tasks'`);
        if (tCount.recordset[0].c > 0) {
          const rowCount = await pool.request().query(`SELECT COUNT(*) as c FROM [${db.name}].dbo.tasks`);
          console.log(`DB [${db.name}] tiene tabla tasks con ${rowCount.recordset[0].c} registros!`);
        }
      } catch (e) {
        // ignore
      }
    }
  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
listDbs();

