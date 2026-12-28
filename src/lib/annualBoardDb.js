import { query } from '@/lib/db';

export async function initBoardTables() {
  await query(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'annual_board_manual_metrics')
    BEGIN
      CREATE TABLE annual_board_manual_metrics (
        id INT IDENTITY(1,1) PRIMARY KEY,
        plant NVARCHAR(50) NOT NULL,
        board_scope NVARCHAR(50) NOT NULL DEFAULT 'PLANTA', -- 'PLANTA' o 'COMERCIO'
        metric_code NVARCHAR(100) NOT NULL, -- ej: 'GASTOS_INSUMOS_SERVICIOS', 'AVAIL_H08', etc.
        year INT NOT NULL,
        month INT NOT NULL,
        numeric_value DECIMAL(18,2) NULL,
        updated_at DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT UQ_annual_board_manual UNIQUE(plant, board_scope, metric_code, year, month)
      );
    END;

    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'annual_board_thresholds')
    BEGIN
      CREATE TABLE annual_board_thresholds (
        id INT IDENTITY(1,1) PRIMARY KEY,
        plant NVARCHAR(50) NOT NULL,
        board_scope NVARCHAR(50) NOT NULL DEFAULT 'PLANTA',
        metric_code NVARCHAR(100) NOT NULL,
        operator_type NVARCHAR(50) NULL,
        green_limit NVARCHAR(100) NULL, -- texto para guardar ej: '>=94' o '<=10' o '94'
        yellow_limit NVARCHAR(100) NULL, -- texto para guardar ej: '90-94' o '10-15'
        red_limit NVARCHAR(100) NULL, -- texto para guardar ej: '<90' o '>15'
        updated_at DATETIME2 DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT UQ_annual_board_thresholds UNIQUE(plant, board_scope, metric_code)
      );
    END;

    -- Agregar columna red_limit si no existe
    IF NOT EXISTS (
      SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = 'annual_board_thresholds' AND COLUMN_NAME = 'red_limit'
    )
    BEGIN
      ALTER TABLE annual_board_thresholds ADD red_limit NVARCHAR(100) NULL;
    END;

    -- Asegurar que green_limit, yellow_limit y red_limit sean NVARCHAR(100)
    IF EXISTS (
      SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = 'annual_board_thresholds'
        AND COLUMN_NAME IN ('green_limit', 'yellow_limit', 'red_limit')
        AND DATA_TYPE <> 'nvarchar'
    )
    BEGIN
      ALTER TABLE annual_board_thresholds ALTER COLUMN green_limit NVARCHAR(100) NULL;
      ALTER TABLE annual_board_thresholds ALTER COLUMN yellow_limit NVARCHAR(100) NULL;
      ALTER TABLE annual_board_thresholds ALTER COLUMN red_limit NVARCHAR(100) NULL;
    END;
  `);
}
