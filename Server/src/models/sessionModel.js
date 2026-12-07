const { randomUUID } = require('node:crypto');
const { query } = require('../config/db');
const { decodeToken, generateToken } = require('../utils/generateToken');
const { ConflictError } = require('../middleware/errorHandler');

async function create(account) {
  const sessionId = randomUUID();
  const token = generateToken({ userId: account.id, sessionId });
  const expiresAt = new Date(decodeToken(token).exp * 1000);
  const { rowCount } = await query(`
    INSERT INTO auth_sessions (id, user_id, expires_at)
    SELECT $1::uuid, id, $3::timestamptz FROM users WHERE id = $2 AND role = $4 FOR SHARE
  `, [sessionId, account.id, expiresAt, account.role]);
  if (!rowCount) throw new ConflictError('Your account changed. Sign in again.');
  return token;
}

async function findAccount(sessionId, userId) {
  const { rows: [account] } = await query(`
    SELECT u.id, u.name, u.email, u.college, u.role, u.creator_status
    FROM auth_sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id = $1 AND s.user_id = $2 AND s.expires_at > CURRENT_TIMESTAMP
  `, [sessionId, userId]);
  return account;
}

async function revoke(sessionId) {
  await query('DELETE FROM auth_sessions WHERE id = $1', [sessionId]);
}

module.exports = { create, findAccount, revoke };
