const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres.putlcnnpgbudzmstepaf:nachomantenimiento@aws-1-us-east-2.pooler.supabase.com:6543/postgres?pgbouncer=true',
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    console.log('Connecting to Supabase...');
    const res = await pool.query(`
      SELECT 
        t.id,
        t.task_date,
        t.task_type,
        t.nature,
        t.category,
        t.description,
        t.observaciones,
        t.start_time,
        t.end_time,
        t.total_time_minutes,
        t.start_out_time,
        t.end_out_time,
        t.stop_time_minutes,
        t.status,
        m.name as machine_name,
        u.full_name as operator_name
      FROM tasks t
      JOIN machines m ON t.machine_id = m.id
      LEFT JOIN users u ON t.operator_id = u.id
      WHERE m.name ILIKE '%MEP02%'
        AND t.task_date >= '2026-10-01' AND t.task_date <= '2026-10-31'
        AND t.status = 'APPROVED'
      ORDER BY t.total_time_minutes DESC
    `);
    
    console.log('Total tasks encontradas en Supabase para MEP02 en Octubre:', res.rows.length);

    // Filtrar aquellas que aplican como falla según el criterio de la app:
    const fallas = res.rows.filter(t => {
      const nat = (t.nature || '').toLowerCase();
      const ttype = (t.task_type || '').toLowerCase();
      return (nat.includes('falla') || ttype.includes('correctiv')) &&
             !nat.includes('preventiv') &&
             !ttype.includes('ausentismo');
    });

    console.log('Total fallas filtradas:', fallas.length);

    console.log(JSON.stringify(fallas, null, 2));

  } catch (err) {
    console.error('Error Supabase:', err.message);
  } finally {
    await pool.end();
  }
}

run();

