const { query } = require('./src/lib/db');

async function test() {
  try {
    const res = await query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_TYPE = 'BASE TABLE'
    `);
    console.log("Tablas en la BD:", res.rows.map(r => r.TABLE_NAME));

    // Ver si hay máquinas con nombres parecidos o en otras plantas o duplicadas
    const m = await query("SELECT id, name, plant FROM machines WHERE name LIKE '%MEP%' OR name LIKE '%Malladora%'");
    console.log("Máquinas encontradas:", m.rows);

    // Ver tareas con machine_id en esa lista
    const t = await query("SELECT t.id, t.plant, t.task_date, t.machine_id, t.description FROM tasks t");
    console.log("Muestra de tareas en BD:", t.rows.slice(0, 10));

  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
test();

