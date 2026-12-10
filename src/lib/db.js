import sql from 'mssql';

// Configuración con SQL Server Authentication (usuario y contraseña)
// Se conecta directamente vía TCP al puerto 1433 (o DB_PORT)
const sqlConfig = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT || '1433', 10),
  database: process.env.DB_NAME || 'AppMantenimiento',
  user: process.env.DB_USER || 'appnode',
  password: process.env.DB_PASSWORD || 'AppNode2026!',
  connectionTimeout: 30000,
  requestTimeout: 30000,
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true,
  },
};

let poolPromise = null;

// En desarrollo, se reutiliza la conexión global para evitar problemas con hot-reload de Next.js
async function getPool() {
  if (global._mssqlPool && global._mssqlPool.connected) {
    return global._mssqlPool;
  }
  if (!poolPromise) {
    poolPromise = (async () => {
      try {
        if (global._mssqlPool) {
          try { await global._mssqlPool.close(); } catch (_) {}
        }
        const pool = await new sql.ConnectionPool(sqlConfig).connect();
        global._mssqlPool = pool;
        console.log('Connected to SQL Server (SQL Auth)');
        return pool;
      } catch (err) {
        console.error('Database Connection Failed: ', err.message);
        global._mssqlPool = null;
        throw err;
      } finally {
        poolPromise = null;
      }
    })();
  }
  return poolPromise;
}

const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export async function query(text, params = []) {
  try {
    const activePool = await getPool();
    const request = activePool.request();

    // Convertir parámetros estilo PostgreSQL ($1, $2) a estilo SQL Server (@p1, @p2)
    // Tipando explícitamente cada campo para SQL Server (Unicode NVarChar, Bit, etc.)
    let mssqlText = text;

    if (params && params.length > 0) {
      params.forEach((param, index) => {
        const paramName = `p${index + 1}`;

        let val = param;
        if (val === undefined) val = null;
        else if (typeof val === 'boolean') val = val ? 1 : 0;
        else if (Array.isArray(val)) val = val.join(',');
        else if (typeof val === 'object' && !(val instanceof Date) && val !== null) {
          val = JSON.stringify(val);
        }

        request.input(paramName, val);

        // Expresión regular para reemplazar el $X asegurando que no se reemplace $10 cuando buscamos $1
        const regex = new RegExp(`\\$${index + 1}(?!\\d)`, 'g');
        mssqlText = mssqlText.replace(regex, `@${paramName}`);
      });
    }

    // Normalizaciones automáticas para compatibilidad T-SQL
    mssqlText = mssqlText
      .replace(/\b=\s*true\b/gi, '= 1')
      .replace(/\b=\s*false\b/gi, '= 0')
      .replace(/\bILIKE\b/gi, 'LIKE')
      .replace(/\bNOW\(\)/gi, 'GETUTCDATE()');

    const result = await request.query(mssqlText);

    // Retornar en el mismo formato que esperaba pg (result.rows y result.rowCount)
    return {
      rows: result.recordset || [],
      rowCount: result.rowsAffected ? result.rowsAffected[0] : 0
    };
  } catch (error) {
    console.error('Error executing query:', error);
    throw error;
  }
}