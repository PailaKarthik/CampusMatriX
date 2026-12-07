const { query } = require('../config/db');

const isUndefinedColumn = (error) => error?.code === '42703' || /column .* does not exist/i.test(error?.message || '');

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
      university,
      canvas_width,
      canvas_height,
      top_left_lat,
      top_left_lng,
      bottom_right_lat,
      bottom_right_lng,
      orientation_deg,
    } = projectData;

    const sql = `
      INSERT INTO projects 
      (owner_id, title, university, canvas_width, canvas_height, top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng, orientation_deg, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
      RETURNING id
    `;

    const params = [
      owner_id,
      title,
      university ?? null,
      canvas_width,
      canvas_height,
      top_left_lat,
      top_left_lng,
      bottom_right_lat,
      bottom_right_lng,
      orientation_deg ?? 0,
    ];
    try {
      const { rows: [created] } = await query(sql, params);
      return created.id;
    } catch (error) {
      if (!isUndefinedColumn(error)) throw error;
      const { rows: [created] } = await query(`
        INSERT INTO projects
        (owner_id, title, university, canvas_width, canvas_height, top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
        RETURNING id
      `, params.slice(0, 9));
      return created.id;
    }
  }

  /**
   * Get project by ID
   * @param {number} id - Project ID
   * @returns {Promise<Object>} Project object or null
   */
  static async getById(id) {
    const sql = `SELECT p.*,
      (SELECT token FROM project_links WHERE project_id = p.id ORDER BY id DESC LIMIT 1) AS public_token
      FROM projects p WHERE p.id = $1`;
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  static async getPublishedById(id) {
    const { rows } = await query(
      'SELECT * FROM projects p WHERE p.id = $1 AND EXISTS (SELECT 1 FROM project_links WHERE project_id = p.id)', [id]
    );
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
      'orientation_deg',
    ];

    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates.push(`${field} = $${values.length + 1}`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE projects SET ${updates.join(', ')} WHERE id = $${values.length}`;
    try {
      const { rowCount } = await query(sql, values);
      return rowCount > 0;
    } catch (error) {
      if (!isUndefinedColumn(error)) throw error;
      const idx = updates.findIndex((fragment) => fragment.startsWith('orientation_deg'));
      if (idx === -1) throw error;
      updates.splice(idx, 1);
      values.splice(idx, 1);
      if (!updates.length) return true;
      const retry = `UPDATE projects SET ${updates.map((fragment, i) => `${fragment.split(' = ')[0]} = $${i + 1}`).join(', ')} WHERE id = $${updates.length + 1}`;
      const { rowCount } = await query(retry, [...values.slice(0, -1), id]);
      return rowCount > 0;
    }
  }

  /**
   * Delete project
   * @param {number} id - Project ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM projects WHERE id = $1';
    const { rowCount } = await query(sql, [id]);
    return rowCount > 0;
  }

  /**
   * List projects with filtering
   * @param {Object} filters - {owner_id, limit, offset, search}
   * @returns {Promise<Array>} Array of projects
   */
  static async list(filters = {}) {
    let sql = `SELECT p.*,
      (SELECT token FROM project_links WHERE project_id = p.id ORDER BY id DESC LIMIT 1) AS public_token
      FROM projects p WHERE 1=1`;
    const values = [];

    if (filters.owner_id) {
      sql += ` AND owner_id = $${values.length + 1}`;
      values.push(filters.owner_id);
    }

    if (filters.search) {
      sql += ` AND title ILIKE $${values.length + 1}`;
      values.push(`%${filters.search}%`);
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
   * Count projects
   * @param {Object} filters - {owner_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM projects WHERE 1=1';
    const values = [];

    if (filters.owner_id) {
      sql += ` AND owner_id = $${values.length + 1}`;
      values.push(filters.owner_id);
    }

    const { rows } = await query(sql, values);
    return Number(rows[0].total);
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
    const sql = `
      SELECT p.id, p.title, p.university, p.canvas_width, p.canvas_height,
        p.top_left_lat, p.top_left_lng, p.bottom_right_lat, p.bottom_right_lng, p.created_at
      FROM projects p WHERE (p.title ILIKE $1 OR p.university ILIKE $1)
      AND EXISTS (SELECT 1 FROM project_links WHERE project_id = p.id) ORDER BY p.created_at DESC
    `;
    const { rows } = await query(sql, [term]);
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
      SELECT p.id, p.title, p.university, p.canvas_width, p.canvas_height,
        p.top_left_lat, p.top_left_lng, p.bottom_right_lat, p.bottom_right_lng, p.created_at
      FROM projects p
      WHERE (CONCAT_WS(',', top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng) ILIKE $1 OR title ILIKE $1)
      AND EXISTS (SELECT 1 FROM project_links WHERE project_id = p.id)
      ORDER BY created_at DESC
    `;
    const { rows } = await query(sql, [term]);
    return rows;
  }
}

module.exports = ProjectModel;
