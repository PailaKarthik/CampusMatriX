const mysql = require('mysql2/promise');
const { config } = require('./env');

// Create connection pool
const pool = mysql.createPool({
  host: config.DB_HOST,
  user: config.DB_USER,
  password: config.DB_PASSWORD,
  database: config.DB_NAME,
  port: config.DB_PORT,
  waitForConnections: true,
  connectionLimit: config.DB_CONNECTION_LIMIT,
  queueLimit: 0,
  enableKeepAlive: true,
});

const DATABASE_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'PROTOCOL_CONNECTION_LOST',
  'ETIMEDOUT',
  'EHOSTUNREACH',
]);

function mapDatabaseError(error) {
  if (error && DATABASE_UNAVAILABLE_CODES.has(error.code)) {
    const mappedError = new Error('Database service is currently unavailable');
    mappedError.status = 503;
    mappedError.code = error.code;
    mappedError.originalMessage = error.message;
    return mappedError;
  }

  return error;
}

/**
 * Execute database query using connection pool
 * @param {string} sql - SQL query string with ? placeholders
 * @param {Array} values - Parameter values for prepared statement
 * @returns {Promise<Array>} Query results [rows, fields]
 */
async function query(sql, values = []) {
  let connection;
  try {
    connection = await pool.getConnection();
    const [rows, fields] = await connection.execute(sql, values);
    return [rows, fields];
  } catch (error) {
    console.error('Database query error:', error.message || error.code || 'Unknown database error');
    throw mapDatabaseError(error);
  } finally {
    if (connection) {
      await connection.release();
    }
  }
}

/**
 * Execute multiple queries in a transaction
 * @param {Function} callback - Function that receives connection and executes queries
 * @returns {Promise} Transaction result
 */
async function transaction(callback) {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('Transaction error:', error.message || error.code || 'Unknown transaction error');
    throw mapDatabaseError(error);
  } finally {
    if (connection) {
      await connection.release();
    }
  }
}

/**
 * Check database connectivity
 * @returns {Promise<boolean>} true when database responds
 */
async function checkConnection() {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.ping();
    return true;
  } catch (error) {
    throw mapDatabaseError(error);
  } finally {
    if (connection) {
      await connection.release();
    }
  }
}

module.exports = {
  pool,
  query,
  transaction,
  checkConnection,
};
