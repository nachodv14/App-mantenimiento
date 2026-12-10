const { query } = require('./src/lib/db');

async function test() {
  try {
    const res = await query(`
      SELECT COLUMN_NAME, DATA_TYPE 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_NAME = 'tasks'
    `);
    console.log("Columnas de tasks:", res.rows.map(r => r.COLUMN_NAME).join(', '));
  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
test();

