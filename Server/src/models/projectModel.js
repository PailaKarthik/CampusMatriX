const { query } = require('../config/db');

class ProjectModel {
  /**
   * Create a new project
   * @param {Object} projectData - Project data
   * @returns {Promise<number>} Project ID
   */
  static async create(projectData) {
    const {
      owner_id,
      title,
      canvas_width,
      canvas_height,
      top_left_lat,
      top_left_lng,
      bottom_right_lat,
      bottom_right_lng,
    } = projectData;

    const sql = `
      INSERT INTO projects 
      (owner_id, title, canvas_width, canvas_height, top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `;

    const [result] = await query(sql, [
      owner_id,
      title,
      canvas_width,
      canvas_height,
      top_left_lat,
      top_left_lng,
      bottom_right_lat,
      bottom_right_lng,
    ]);

    return result.insertId;
  }

  /**
   * Get project by ID
   * @param {number} id - Project ID
   * @returns {Promise<Object>} Project object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM projects WHERE id = ?';
    const [rows] = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Update project
   * @param {number} id - Project ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<boolean>} True if updated
   */
  static async update(id, updateData) {
    const updates = [];
    const values = [];

    const fields = [
      'title',
      'canvas_width',
      'canvas_height',
      'top_left_lat',
      'top_left_lng',
      'bottom_right_lat',
      'bottom_right_lng',
    ];

    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE projects SET ${updates.join(', ')} WHERE id = ?`;
    const [result] = await query(sql, values);

    return result.affectedRows > 0;
  }

  /**
   * Delete project
   * @param {number} id - Project ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM projects WHERE id = ?';
    const [result] = await query(sql, [id]);
    return result.affectedRows > 0;
  }

  /**
   * List projects with filtering
   * @param {Object} filters - {owner_id, limit, offset, search}
   * @returns {Promise<Array>} Array of projects
   */
  static async list(filters = {}) {
    let sql = 'SELECT * FROM projects WHERE 1=1';
    const values = [];

    if (filters.owner_id) {
      sql += ' AND owner_id = ?';
      values.push(filters.owner_id);
    }

    if (filters.search) {
      sql += ' AND title LIKE ?';
      values.push(`%${filters.search}%`);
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
   * Count projects
   * @param {Object} filters - {owner_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM projects WHERE 1=1';
    const values = [];

    if (filters.owner_id) {
      sql += ' AND owner_id = ?';
      values.push(filters.owner_id);
    }

    const [rows] = await query(sql, values);
    return rows[0].total;
  }

  /**
   * Search projects by title
   * @param {string} searchTerm - Search term (with or without % wildcard)
   * @returns {Promise<Array>} Matching projects
   */
  static async search(searchTerm) {
    if (!searchTerm || typeof searchTerm !== 'string') {
      return [];
    }

    const term = searchTerm.includes('%') ? searchTerm : `%${searchTerm.trim()}%`;
    const sql = 'SELECT * FROM projects WHERE title LIKE ? ORDER BY created_at DESC';
    const [rows] = await query(sql, [term]);
    return rows;
  }

  /**
   * Search projects by approximate location text
   * @param {string} locationQuery - Location query string
   * @returns {Promise<Array>} Matching projects
   */
  static async searchByLocation(locationQuery) {
    if (!locationQuery || typeof locationQuery !== 'string') {
      return [];
    }

    const term = locationQuery.includes('%') ? locationQuery : `%${locationQuery.trim()}%`;
    const sql = `
      SELECT * FROM projects
      WHERE CONCAT_WS(',', top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng) LIKE ?
         OR title LIKE ?
      ORDER BY created_at DESC
    `;
    const [rows] = await query(sql, [term, term]);
    return rows;
  }
}

module.exports = ProjectModel;
