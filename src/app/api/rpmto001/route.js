import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { syncRpmtoToTareasProgramadas } from '@/lib/mantenimiento_db';

export const dynamic = 'force-dynamic';

async function initTable() {
  await query(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'rpmto001_tasks')
    BEGIN
      CREATE TABLE rpmto001_tasks (
        id INT IDENTITY(1,1) PRIMARY KEY,
        plant NVARCHAR(50) NOT NULL,
        status NVARCHAR(100) NOT NULL DEFAULT 'Azul: Posibilidad de realización',
        machine_code NVARCHAR(100),
        pending_work NVARCHAR(MAX) NOT NULL,
        criticality INT DEFAULT 50,
        requested_by NVARCHAR(100),
        request_date DATE,
        execution_date DATE,
        supplies_needed NVARCHAR(MAX),
        supplies_status NVARCHAR(100) DEFAULT 'Recursos disponibles',
        observation NVARCHAR(MAX),
        estimated_man_hours DECIMAL(6,2) NULL,
        created_at DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END
    ELSE
    BEGIN
      IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('rpmto001_tasks') AND name = 'estimated_man_hours')
      BEGIN
        ALTER TABLE rpmto001_tasks ADD estimated_man_hours DECIMAL(6,2) NULL;
      END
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
      `SELECT *,
              FORMAT(request_date, 'yyyy-MM-dd') as request_date_fmt,
              FORMAT(execution_date, 'yyyy-MM-dd') as execution_date_fmt,
              FORMAT(created_at, 'dd/MM/yyyy HH:mm') as created_at_fmt
       FROM rpmto001_tasks 
       WHERE ($1 = 'ALL' OR plant = $1)
       ORDER BY 
         CASE 
           WHEN status LIKE '%Azul%' OR status LIKE '%Amarillo%' THEN 1
           ELSE 2
         END,
         criticality DESC,
         id DESC`,
      [plant]
    );

    return NextResponse.json({ tasks: result.rows });
  } catch (error) {
    console.error('Error fetching RPMTO001 tasks:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await initTable();
    const data = await request.json();
    const {
      plant,
      status = 'Azul: Posibilidad de realización',
      machine_code,
      pending_work,
      criticality = 50,
      requested_by,
      request_date,
      execution_date,
      supplies_needed,
      supplies_status = 'Recursos disponibles',
      observation,
      estimated_man_hours
    } = data;

    if (!plant || !pending_work) {
      return NextResponse.json({ error: 'Planta y Trabajo Pendiente son requeridos' }, { status: 400 });
    }

    const insertQ = `
      INSERT INTO rpmto001_tasks (
        plant, status, machine_code, pending_work, criticality,
        requested_by, request_date, execution_date,
        supplies_needed, supplies_status, observation, estimated_man_hours, updated_at
      )
      OUTPUT INSERTED.*
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP);
    `;

    const res = await query(insertQ, [
      plant,
      status,
      machine_code || null,
      pending_work,
      parseInt(criticality, 10) || 50,
      requested_by || null,
      request_date || null,
      execution_date || null,
      supplies_needed || null,
      supplies_status || 'Recursos disponibles',
      observation || null,
      estimated_man_hours !== undefined && estimated_man_hours !== '' && estimated_man_hours !== null ? parseFloat(estimated_man_hours) : null
    ]);

    const createdTask = res.rows[0];
    try {
      await syncRpmtoToTareasProgramadas(createdTask);
    } catch (sErr) {
      console.error('Error syncing RPMTO task to Tareas Programadas on POST:', sErr);
    }

    return NextResponse.json({ success: true, task: createdTask });
  } catch (error) {
    console.error('Error creating RPMTO001 task:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    await initTable();
    const data = await request.json();
    const {
      id,
      status,
      machine_code,
      pending_work,
      criticality,
      requested_by,
      request_date,
      execution_date,
      supplies_needed,
      supplies_status,
      observation,
      estimated_man_hours
    } = data;

    if (!id) {
      return NextResponse.json({ error: 'ID de tarea requerido' }, { status: 400 });
    }

    // Construir actualización dinámica solo de los campos provistos para evitar sobreescribir con NULL
    const setClauses = [];
    const values = [id];
    let paramIndex = 2;

    // Si viene status pero no supplies_status, sincronizar supplies_status si corresponde
    let finalStatus = status;
    let finalSuppliesStatus = supplies_status;

    if (finalStatus !== undefined && finalSuppliesStatus === undefined) {
      const s = finalStatus.toLowerCase();
      if (s.includes('azul') || s.includes('posibilidad')) {
        finalSuppliesStatus = 'Recursos disponibles';
      } else if (s.includes('amarillo') || s.includes('pendiente')) {
        finalSuppliesStatus = 'Necesario compra/fabricación';
      }
    } else if (finalSuppliesStatus !== undefined && finalStatus === undefined) {
      if (finalSuppliesStatus === 'Recursos disponibles') {
        finalStatus = 'Azul: En posibilidad de realización';
      } else if (finalSuppliesStatus === 'Necesario compra/fabricación' || finalSuppliesStatus === 'En espera de repuestos') {
        finalStatus = 'Amarillo: Tarea pendiente insumos';
        finalSuppliesStatus = 'Necesario compra/fabricación';
      }
    }

    if (finalStatus !== undefined) {
      setClauses.push(`status = $${paramIndex++}`);
      values.push(finalStatus);

      // Si la tarea se pasa a realizada ("Verde") y no se pasó execution_date, registrar la fecha de hoy automáticamente
      const isDone = finalStatus.toLowerCase().includes('verde') || finalStatus.toLowerCase().includes('realizada');
      if (isDone && execution_date === undefined) {
        setClauses.push(`execution_date = COALESCE(execution_date, CAST(GETDATE() AS DATE))`);
      }
    }
    if (machine_code !== undefined) {
      setClauses.push(`machine_code = $${paramIndex++}`);
      values.push(machine_code ? machine_code.trim() : null);
    }
    if (pending_work !== undefined) {
      setClauses.push(`pending_work = $${paramIndex++}`);
      values.push(pending_work ? pending_work.trim() : '');
    }
    if (criticality !== undefined) {
      setClauses.push(`criticality = $${paramIndex++}`);
      values.push(parseInt(criticality, 10) || 50);
    }
    if (requested_by !== undefined) {
      setClauses.push(`requested_by = $${paramIndex++}`);
      values.push(requested_by ? requested_by.trim() : null);
    }
    if (request_date !== undefined) {
      setClauses.push(`request_date = $${paramIndex++}`);
      values.push(request_date || null);
    }
    if (execution_date !== undefined) {
      setClauses.push(`execution_date = $${paramIndex++}`);
      values.push(execution_date || null);
    }
    if (supplies_needed !== undefined) {
      setClauses.push(`supplies_needed = $${paramIndex++}`);
      values.push(supplies_needed || null);
    }
    if (finalSuppliesStatus !== undefined) {
      setClauses.push(`supplies_status = $${paramIndex++}`);
      values.push(finalSuppliesStatus || 'Recursos disponibles');
    }
    if (observation !== undefined) {
      setClauses.push(`observation = $${paramIndex++}`);
      values.push(observation || null);
    }
    if (estimated_man_hours !== undefined) {
      const parsedHours = estimated_man_hours !== '' && estimated_man_hours !== null
        ? parseFloat(estimated_man_hours)
        : null;
      setClauses.push(`estimated_man_hours = $${paramIndex++}`);
      values.push(parsedHours);
    }

    setClauses.push(`updated_at = CURRENT_TIMESTAMP`);

    if (setClauses.length === 1) { // Solo updated_at
      return NextResponse.json({ error: 'No se enviaron campos para actualizar' }, { status: 400 });
    }

    const updateQ = `
      UPDATE rpmto001_tasks
      SET ${setClauses.join(', ')}
      OUTPUT INSERTED.*
      WHERE id = $1;
    `;

    const res = await query(updateQ, values);

    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 });
    }

    const updatedTask = res.rows[0];
    try {
      await syncRpmtoToTareasProgramadas(updatedTask);
    } catch (sErr) {
      console.error('Error syncing RPMTO task to Tareas Programadas on PUT:', sErr);
    }

    return NextResponse.json({ success: true, task: updatedTask });
  } catch (error) {
    console.error('Error updating RPMTO001 task:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    await initTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID requerido' }, { status: 400 });
    }

    await query('DELETE FROM mto_tareas_programadas WHERE id_rpmto001 = $1', [id]);
    await query('DELETE FROM rpmto001_tasks WHERE id = $1', [id]);
    return NextResponse.json({ success: true, message: 'Tarea eliminada correctamente' });
  } catch (error) {
    console.error('Error deleting RPMTO001 task:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
