const { query } = require('./src/lib/db');

async function test() {
  try {
    // Buscar la máquina MEP02
    const machRes = await query("SELECT id, name, plant, productive_start, productive_end FROM machines WHERE name LIKE '%MEP02%'");
    console.log("Máquinas MEP02:", machRes.rows);

    if (machRes.rows.length === 0) {
      console.log("No se encontró máquina con nombre MEP02");
      return;
    }

    const mep02 = machRes.rows[0];

    // Buscar las tareas de octubre 2026 de MEP02
    const res = await query(`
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
        u.full_name as operator_name
      FROM tasks t
      LEFT JOIN users u ON t.operator_id = u.id
      WHERE t.machine_id = $1
        AND t.task_date >= '2026-10-01' AND t.task_date <= '2026-10-31'
        AND t.status = 'APPROVED'
      ORDER BY t.total_time_minutes DESC
    `, [mep02.id]);

    console.log("Total tareas APPROVED en octubre para MEP02:", res.rows.length);

    // Filtrar aquellas que aplican como falla según el criterio de la app:
    // const nat = (t.nature || '').toLowerCase();
    // const ttype = (t.task_type || '').toLowerCase();
    // const isFailure = (nat.includes('falla') || ttype.includes('correctiv')) &&
    //                   !nat.includes('preventiv') &&
    //                   !ttype.includes('ausentismo');
    const fallas = res.rows.filter(t => {
      const nat = (t.nature || '').toLowerCase();
      const ttype = (t.task_type || '').toLowerCase();
      return (nat.includes('falla') || ttype.includes('correctiv')) &&
             !nat.includes('preventiv') &&
             !ttype.includes('ausentismo');
    });

    console.log("Total fallas filtradas:", fallas.length);

    // Imprimir todas
    console.log(JSON.stringify(fallas, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
test();

