import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { initBoardTables } from '@/lib/annualBoardDb';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await initBoardTables();
    const { searchParams } = new URL(request.url);
    const plant = searchParams.get('plant');
    const boardScope = searchParams.get('scope') || 'PLANTA';
    const year = parseInt(searchParams.get('year') || new Date().getFullYear().toString(), 10);

    if (!plant) {
      return NextResponse.json({ error: 'Falta parámetro plant' }, { status: 400 });
    }

    const manualRes = await query(`
      SELECT metric_code, year, month, numeric_value
      FROM annual_board_manual_metrics
      WHERE plant = $1 AND board_scope = $2 AND year = $3
    `, [plant, boardScope, year]);

    const threshRes = await query(`
      SELECT metric_code, operator_type, green_limit, yellow_limit, red_limit
      FROM annual_board_thresholds
      WHERE plant = $1 AND board_scope = $2
    `, [plant, boardScope]);

    return NextResponse.json({
      manualMetrics: manualRes.rows,
      thresholds: threshRes.rows
    });
  } catch (err) {
    console.error('Error fetching annual board manual settings:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await initBoardTables();
    const body = await request.json();
    const { action, plant, scope = 'PLANTA' } = body;

    if (!plant) {
      return NextResponse.json({ error: 'Falta parámetro plant' }, { status: 400 });
    }

    if (action === 'save_manual_metric') {
      const { metric_code, year, month, numeric_value } = body;
      if (!metric_code || !year || !month) {
        return NextResponse.json({ error: 'Faltan parámetros requeridos para la métrica' }, { status: 400 });
      }

      await query(`
        IF EXISTS (
          SELECT 1 FROM annual_board_manual_metrics
          WHERE plant = $1 AND board_scope = $2 AND metric_code = $3 AND year = $4 AND month = $5
        )
        BEGIN
          UPDATE annual_board_manual_metrics
          SET numeric_value = $6, updated_at = CURRENT_TIMESTAMP
          WHERE plant = $1 AND board_scope = $2 AND metric_code = $3 AND year = $4 AND month = $5
        END
        ELSE
        BEGIN
          INSERT INTO annual_board_manual_metrics (plant, board_scope, metric_code, year, month, numeric_value, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
        END
      `, [plant, scope, metric_code, year, month, numeric_value !== '' && numeric_value !== null && numeric_value !== undefined ? parseFloat(numeric_value) : null]);

      return NextResponse.json({ success: true, message: 'Valor guardado correctamente' });
    }

    if (action === 'save_threshold') {
      const { metric_code, green_limit, yellow_limit, red_limit } = body;
      if (!metric_code) {
        return NextResponse.json({ error: 'Falta metric_code' }, { status: 400 });
      }

      const parseLimit = (val) => {
        if (val === undefined || val === null) return null;
        const s = String(val).trim().replace(',', '.');
        if (s === '') return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
      };
      const gVal = parseLimit(green_limit);
      const yVal = parseLimit(yellow_limit);
      const rVal = parseLimit(red_limit);

      await query(`
        IF EXISTS (
          SELECT 1 FROM annual_board_thresholds
          WHERE plant = $1 AND board_scope = $2 AND metric_code = $3
        )
        BEGIN
          UPDATE annual_board_thresholds
          SET green_limit = $4, yellow_limit = $5, red_limit = $6, updated_at = CURRENT_TIMESTAMP
          WHERE plant = $1 AND board_scope = $2 AND metric_code = $3
        END
        ELSE
        BEGIN
          INSERT INTO annual_board_thresholds (plant, board_scope, metric_code, green_limit, yellow_limit, red_limit, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
        END
      `, [plant, scope, metric_code, gVal, yVal, rVal]);

      return NextResponse.json({ success: true, message: 'Umbral guardado correctamente' });
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
  } catch (err) {
    console.error('Error saving annual board settings:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
