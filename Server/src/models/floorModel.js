const { query } = require('../config/db');

class FloorModel {
  /**
   * Create a new floor
   * @param {Object} floorData - Floor data
   * @returns {Promise<number>} Floor ID
   */
  static async create(floorData) {
    const { block_id, floor_number } = floorData;

    const sql = `
      INSERT INTO floors (block_id, floor_number)
      VALUES (?, ?)
    `;

    const [result] = await query(sql, [block_id, floor_number]);
    return result.insertId;
  }

  /**
   * Get floor by ID
   * @param {number} id - Floor ID
   * @returns {Promise<Object>} Floor object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM floors WHERE id = ?';
    const [rows] = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Update floor
   * @param {number} id - Floor ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<boolean>} True if updated
   */
  static async update(id, updateData) {
    const updates = [];
    const values = [];

    const fields = ['floor_number'];
    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE floors SET ${updates.join(', ')} WHERE id = ?`;
    const [result] = await query(sql, values);

    return result.affectedRows > 0;
  }

  /**
   * Delete floor
   * @param {number} id - Floor ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM floors WHERE id = ?';
    const [result] = await query(sql, [id]);
    return result.affectedRows > 0;
  }

  /**
   * List floors with filtering
   * @param {Object} filters - {block_id, limit, offset}
   * @returns {Promise<Array>} Array of floors
   */
  static async list(filters = {}) {
    let sql = 'SELECT * FROM floors WHERE 1=1';
    const values = [];

    if (filters.block_id) {
      sql += ' AND block_id = ?';
      values.push(filters.block_id);
    }

    sql += ' ORDER BY floor_number ASC';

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
   * Count floors
   * @param {Object} filters - {block_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM floors WHERE 1=1';
    const values = [];

    if (filters.block_id) {
      sql += ' AND block_id = ?';
      values.push(filters.block_id);
    }

    const [rows] = await query(sql, values);
    return rows[0].total;
  }

  /**
   * Search floors by floor number, block name, or project title
   * @param {string} searchTerm - Search term (with or without % wildcard)
   * @returns {Promise<Array>} Matching floors
   */
  static async search(searchTerm) {
    if (!searchTerm || typeof searchTerm !== 'string') {
      return [];
    }

    const term = searchTerm.includes('%') ? searchTerm : `%${searchTerm.trim()}%`;
    const sql = `
      SELECT f.*, b.name AS block_name, p.title AS project_title
      FROM floors f
      INNER JOIN blocks b ON f.block_id = b.id
      INNER JOIN projects p ON b.project_id = p.id
      WHERE CAST(f.floor_number AS CHAR) LIKE ?
         OR b.name LIKE ?
         OR p.title LIKE ?
      ORDER BY p.id ASC, b.id ASC, f.floor_number ASC
    `;

    const [rows] = await query(sql, [term, term, term]);
    return rows;
  }
}

module.exports = FloorModel;
