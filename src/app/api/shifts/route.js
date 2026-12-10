import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function initTable() {
  await query(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'shift_configs')
    BEGIN
      CREATE TABLE shift_configs (
        id INT IDENTITY(1,1) PRIMARY KEY,
        plant NVARCHAR(50) NOT NULL,
        shift_name NVARCHAR(50) NOT NULL,
        start_time NVARCHAR(5) NOT NULL,
        end_time NVARCHAR(5) NOT NULL,
        updated_at DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT UQ_shift_configs_plant_shift UNIQUE(plant, shift_name)
      );
    END
  `);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const plant = searchParams.get('plant');

  if (!plant) {
    return NextResponse.json({ error: 'Planta requerida' }, { status: 400 });
  }

  try {
    await initTable();
    const result = await query(
      'SELECT shift_name, start_time, end_time FROM shift_configs WHERE plant = $1',
      [plant]
    );
    return NextResponse.json({ shifts: result.rows });
  } catch (error) {
    console.error('Error fetching shift configs:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await initTable();
    const { plant, shifts } = await request.json();

    if (!plant || !shifts || !Array.isArray(shifts)) {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    }

    // Upsert shifts en SQL Server
    for (const shift of shifts) {
      await query(`
        IF EXISTS (SELECT 1 FROM shift_configs WHERE plant = $1 AND shift_name = $2)
          UPDATE shift_configs SET start_time = $3, end_time = $4, updated_at = CURRENT_TIMESTAMP WHERE plant = $1 AND shift_name = $2
        ELSE
          INSERT INTO shift_configs (plant, shift_name, start_time, end_time, updated_at) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP);
      `, [plant, shift.shift_name, shift.start_time, shift.end_time]);
    }

    return NextResponse.json({ message: 'Configuración guardada correctamente' });
  } catch (error) {
    console.error('Error saving shift configs:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
