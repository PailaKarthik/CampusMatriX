const { query } = require('../config/db');

class UserModel {
  /**
   * Create a new user
   * @param {Object} userData - User data {name, email, college, password_hash}
   * @returns {Promise<number>} User ID of created user
   */
  static async create(userData) {
    const { name, email, college, password_hash } = userData;
    
    const sql = `
      INSERT INTO users (name, email, college, password_hash, created_at)
      VALUES (?, ?, ?, ?, NOW())
    `;
    
    const [result] = await query(sql, [name, email, college, password_hash]);
    return result.insertId;
  }

  /**
   * Get user by ID
   * @param {number} id - User ID
   * @returns {Promise<Object>} User object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM users WHERE id = ?';
    const [rows] = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Get user by email
   * @param {string} email - User email
   * @returns {Promise<Object>} User object or null
   */
  static async getByEmail(email) {
    const sql = 'SELECT * FROM users WHERE email = ?';
    const [rows] = await query(sql, [email]);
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
      updates.push('name = ?');
      values.push(updateData.name);
    }
    if (updateData.college !== undefined) {
      updates.push('college = ?');
      values.push(updateData.college);
    }

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
    
    const [result] = await query(sql, values);
    return result.affectedRows > 0;
  }

  /**
   * Delete user
   * @param {number} id - User ID
   * @returns {Promise<boolean>} True if user was deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM users WHERE id = ?';
    const [result] = await query(sql, [id]);
    return result.affectedRows > 0;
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
      sql += ' AND college = ?';
      values.push(filters.college);
    }

    sql += ' ORDER BY created_at DESC';

    if (filters.limit) {
      sql += ' LIMIT ?';
      values.push(filters.limit);
      
      if (filters.offset) {
        sql += ' OFFSET ?';
        values.push(filters.offset);
      }
    }

    const [rows] = await query(sql, values);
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
      sql += ' AND college = ?';
      values.push(filters.college);
    }

    const [rows] = await query(sql, values);
    return rows[0].total;
  }
}

module.exports = UserModel;
