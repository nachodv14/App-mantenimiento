import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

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

export async function PUT(request, { params }) {
  const { table, id } = await params;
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
      await query(`UPDATE ${table} SET name = $1, visible_to_users = $2 WHERE id = $3`, [body.name, visibleTo, id]);
    } else {
      await query(`UPDATE ${table} SET name = $1 WHERE id = $2`, [body.name, id]);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { table, id } = await params;
  if (!ALLOWED_TABLES.includes(table)) return NextResponse.json({ error: 'Tabla inválida' }, { status: 400 });

  try {
    await query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
