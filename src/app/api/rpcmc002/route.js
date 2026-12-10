import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function initRpcmcTable() {
  await query(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'rpcmc002_instruments')
    BEGIN
      CREATE TABLE rpcmc002_instruments (
        id INT IDENTITY(1,1) PRIMARY KEY,
        plant NVARCHAR(50) NOT NULL,
        descripcion NVARCHAR(255) NOT NULL,
        codigo NVARCHAR(100) NULL,
        responsable NVARCHAR(150) NULL,
        nave_ubicacion NVARCHAR(150) NULL,
        fecha_emision DATE NULL,
        fecha_vencimiento DATE NULL,
        operario NVARCHAR(150) NULL,
        observaciones NVARCHAR(MAX) NULL,
        activo BIT NOT NULL DEFAULT 1,
        created_at DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME2 DEFAULT CURRENT_TIMESTAMP
      );
    END
  `);
}

// GET: Listar instrumentos de la planta (o todos)
export async function GET(request) {
  try {
    await initRpcmcTable();
    const { searchParams } = new URL(request.url);
    const plant = searchParams.get('plant');
    const estadoFiltro = searchParams.get('estado'); // 'activos' | 'bajas' | 'todos'

    let sql = `
      SELECT 
        id,
        plant,
        descripcion,
        codigo,
        responsable,
        nave_ubicacion,
        FORMAT(fecha_emision, 'yyyy-MM-dd') as fecha_emision,
        FORMAT(fecha_vencimiento, 'yyyy-MM-dd') as fecha_vencimiento,
        operario,
        observaciones,
        activo,
        FORMAT(created_at, 'dd/MM/yyyy HH:mm') as created_at_fmt
      FROM rpcmc002_instruments
      WHERE 1=1
    `;
    const params = [];
    let pIdx = 1;

    if (plant && plant !== 'Todas' && plant !== 'ALL') {
      sql += ` AND plant = $${pIdx++}`;
      params.push(plant);
    }

    if (estadoFiltro === 'bajas') {
      sql += ` AND activo = 0`;
    } else if (estadoFiltro === 'todos') {
      // mostrar activos y bajas
    } else {
      // por defecto solo activos
      sql += ` AND activo = 1`;
    }

    sql += ` ORDER BY activo DESC, fecha_vencimiento ASC, descripcion ASC`;

    const res = await query(sql, params);

    // Calcular estado dinámico con base en fecha actual
    // Hoy a medianoche local
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const today = new Date(todayStr + 'T00:00:00');

    const instruments = res.rows.map(inst => {
      let estadoCalc = 'SIN FECHA';
      let diasRestantes = null;

      if (inst.fecha_vencimiento) {
        const vencDate = new Date(inst.fecha_vencimiento + 'T00:00:00');
        const diffMs = vencDate.getTime() - today.getTime();
        diasRestantes = Math.round(diffMs / (1000 * 60 * 60 * 24));

        if (diasRestantes < 0) {
          estadoCalc = 'VENCIDO';
        } else if (diasRestantes <= 10) {
          estadoCalc = 'POR VENCER';
        } else {
          estadoCalc = 'NO VENCIDO';
        }
      }

      return {
        ...inst,
        estado_calculado: estadoCalc,
        dias_restantes: diasRestantes
      };
    });

    return NextResponse.json({ success: true, instruments });
  } catch (error) {
    console.error('Error fetching RPCMC002 instruments:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST: Crear nuevo instrumento
export async function POST(request) {
  try {
    await initRpcmcTable();
    const body = await request.json();
    const {
      plant,
      descripcion,
      codigo,
      responsable,
      nave_ubicacion,
      fecha_emision,
      fecha_vencimiento,
      operario,
      observaciones
    } = body;

    if (!plant || !descripcion) {
      return NextResponse.json({ error: 'La planta y la descripción del instrumento son obligatorias' }, { status: 400 });
    }

    const ins = await query(`
      INSERT INTO rpcmc002_instruments (
        plant, descripcion, codigo, responsable, nave_ubicacion,
        fecha_emision, fecha_vencimiento, operario, observaciones, activo
      )
      OUTPUT INSERTED.id
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)
    `, [
      plant,
      descripcion.trim(),
      codigo ? codigo.trim() : null,
      responsable ? responsable.trim() : null,
      nave_ubicacion ? nave_ubicacion.trim() : null,
      fecha_emision || null,
      fecha_vencimiento || null,
      operario ? operario.trim() : null,
      observaciones ? observaciones.trim() : null
    ]);

    return NextResponse.json({ success: true, id: ins.rows[0].id });
  } catch (error) {
    console.error('Error inserting RPCMC002 instrument:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PUT: Modificar instrumento existente, cambiar observaciones o dar de baja / reactivar
export async function PUT(request) {
  try {
    await initRpcmcTable();
    const body = await request.json();
    const {
      id,
      descripcion,
      codigo,
      responsable,
      nave_ubicacion,
      fecha_emision,
      fecha_vencimiento,
      operario,
      observaciones,
      activo
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID de instrumento requerido' }, { status: 400 });
    }

    // Verificar si es solo actualización de observaciones o cambio de estado activo (baja)
    let updateFields = [];
    let params = [id];
    let pIdx = 2;

    if (descripcion !== undefined) {
      updateFields.push(`descripcion = $${pIdx++}`);
      params.push(descripcion ? descripcion.trim() : '');
    }
    if (codigo !== undefined) {
      updateFields.push(`codigo = $${pIdx++}`);
      params.push(codigo ? codigo.trim() : null);
    }
    if (responsable !== undefined) {
      updateFields.push(`responsable = $${pIdx++}`);
      params.push(responsable ? responsable.trim() : null);
    }
    if (nave_ubicacion !== undefined) {
      updateFields.push(`nave_ubicacion = $${pIdx++}`);
      params.push(nave_ubicacion ? nave_ubicacion.trim() : null);
    }
    if (fecha_emision !== undefined) {
      updateFields.push(`fecha_emision = $${pIdx++}`);
      params.push(fecha_emision || null);
    }
    if (fecha_vencimiento !== undefined) {
      updateFields.push(`fecha_vencimiento = $${pIdx++}`);
      params.push(fecha_vencimiento || null);
    }
    if (operario !== undefined) {
      updateFields.push(`operario = $${pIdx++}`);
      params.push(operario ? operario.trim() : null);
    }
    if (observaciones !== undefined) {
      updateFields.push(`observaciones = $${pIdx++}`);
      params.push(observaciones ? observaciones.trim() : null);
    }
    if (activo !== undefined) {
      updateFields.push(`activo = $${pIdx++}`);
      params.push(activo ? 1 : 0);
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);

    if (updateFields.length === 1) {
      return NextResponse.json({ success: true, message: 'Sin cambios' });
    }

    const sql = `
      UPDATE rpcmc002_instruments
      SET ${updateFields.join(', ')}
      WHERE id = $1
    `;

    await query(sql, params);

    return NextResponse.json({ success: true, message: 'Instrumento actualizado con éxito' });
  } catch (error) {
    console.error('Error updating RPCMC002 instrument:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE: Borrado definitivo si se requiere
export async function DELETE(request) {
  try {
    await initRpcmcTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID requerido' }, { status: 400 });
    }

    await query(`DELETE FROM rpcmc002_instruments WHERE id = $1`, [id]);
    return NextResponse.json({ success: true, message: 'Instrumento eliminado definitivamente' });
  } catch (error) {
    console.error('Error deleting RPCMC002 instrument:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

