const { query } = require('./src/lib/db');

async function test() {
  try {
    const t = await query(`
      SELECT 
        t.id, t.plant, t.machine_id, t.affects_availability, t.final_state, 
        t.stop_time_minutes, t.start_out_time, t.end_out_time, t.status, 
        t.deviation, t.description, m.name as machine_name
      FROM tasks t
      LEFT JOIN machines m ON t.machine_id = m.id
      WHERE t.plant = 'SL1'
    `);
    console.log('Tareas SL1 en DB:', t.rows.length);
    console.log(JSON.stringify(t.rows, null, 2));
  } catch(e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
test();

