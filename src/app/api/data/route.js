import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const plant = searchParams.get('plant');
  const userId = searchParams.get('user_id'); // ID del usuario logueado para filtrar visibilidad

  try {
    const machines = plant 
      ? await query('SELECT id, name, sector, productive_start, productive_end FROM machines WHERE plant = $1 AND is_active = 1 ORDER BY name ASC;', [plant])
      : { rows: [] };

    // Función helper para filtrar items según visibilidad del usuario
    // Si visible_to_users es NULL o '[]' o vacío -> visible para todos
    // Si tiene IDs -> solo para esos usuarios
    const filterByVisibility = (rows) => {
      if (!userId) return rows.map(r => r.name);
      return rows
        .filter(r => {
          if (!r.visible_to_users) return true; // visible para todos
          try {
            const allowed = JSON.parse(r.visible_to_users);
            if (!Array.isArray(allowed) || allowed.length === 0) return true; // visible para todos
            return allowed.includes(userId) || allowed.includes(String(userId));
          } catch {
            return true;
          }
        })
        .map(r => r.name);
    };

    const recordTypes = await query('SELECT name, visible_to_users FROM record_types ORDER BY id ASC;');
    const natureTypes = await query('SELECT name, visible_to_users FROM nature_types ORDER BY id ASC;');
    const buildingCat = await query('SELECT name, visible_to_users FROM building_categories ORDER BY id ASC;');
    const absenceReasons = await query('SELECT name, visible_to_users FROM absence_reasons ORDER BY id ASC;');

    // Programas de mantenimiento activos configurados por el Administrador
    let programasCatalogo = [];
    try {
      const progRes = await query(`
        SELECT id_programa, codigo_maquina, nombre_equipo, tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea
        FROM mto_programas_catalogo
        WHERE activo = 1
      `);
      programasCatalogo = progRes.rows;
    } catch (e) {
      console.error('Error fetching programasCatalogo in /api/data:', e);
    }

    return NextResponse.json({
      machines: machines.rows,
      recordTypes: filterByVisibility(recordTypes.rows),
      natureTypes: filterByVisibility(natureTypes.rows),
      buildingCategories: filterByVisibility(buildingCat.rows),
      absenceReasons: filterByVisibility(absenceReasons.rows),
      programasCatalogo
    });
  } catch (error) {
    console.error('Error fetching form data:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
