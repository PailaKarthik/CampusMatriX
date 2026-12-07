const { randomUUID } = require('node:crypto');
const { query, transaction } = require('../config/db');
const { ValidationError } = require('../middleware/errorHandler');

class ProjectLinkModel {
  static async publish(projectId) {
    return transaction(async (client) => {
      const { rows: projects } = await client.query('SELECT id FROM projects WHERE id = $1 FOR UPDATE', [projectId]);
      if (projects.length === 0) return null;
      const { rows: links } = await client.query(
        'SELECT * FROM project_links WHERE project_id = $1 ORDER BY id DESC LIMIT 1', [projectId]
      );
      if (links.length > 0) return links[0];
      const { rowCount } = await client.query('SELECT 1 FROM blocks WHERE project_id = $1 LIMIT 1', [projectId]);
      if (!rowCount) throw new ValidationError('Add at least one place before publishing.');
      const { rows: [created] } = await client.query(
        'INSERT INTO project_links (project_id, token) VALUES ($1, $2) RETURNING *', [projectId, randomUUID()]
      );
      return created;
    });
  }
  /**
   * Create a new project link/share token
   * @param {Object} linkData - {project_id, token}
   * @returns {Promise<number>} Link ID
   */
  static async create(linkData) {
    const { project_id, token } = linkData;

    const sql = `
      INSERT INTO project_links (project_id, token, created_at)
      VALUES ($1, $2, NOW())
      RETURNING id
    `;

    const { rows: [created] } = await query(sql, [project_id, token]);
    return created.id;
  }

  /**
   * Get project link by ID
   * @param {number} id - Link ID
   * @returns {Promise<Object>} Project link object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM project_links WHERE id = $1';
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Get project link by token
   * @param {string} token - Share token
   * @returns {Promise<Object>} Project link object or null
   */
  static async getByToken(token) {
    const sql = 'SELECT * FROM project_links WHERE LOWER(token) = LOWER($1)';
    const { rows } = await query(sql, [token]);
    return rows[0] || null;
  }

  /**
   * Delete a project link
   * @param {number} id - Link ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM project_links WHERE id = $1';
    const { rowCount } = await query(sql, [id]);
    return rowCount > 0;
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
      sql += ` AND project_id = $${values.length + 1}`;
      values.push(filters.project_id);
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
   * Count project links
   * @param {Object} filters - {project_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM project_links WHERE 1=1';
    const values = [];

    if (filters.project_id) {
      sql += ` AND project_id = $${values.length + 1}`;
      values.push(filters.project_id);
    }

    const { rows } = await query(sql, values);
    return Number(rows[0].total);
  }

  /**
   * Check if token exists
   * @param {string} token - Share token
   * @returns {Promise<boolean>} True if token exists
   */
  static async tokenExists(token) {
    const sql = 'SELECT EXISTS (SELECT 1 FROM project_links WHERE LOWER(token) = LOWER($1)) AS found';
    const { rows } = await query(sql, [token]);
    return rows[0].found;
  }

  /**
   * Delete all links for a project
   * @param {number} projectId - Project ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async deleteByProjectId(projectId) {
    const sql = 'DELETE FROM project_links WHERE project_id = $1';
    const { rowCount } = await query(sql, [projectId]);
    return rowCount > 0;
  }
}

module.exports = ProjectLinkModel;
