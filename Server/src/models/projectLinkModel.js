const { query } = require('../config/db');

class ProjectLinkModel {
  /**
   * Create a new project link/share token
   * @param {Object} linkData - {project_id, token}
   * @returns {Promise<number>} Link ID
   */
  static async create(linkData) {
    const { project_id, token } = linkData;

    const sql = `
      INSERT INTO project_links (project_id, token, created_at)
      VALUES (?, ?, NOW())
    `;

    const [result] = await query(sql, [project_id, token]);
    return result.insertId;
  }

  /**
   * Get project link by ID
   * @param {number} id - Link ID
   * @returns {Promise<Object>} Project link object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM project_links WHERE id = ?';
    const [rows] = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Get project link by token
   * @param {string} token - Share token
   * @returns {Promise<Object>} Project link object or null
   */
  static async getByToken(token) {
    const sql = 'SELECT * FROM project_links WHERE token = ?';
    const [rows] = await query(sql, [token]);
    return rows[0] || null;
  }

  /**
   * Delete a project link
   * @param {number} id - Link ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM project_links WHERE id = ?';
    const [result] = await query(sql, [id]);
    return result.affectedRows > 0;
  }

  /**
   * List project links with filtering
   * @param {Object} filters - {project_id, limit, offset}
   * @returns {Promise<Array>} Array of project links
   */
  static async list(filters = {}) {
    let sql = 'SELECT * FROM project_links WHERE 1=1';
    const values = [];

    if (filters.project_id) {
      sql += ' AND project_id = ?';
      values.push(filters.project_id);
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
   * Count project links
   * @param {Object} filters - {project_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM project_links WHERE 1=1';
    const values = [];

    if (filters.project_id) {
      sql += ' AND project_id = ?';
      values.push(filters.project_id);
    }

    const [rows] = await query(sql, values);
    return rows[0].total;
  }

  /**
   * Check if token exists
   * @param {string} token - Share token
   * @returns {Promise<boolean>} True if token exists
   */
  static async tokenExists(token) {
    const sql = 'SELECT COUNT(*) as count FROM project_links WHERE token = ?';
    const [rows] = await query(sql, [token]);
    return rows[0].count > 0;
  }

  /**
   * Delete all links for a project
   * @param {number} projectId - Project ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async deleteByProjectId(projectId) {
    const sql = 'DELETE FROM project_links WHERE project_id = ?';
    const [result] = await query(sql, [projectId]);
    return result.affectedRows > 0;
  }
}

module.exports = ProjectLinkModel;
