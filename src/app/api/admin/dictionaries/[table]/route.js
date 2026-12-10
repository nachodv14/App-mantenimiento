import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Tablas donde aplica la visibilidad por usuario (no para 'plants')
const ALLOWED_TABLES = ['plants', 'record_types', 'building_categories', 'nature_types', 'absence_reasons'];
const VISIBILITY_TABLES = ['record_types', 'building_categories', 'nature_types', 'absence_reasons'];

async function ensureVisibilityColumn(table) {
  if (!VISIBILITY_TABLES.includes(table)) return;
  try {
    await query(`IF COL_LENGTH('${table}', 'visible_to_users') IS NULL ALTER TABLE ${table} ADD visible_to_users NVARCHAR(MAX) NULL;`);
  } catch (e) {
    console.error(`Error ensuring visible_to_users on ${table}:`, e);
  }
}

export async function GET(request, { params }) {
  const { table } = await params;
  if (!ALLOWED_TABLES.includes(table)) return NextResponse.json({ error: 'Tabla inválida' }, { status: 400 });

  try {
    await ensureVisibilityColumn(table);

    const hasVisibility = VISIBILITY_TABLES.includes(table);
    const result = hasVisibility
      ? await query(`SELECT id, name, visible_to_users FROM ${table} ORDER BY name ASC`)
      : await query(`SELECT * FROM ${table} ORDER BY name ASC`);

    // También devolver lista de usuarios operarios y supervisores para el selector
    let users = [];
    if (hasVisibility) {
      const usersRes = await query(
        `SELECT id, full_name, username, plant, role FROM users WHERE username != 'admin' ORDER BY plant, full_name ASC`
      );
      users = usersRes.rows;
    }

    return NextResponse.json({ data: result.rows, users });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const { table } = await params;
  if (!ALLOWED_TABLES.includes(table)) return NextResponse.json({ error: 'Tabla inválida' }, { status: 400 });

  try {
    await ensureVisibilityColumn(table);
    const body = await request.json();
    if (!body.name) return NextResponse.json({ error: 'El nombre es obligatorio' }, { status: 400 });

    const hasVisibility = VISIBILITY_TABLES.includes(table);
    if (hasVisibility) {
      const visibleTo = Array.isArray(body.visible_to_users) && body.visible_to_users.length > 0
        ? JSON.stringify(body.visible_to_users)
        : null;
      await query(`INSERT INTO ${table} (name, visible_to_users) VALUES ($1, $2)`, [body.name, visibleTo]);
    } else {
      await query(`INSERT INTO ${table} (name) VALUES ($1)`, [body.name]);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
