const { query } = require('../config/db');

class BlockModel {
  /**
   * Create a new block
   * @param {Object} blockData - Block data
   * @returns {Promise<number>} Block ID
   */
  static async create(blockData) {
    const { project_id, name, type, shape, x, y, width, height } = blockData;

    const sql = `
      INSERT INTO blocks (project_id, name, type, shape, x, y, width, height)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await query(sql, [project_id, name, type || 'block', shape || 'rectangle', x, y, width, height]);
    return result.insertId;
  }

  /**
   * Get block by ID
   * @param {number} id - Block ID
   * @returns {Promise<Object>} Block object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM blocks WHERE id = ?';
    const [rows] = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Update block
   * @param {number} id - Block ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<boolean>} True if updated
   */
  static async update(id, updateData) {
    const updates = [];
    const values = [];

    const fields = ['name', 'type', 'shape', 'x', 'y', 'width', 'height'];
    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE blocks SET ${updates.join(', ')} WHERE id = ?`;
    const [result] = await query(sql, values);

    return result.affectedRows > 0;
  }

  /**
   * Delete block
   * @param {number} id - Block ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM blocks WHERE id = ?';
    const [result] = await query(sql, [id]);
    return result.affectedRows > 0;
  }

  /**
   * List blocks with filtering
   * @param {Object} filters - {project_id, limit, offset, search}
   * @returns {Promise<Array>} Array of blocks
   */
  static async list(filters = {}) {
    let sql = 'SELECT * FROM blocks WHERE 1=1';
    const values = [];

    if (filters.project_id) {
      sql += ' AND project_id = ?';
      values.push(filters.project_id);
    }

    if (filters.search) {
      sql += ' AND name LIKE ?';
      values.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY name ASC';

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
   * Count blocks
   * @param {Object} filters - {project_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM blocks WHERE 1=1';
    const values = [];

    if (filters.project_id) {
      sql += ' AND project_id = ?';
      values.push(filters.project_id);
    }

    const [rows] = await query(sql, values);
    return rows[0].total;
  }

  /**
   * Search blocks by name
   * @param {string} searchTerm - Search term (with or without % wildcard)
   * @returns {Promise<Array>} Matching blocks
   */
  static async search(searchTerm) {
    if (!searchTerm || typeof searchTerm !== 'string') {
      return [];
    }

    const term = searchTerm.includes('%') ? searchTerm : `%${searchTerm.trim()}%`;
    const sql = 'SELECT * FROM blocks WHERE name LIKE ? ORDER BY name ASC';
    const [rows] = await query(sql, [term]);
    return rows;
  }
}

module.exports = BlockModel;
