const { query, transaction } = require('../config/db');

async function recordAccess(client, action, subjectId, actorId = null) {
  await client.query(
    'INSERT INTO account_access_events (action, subject_user_id, actor_user_id) VALUES ($1, $2, $3)',
    [action, subjectId, actorId]
  );
}

class UserModel {
  static async create(userData, { actorId = null, bootstrap = false } = {}) {
    const { name, email, college, password_hash, role } = userData;
    const creatorStatus = role === 'creator' ? 'pending' : null;
    return transaction(async (client) => {
      if (role === 'admin') {
        await client.query("SELECT pg_advisory_xact_lock(hashtext('campus_matrix_admin_accounts'))");
        if (bootstrap) {
          const { rowCount } = await client.query("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1");
          if (rowCount) return null;
        }
      }
      const { rows: [created] } = await client.query(`
        INSERT INTO users (name, email, college, password_hash, role, creator_status)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, name, email, college, role, creator_status
      `, [name, email, college, password_hash, role, creatorStatus]);
      const action = role === 'creator' ? 'creator_requested' : bootstrap ? 'admin_bootstrapped' : 'admin_created';
      await recordAccess(client, action, created.id, role === 'creator' ? created.id : actorId);
      return created;
    });
  }

  static async listPendingCreators() {
    const { rows } = await query(
      `SELECT id, name, email, college, created_at FROM users
       WHERE role = 'creator' AND creator_status = 'pending' ORDER BY created_at, id`
    );
    return rows;
  }

  static async listApprovedCreators() {
    const { rows } = await query(`
      SELECT u.id, u.name, u.email, u.college,
             COUNT(p.id)::integer AS campus_count,
             COUNT(p.id) FILTER (WHERE EXISTS (SELECT 1 FROM project_links l WHERE l.project_id = p.id))::integer AS published_count
      FROM users u LEFT JOIN projects p ON p.owner_id = u.id
      WHERE u.role = 'creator' AND u.creator_status = 'approved'
      GROUP BY u.id ORDER BY LOWER(u.name), u.id
    `);
    return rows;
  }

  static async listCreatorReviews(status) {
    const { rows } = await query(`
      SELECT u.id, u.name, u.email, u.college, u.creator_status AS status, request.created_at AS requested_at
      FROM users u LEFT JOIN LATERAL (
        SELECT e.created_at FROM account_access_events e
        WHERE e.subject_user_id = u.id AND e.action = 'creator_requested' ORDER BY e.id DESC LIMIT 1
      ) request ON true
      WHERE u.role = 'creator' AND u.creator_status = $1
      ORDER BY CASE WHEN $1 = 'pending' THEN COALESCE(request.created_at, u.created_at) END, LOWER(u.name), u.id
    `, [status]);
    return rows;
  }

  static async getCreatorReview(id) {
    const { rows: [review] } = await query(`
      SELECT u.id, u.name, u.email, u.college, u.creator_status AS status,
        (SELECT COUNT(*)::integer FROM projects p WHERE p.owner_id = u.id) AS campus_count,
        (SELECT COALESCE(json_agg(json_build_object('id', e.id::text, 'action', e.action,
          'created_at', e.created_at, 'actor', actor.name) ORDER BY e.id DESC), '[]'::json)
          FROM account_access_events e LEFT JOIN users actor ON actor.id = e.actor_user_id
          WHERE e.subject_user_id = u.id AND e.action IN ('creator_requested','creator_approved','creator_declined','creator_reopened')) AS history
      FROM users u WHERE u.id = $1 AND u.role = 'creator' AND u.creator_status != 'unrequested'
    `, [id]);
    return review || null;
  }

  static async changeCreatorReview(id, action, actorId, expectedEventId) {
    const [from, to, event] = {
      approve: ['pending', 'approved', 'creator_approved'],
      decline: ['pending', 'declined', 'creator_declined'],
      reopen: ['declined', 'pending', 'creator_reopened'],
    }[action];

    return transaction(async (client) => {
      const { rows: [account] } = await client.query(
        "SELECT creator_status FROM users WHERE id = $1 AND role = 'creator' FOR UPDATE", [id]
      );
      if (account?.creator_status !== from) return false;
      const { rows: [latest] } = await client.query(`
        SELECT id::text FROM account_access_events WHERE subject_user_id = $1
        AND action IN ('creator_requested','creator_approved','creator_declined','creator_reopened') ORDER BY id DESC LIMIT 1
      `, [id]);
      if ((latest?.id ?? null) !== expectedEventId) return false;
      await client.query('UPDATE users SET creator_status = $2 WHERE id = $1', [id, to]);
      await recordAccess(client, event, id, actorId);
      return true;
    });
  }

  static async requestCreator(id, college) {
    return transaction(async (client) => {
      const { rows: [account] } = await client.query(`
        UPDATE users SET college = $2, creator_status = 'pending'
        WHERE id = $1 AND role = 'creator' AND creator_status IN ('unrequested', 'declined')
        RETURNING id, name, email, college, role, creator_status
      `, [id, college]);
      if (account) await recordAccess(client, 'creator_requested', id, id);
      return account;
    });
  }

  static async reviewCreator(id, approved, actorId) {
    return transaction(async (client) => {
      const { rowCount } = await client.query(`
        UPDATE users SET creator_status = $2
        WHERE id = $1 AND role = 'creator' AND creator_status = 'pending'
      `, [id, approved ? 'approved' : 'declined']);
      if (rowCount) await recordAccess(client, approved ? 'creator_approved' : 'creator_declined', id, actorId);
      return rowCount > 0;
    });
  }

  static async grantAdmin(email, passwordHash) {
    return transaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('campus_matrix_admin_accounts'))");
      const { rows: [account] } = await client.query('SELECT id, role FROM users WHERE LOWER(email) = $1 FOR UPDATE', [email]);
      if (!account || account.role === 'admin') return account;
      await client.query("UPDATE users SET role = 'admin', creator_status = NULL, password_hash = $2 WHERE id = $1", [account.id, passwordHash]);
      await client.query('DELETE FROM auth_sessions WHERE user_id = $1', [account.id]);
      await recordAccess(client, 'admin_granted', account.id);
      return account;
    });
  }

  /**
   * Get user by ID
   * @param {number} id - User ID
   * @returns {Promise<Object>} User object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM users WHERE id = $1';
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Get user by email
   * @param {string} email - User email
   * @returns {Promise<Object>} User object or null
   */
  static async getByEmail(email) {
    const sql = 'SELECT * FROM users WHERE LOWER(email) = LOWER($1)';
    const { rows } = await query(sql, [email]);
    return rows[0] || null;
  }

  /**
   * Update user
   * @param {number} id - User ID
   * @param {Object} updateData - Fields to update {name, college}
   * @returns {Promise<boolean>} True if user was updated
   */
  static async update(id, updateData) {
    const updates = [];
    const values = [];

    // Only update provided fields
    if (updateData.name !== undefined) {
      updates.push(`name = $${values.length + 1}`);
      values.push(updateData.name);
    }
    if (updateData.college !== undefined) {
      updates.push(`college = $${values.length + 1}`);
      values.push(updateData.college);
    }

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = $${values.length}`;
    
    const { rowCount } = await query(sql, values);
    return rowCount > 0;
  }

  /**
   * Delete user
   * @param {number} id - User ID
   * @returns {Promise<boolean>} True if user was deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM users WHERE id = $1';
    const { rowCount } = await query(sql, [id]);
    return rowCount > 0;
  }

  /**
   * List users with optional filtering
   * @param {Object} filters - {college, limit, offset}
   * @returns {Promise<Array>} Array of users
   */
  static async list(filters = {}) {
    let sql = 'SELECT * FROM users WHERE 1=1';
    const values = [];

    if (filters.college) {
      sql += ` AND LOWER(college) = LOWER($${values.length + 1})`;
      values.push(filters.college);
    }

    sql += ' ORDER BY created_at DESC';

    if (filters.limit) {
      sql += ` LIMIT $${values.length + 1}`;
      values.push(filters.limit);
      
      if (filters.offset) {
        sql += ` OFFSET $${values.length + 1}`;
        values.push(filters.offset);
      }
    }

    const { rows } = await query(sql, values);
    return rows;
  }

  /**
   * Count total users
   * @param {Object} filters - {college}
   * @returns {Promise<number>} Total user count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
    const values = [];

    if (filters.college) {
      sql += ` AND LOWER(college) = LOWER($${values.length + 1})`;
      values.push(filters.college);
    }

    const { rows } = await query(sql, values);
    return Number(rows[0].total);
  }
}

module.exports = UserModel;
