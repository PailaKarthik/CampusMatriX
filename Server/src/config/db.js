const { Pool } = require('pg');
const { config } = require('./env');

const DATABASE_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'EHOSTUNREACH',
  '08000', '08001', '08003', '08004', '08006', '08007',
  '53300', '57P01', '57P02', '57P03',
]);

let pool;

function connectionOptions({ direct = false } = {}) {
  const name = direct && config.DATABASE_URL_DIRECT ? 'DATABASE_URL_DIRECT' : 'DATABASE_URL';
  let url;
  try {
    url = new URL(config[name]);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length <= 1) {
      throw new Error('Invalid PostgreSQL connection URL');
    }
  } catch {
    const error = new Error(`Set ${name} to a valid PostgreSQL connection URL in Server/.env or the server environment`);
    error.status = 503;
    throw error;
  }

  if (url.hostname.endsWith('.neon.tech') && url.searchParams.get('sslmode') === 'require') {
    url.searchParams.set('sslmode', 'verify-full');
  }

  return {
    connectionString: url.toString(),
    ssl: true,
    enableChannelBinding: url.searchParams.get('channel_binding') !== 'disable',
    connectionTimeoutMillis: 10000,
    keepAlive: true,
  };
}

function getPool() {
  if (!pool) {
    pool = new Pool({ ...connectionOptions(), max: config.DB_CONNECTION_LIMIT });
    pool.on('error', (error) => console.error('Idle database connection error:', error.message));
  }
  return pool;
}

async function closePool() {
  if (pool) await pool.end();
}

function mapDatabaseError(error) {
  if (DATABASE_UNAVAILABLE_CODES.has(error.code) ||
      error.message === 'Connection terminated unexpectedly' || error.message === 'timeout exceeded when trying to connect' ||
      error.message === 'Connection terminated due to connection timeout') {
    const mappedError = new Error('Database service is currently unavailable', { cause: error });
    mappedError.status = 503;
    mappedError.code = error.code;
    return mappedError;
  }
  return error;
}

async function query(sql, values) {
  try {
    return await getPool().query(sql, values);
  } catch (error) {
    throw mapDatabaseError(error);
  }
}

async function transaction(callback, { readOnly = false } = {}) {
  let client;
  let releaseError;
  try {
    client = await getPool().connect();
    await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch((rollbackError) => { releaseError = rollbackError; });
    throw mapDatabaseError(error);
  } finally {
    if (client) client.release(releaseError);
  }
}

async function checkConnection() {
  await query('SELECT 1');
  return true;
}

module.exports = { query, transaction, checkConnection, closePool, connectionOptions };
