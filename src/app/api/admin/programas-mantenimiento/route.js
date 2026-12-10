import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initMantenimientoTables } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/programas-mantenimiento
 * Parámetros opcionales: ?planta=CBA&codigo=A01
 * Retorna las máquinas agrupadas con sus programas de mantenimiento asignados
 */
export async function GET(request) {
  try {
    await initMantenimientoTables();
    const { searchParams } = new URL(request.url);
    const plant = searchParams.get('planta');
    const codigo = searchParams.get('codigo');

    // 1. Obtener máquinas registradas
    let sqlMachines = `SELECT id, name, plant, sector, is_active FROM machines WHERE is_active = 1`;
    const paramsMachines = [];
    if (plant && plant !== 'Todas') {
      sqlMachines += ` AND plant = $1`;
      paramsMachines.push(plant);
    }
    sqlMachines += ` ORDER BY plant ASC, name ASC`;
    const machinesResult = await query(sqlMachines, paramsMachines);

    // 2. Obtener programas de mantenimiento activos
    let sqlProg = `
      SELECT id_programa, codigo_maquina, nombre_equipo, tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea, activo
      FROM mto_programas_catalogo
      WHERE activo = 1
    `;
    const paramsProg = [];
    if (codigo) {
      sqlProg += ` AND codigo_maquina = $1`;
      paramsProg.push(codigo);
    }
    sqlProg += ` ORDER BY tipo_mantenimiento DESC, frecuencia ASC`;
    const progResult = await query(sqlProg, paramsProg);

    return NextResponse.json({
      success: true,
      machines: machinesResult.rows,
      programas: progResult.rows
    });
  } catch (error) {
    console.error('Error al obtener programas de mantenimiento:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/programas-mantenimiento
 * Crea un nuevo programa de mantenimiento (autónomo o preventivo) para un código de máquina
 */
export async function POST(request) {
  try {
    await initMantenimientoTables();
    const body = await request.json();
    const { codigo_maquina, nombre_equipo, tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea } = body;

    if (!codigo_maquina || !tipo_mantenimiento || !frecuencia || !nro_registro) {
      return NextResponse.json({ error: 'Código de máquina, tipo, frecuencia y nro de registro son obligatorios' }, { status: 400 });
    }

    const cleanCodigo = codigo_maquina.trim().toUpperCase();
    const cleanTipo = tipo_mantenimiento.trim().toUpperCase();
    const cleanFrec = frecuencia.trim().toUpperCase();
    const cleanReg = nro_registro.trim().toUpperCase();

    // Verificar si ya existe exactamente el mismo tipo y frecuencia para esta máquina
    const existing = await query(`
      SELECT id_programa FROM mto_programas_catalogo
      WHERE UPPER(codigo_maquina) = $1 AND UPPER(tipo_mantenimiento) = $2 AND UPPER(frecuencia) = $3 AND activo = 1
    `, [cleanCodigo, cleanTipo, cleanFrec]);

    if (existing.rows.length > 0) {
      return NextResponse.json({ error: `Ya existe un mantenimiento ${cleanTipo} con frecuencia ${cleanFrec} para ${cleanCodigo}` }, { status: 400 });
    }

    const insertResult = await query(`
      INSERT INTO mto_programas_catalogo
        (codigo_maquina, nombre_equipo, tipo_mantenimiento, frecuencia, nro_registro, nombre_tarea, activo)
      VALUES ($1, $2, $3, $4, $5, $6, 1)
    `, [
      cleanCodigo,
      nombre_equipo || cleanCodigo,
      cleanTipo,
      cleanFrec,
      cleanReg,
      nombre_tarea || null
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al crear programa de mantenimiento:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
