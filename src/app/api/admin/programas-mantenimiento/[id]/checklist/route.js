import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/programas-mantenimiento/[id]/checklist
 * Obtiene la plantilla de checklist y sus ítems/tareas para un programa dado
 */
export async function GET(request, { params }) {
  try {
    await initMantenimientoTables();
    const resolvedParams = await params;
    const idPrograma = parseInt(resolvedParams.id, 10);

    if (isNaN(idPrograma)) {
      return NextResponse.json({ error: 'ID de programa inválido' }, { status: 400 });
    }

    // 1. Obtener datos del programa
    const progRes = await query(`
      SELECT id_programa, codigo_maquina, nombre_equipo, tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea
      FROM mto_programas_catalogo
      WHERE id_programa = $1
    `, [idPrograma]);

    if (progRes.rows.length === 0) {
      return NextResponse.json({ error: 'Programa no encontrado' }, { status: 404 });
    }

    const programa = progRes.rows[0];

    // 2. Obtener plantilla (si existe)
    const plantRes = await query(`
      SELECT id_plantilla, id_programa, titulo, requiere_horometro, tipo_control_especial, instrucciones, activo
      FROM mto_checklist_plantillas
      WHERE id_programa = $1 AND activo = 1
    `, [idPrograma]);

    let plantilla = plantRes.rows[0] || null;
    let items = [];

    if (plantilla) {
      const itemsRes = await query(`
        SELECT id_item, id_plantilla, seccion, descripcion, orden, es_critico, activo
        FROM mto_checklist_items
        WHERE id_plantilla = $1 AND activo = 1
        ORDER BY orden ASC, id_item ASC
      `, [plantilla.id_plantilla]);
      items = itemsRes.rows;
    }

    return NextResponse.json({
      success: true,
      programa,
      plantilla,
      items
    });
  } catch (error) {
    console.error('Error fetching checklist plantilla:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/programas-mantenimiento/[id]/checklist
 * Guarda o actualiza la plantilla y la lista completa de ítems para un programa
 */
export async function POST(request, { params }) {
  try {
    await initMantenimientoTables();
    const resolvedParams = await params;
    const idPrograma = parseInt(resolvedParams.id, 10);

    if (isNaN(idPrograma)) {
      return NextResponse.json({ error: 'ID de programa inválido' }, { status: 400 });
    }

    const body = await request.json();
    const {
      titulo,
      requiere_horometro,
      tipo_control_especial, // 'SECADOR' | 'HOROMETRO_SIMPLE' | null
      instrucciones,
      items = [] // [{ seccion, descripcion, orden, es_critico }]
    } = body;

    // 1. Buscar o crear la plantilla
    const plantCheck = await query(`
      SELECT id_plantilla FROM mto_checklist_plantillas WHERE id_programa = $1
    `, [idPrograma]);

    let idPlantilla = null;

    if (plantCheck.rows.length > 0) {
      idPlantilla = plantCheck.rows[0].id_plantilla;
      await query(`
        UPDATE mto_checklist_plantillas
        SET titulo = $1,
            requiere_horometro = $2,
            tipo_control_especial = $3,
            instrucciones = $4,
            activo = 1,
            fecha_modificacion = CURRENT_TIMESTAMP
        WHERE id_plantilla = $5
      `, [
        titulo || null,
        requiere_horometro ? 1 : 0,
        tipo_control_especial || null,
        instrucciones || null,
        idPlantilla
      ]);
    } else {
      const insertPlant = await query(`
        INSERT INTO mto_checklist_plantillas
          (id_programa, titulo, requiere_horometro, tipo_control_especial, instrucciones, activo)
        OUTPUT INSERTED.id_plantilla
        VALUES ($1, $2, $3, $4, $5, 1)
      `, [
        idPrograma,
        titulo || null,
        requiere_horometro ? 1 : 0,
        tipo_control_especial || null,
        instrucciones || null
      ]);
      idPlantilla = insertPlant.rows[0].id_plantilla;
    }

    // 2. Reemplazar/actualizar ítems
    // Desactivamos los ítems previos de esta plantilla
    await query(`
      UPDATE mto_checklist_items
      SET activo = 0
      WHERE id_plantilla = $1
    `, [idPlantilla]);

    // Insertar ítems actualizados
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.descripcion || !it.descripcion.trim()) continue;

      await query(`
        INSERT INTO mto_checklist_items
          (id_plantilla, seccion, descripcion, orden, es_critico, activo)
        VALUES ($1, $2, $3, $4, $5, 1)
      `, [
        idPlantilla,
        (it.seccion || 'GENERAL').trim().toUpperCase(),
        it.descripcion.trim(),
        it.orden !== undefined ? parseInt(it.orden, 10) : (i + 1),
        it.es_critico ? 1 : 0
      ]);
    }

    return NextResponse.json({
      success: true,
      id_plantilla: idPlantilla
    });
  } catch (error) {
    console.error('Error saving checklist plantilla:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
