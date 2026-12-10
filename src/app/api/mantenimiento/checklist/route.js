import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables } from '@/lib/mantenimiento_db';
import { getMachineCode } from '@/lib/mantenimientoCatalogo';

export const dynamic = 'force-dynamic';

/**
 * GET /api/mantenimiento/checklist?machine_id=...&nature=...
 * Obtiene la plantilla de checklist activa para una máquina y tipo de preventivo seleccionado
 * Incluye además el último horómetro y mediciones previas registradas para esa máquina como referencia.
 */
export async function GET(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const machineId = searchParams.get('machine_id');
    const nature = searchParams.get('nature') || '';

    if (!machineId || !nature) {
      return NextResponse.json({ error: 'Faltan parámetros requeridos (machine_id, nature)' }, { status: 400 });
    }

    // 1. Obtener datos de la máquina
    const machRes = await query(`
      SELECT id, name, plant, sector
      FROM machines
      WHERE id = $1
    `, [machineId]);

    if (machRes.rows.length === 0) {
      return NextResponse.json({ error: 'Máquina no encontrada' }, { status: 404 });
    }

    const machine = machRes.rows[0];
    const machName = machine.name || '';
    const machCode = getMachineCode(machName) || machName.split(' ')[0] || '';

    // Extraer frecuencia o registro de nature (ej: "Preventivo Mensual (RPMTO216)" o "Preventivo Semestral (RPMTO153)")
    const cleanNature = nature.trim().toUpperCase();

    // 2. Buscar programa en mto_programas_catalogo
    const progsRes = await query(`
      SELECT id_programa, codigo_maquina, nombre_equipo, tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea
      FROM mto_programas_catalogo
      WHERE activo = 1 AND tipo_mantenimiento = 'PREVENTIVO'
    `);

    const normCod = machCode.trim().toUpperCase();
    const normNom = machName.trim().toUpperCase();

    // Filtrar programa que coincida con la máquina y con la naturaleza/frecuencia
    const matchingProg = progsRes.rows.find(p => {
      const pCod = (p.codigo_maquina || '').trim().toUpperCase();
      const pNom = (p.nombre_equipo || '').trim().toUpperCase();
      const isMach = (pCod === normCod) || (normNom === pCod || normNom.startsWith(pCod + ' ') || normNom.startsWith(pCod + '-')) ||
                     (normNom && pNom && (normNom === pNom || normNom.startsWith(pNom + ' ') || pNom.startsWith(normNom + ' ')));

      if (!isMach) return false;

      const pFrec = (p.frecuencia || '').trim().toUpperCase();
      const pReg = (p.nro_registro || '').trim().toUpperCase();

      // Chequear si nature contiene la frecuencia o el nro de registro
      if (cleanNature.includes(pFrec)) return true;
      if (pReg && cleanNature.includes(pReg)) return true;
      return false;
    });

    if (!matchingProg) {
      return NextResponse.json({
        hasChecklist: false,
        message: 'No hay checklist configurado para este preventivo'
      });
    }

    // 3. Obtener la plantilla activa y sus ítems
    const plantRes = await query(`
      SELECT id_plantilla, id_programa, titulo, requiere_horometro, tipo_control_especial, instrucciones
      FROM mto_checklist_plantillas
      WHERE id_programa = $1 AND activo = 1
    `, [matchingProg.id_programa]);

    if (plantRes.rows.length === 0) {
      return NextResponse.json({
        hasChecklist: false,
        programa: matchingProg,
        message: 'Programa sin plantilla de checklist definida'
      });
    }

    const plantilla = plantRes.rows[0];

    const itemsRes = await query(`
      SELECT id_item, id_plantilla, seccion, descripcion, orden, es_critico
      FROM mto_checklist_items
      WHERE id_plantilla = $1 AND activo = 1
      ORDER BY orden ASC, id_item ASC
    `, [plantilla.id_plantilla]);

    // 4. Buscar última lectura de horómetro y parámetros de referencia para esta máquina
    const ultLecturaRes = await query(`
      SELECT TOP 1 
        r.horometro_valor,
        r.temperatura_ambiente,
        r.hs_unidad_hse,
        r.hs_filtro_hfi,
        r.presion_succion,
        r.temp_succion,
        r.presion_descarga,
        r.temp_descarga,
        FORMAT(r.fecha_ejecucion, 'yyyy-MM-dd') as fecha_ultima_lectura
      FROM mto_checklist_respuestas r
      JOIN mto_checklist_plantillas p ON r.id_plantilla = p.id_plantilla
      JOIN mto_programas_catalogo prog ON p.id_programa = prog.id_programa
      WHERE (
        UPPER(prog.codigo_maquina) = $1
        OR UPPER(prog.nombre_equipo) = $2
      )
      ORDER BY r.fecha_ejecucion DESC, r.id_respuesta DESC
    `, [machCode.toUpperCase(), machName.toUpperCase()]);

    const ultimaLectura = ultLecturaRes.rows[0] || null;

    return NextResponse.json({
      hasChecklist: true,
      programa: matchingProg,
      plantilla,
      items: itemsRes.rows,
      ultimaLectura
    });
  } catch (error) {
    console.error('Error fetching operario checklist:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
