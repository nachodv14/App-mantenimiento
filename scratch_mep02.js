const { query } = require('./src/lib/db');

async function run() {
  try {
    // Primero vemos cómo se calcula exactamente en metrics para que coincida exactamente con las 22 fallas y 870 min
    const res = await query(`
      SELECT 
        t.id,
        t.title,
        t.description,
        t.type,
        t.is_breakdown,
        t.created_at,
        t.start_time,
        t.end_time,
        t.total_time_minutes,
        t.status,
        m.name as machine_name,
        m.id as machine_id
      FROM tasks t
      JOIN machines m ON t.machine_id = m.id
      WHERE m.name LIKE '%MEP02%'
      ORDER BY t.created_at DESC
    `);
    
    console.log("Total tareas encontradas para MEP02:", res.rows.length);

    // Filtrar para octubre 2026
    const oct = res.rows.filter(r => {
      const d = r.start_time || r.created_at;
      const dStr = new Date(d).toISOString();
      return dStr.startsWith('2026-10');
    });

    console.log("Total tareas octubre:", oct.length);
    
    // Ver fallas
    const fallas = oct.filter(r => r.is_breakdown === 1 || r.is_breakdown === true || r.type === 'correctivo' || (r.type && r.type.toLowerCase().includes('correctivo')));
    console.log("Total fallas octubre:", fallas.length);

    // Ordenar por tiempo de intervención descendente
    fallas.sort((a, b) => (Number(b.total_time_minutes) || 0) - (Number(a.total_time_minutes) || 0));

    console.log("LISTADO DE FALLAS:");
    fallas.forEach((f, idx) => {
      console.log(`--- #${idx + 1} ---`);
      console.log(`Título: ${f.title}`);
      console.log(`Descripción: ${f.description}`);
      console.log(`Tipo: ${f.type} | is_breakdown: ${f.is_breakdown}`);
      console.log(`Tiempo (min): ${f.total_time_minutes}`);
      console.log(`Fecha inicio: ${f.start_time || f.created_at}`);
      console.log(`Fecha fin: ${f.end_time}`);
      console.log(`Estado: ${f.status}`);
    });

  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}

run();

