const { query } = require('./src/lib/db');

async function test() {
  try {
    const res = await query(`
      SELECT DISTINCT YEAR(task_date) as anio, MONTH(task_date) as mes, COUNT(*) as cant
      FROM tasks
      WHERE machine_id = 'A32AB1CF-60D4-40F1-B62D-CD655574D0ED'
      GROUP BY YEAR(task_date), MONTH(task_date)
      ORDER BY anio DESC, mes DESC
    `);
    console.log("Fechas de tasks para MEP02:", res.rows);

    const allTasksRes = await query(`
      SELECT DISTINCT YEAR(task_date) as anio, MONTH(task_date) as mes, COUNT(*) as cant
      FROM tasks
      GROUP BY YEAR(task_date), MONTH(task_date)
      ORDER BY anio DESC, mes DESC
    `);
    console.log("Fechas de tasks generales:", allTasksRes.rows);

  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
test();

