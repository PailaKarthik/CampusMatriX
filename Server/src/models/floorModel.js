const { query } = require('../config/db');
const { presentColumns, clearColumnCache } = require('../utils/columns');

const isUndefinedColumn = (error) => error?.code === '42703' || /column .* does not exist/i.test(error?.message || '');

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
      VALUES ($1, $2)
      RETURNING id
    `;

    const { rows: [created] } = await query(sql, [block_id, floor_number]);
    return created.id;
  }

  /**
   * Get floor by ID
   * @param {number} id - Floor ID
   * @returns {Promise<Object>} Floor object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM floors WHERE id = $1';
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Load a floor with its project ownership in ONE query.
   * @param {number} id - Floor ID
   * @returns {Promise<Object|null>} Floor row plus owner_id
   */
  static async getScope(id) {
    const sql = `SELECT f.*, p.owner_id AS owner_id FROM floors f
      JOIN blocks b ON b.id = f.block_id JOIN projects p ON p.id = b.project_id WHERE f.id = $1`;
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Copy a floor with all of its rooms in ONE atomic statement — one
   * round trip no matter how many rooms it holds. The copy lands on the
   * next free floor number unless an explicit one is given (history redo).
   * @param {number} sourceId - Floor ID to copy
   * @param {Object} overrides - {floor_number?} explicit number (history redo)
   * @param {number|null} ownerId - verify ownership before copying
   * @returns {Promise<{floor: Object, rooms: Array}>}
   */
  static async duplicate(sourceId, { floor_number } = {}, ownerId = null) {
    const { rows: [src] } = await query(
      `SELECT f.*, p.owner_id AS owner_id FROM floors f
       JOIN blocks b ON b.id = f.block_id JOIN projects p ON p.id = b.project_id WHERE f.id = $1`,
      [sourceId]
    );
    if (!src) {
      const error = new Error('Floor not found');
      error.status = 404;
      throw error;
    }
    if (ownerId != null && src.owner_id !== ownerId) {
      const error = new Error('Unauthorized to duplicate this floor');
      error.status = 403;
      throw error;
    }
    const number = floor_number;
    if (number !== undefined && !Number.isInteger(number)) {
      const error = new Error('Floor number must be an integer');
      error.status = 400;
      throw error;
    }
    // One atomic statement copies the floor and every room. Columns are
    // built from the process-wide probe so it succeeds first try.
    let retried = false;
    for (;;) {
      const has = await presentColumns();
      const roomCols = ['floor_id', 'name', 'room_type', 'branch', 'time_table', 'x', 'y', 'width', 'height', 'capacity', 'latitude', 'longitude'];
      const roomSelect = ['(SELECT id FROM new_floor)', 'r.name', 'r.room_type', 'r.branch', 'r.time_table', 'r.x', 'r.y', 'r.width', 'r.height', 'r.capacity', 'r.latitude', 'r.longitude'];
      if (has.has('rooms.rotation')) { roomCols.push('rotation'); roomSelect.push('r.rotation'); }
      if (has.has('rooms.color')) { roomCols.push('color'); roomSelect.push('r.color'); }
      const sql = `WITH new_floor AS (
          INSERT INTO floors (block_id, floor_number)
          VALUES ($1, COALESCE($2, (SELECT COALESCE(MAX(floor_number), -1) + 1 FROM floors WHERE block_id = $1)))
          RETURNING *
        ),
        new_rooms AS (
          INSERT INTO rooms (${[...roomCols, 'created_at'].join(', ')})
          SELECT ${roomSelect.join(', ')}, NOW()
          FROM rooms r WHERE r.floor_id = $3
          RETURNING *
        )
        SELECT (SELECT row_to_json(nf) FROM new_floor nf) AS floor,
          (SELECT COALESCE(json_agg(nr), '[]'::json) FROM new_rooms nr) AS rooms`;
      try {
        const { rows: [result] } = await query(sql, [src.block_id, number ?? null, sourceId]);
        return { floor: result.floor, rooms: result.rooms };
      } catch (error) {
        if (error.code === '23505') throw error;
        // Safety backstop only: re-probe once if the schema changed.
        if (retried || !isUndefinedColumn(error)) throw error;
        retried = true;
        clearColumnCache();
      }
    }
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
        updates.push(`${field} = $${values.length + 1}`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE floors SET ${updates.join(', ')} WHERE id = $${values.length}`;
    const { rowCount } = await query(sql, values);

    return rowCount > 0;
  }

  /**
   * Delete floor
   * @param {number} id - Floor ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM floors WHERE id = $1';
    const { rowCount } = await query(sql, [id]);
    return rowCount > 0;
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
      sql += ` AND block_id = $${values.length + 1}`;
      values.push(filters.block_id);
    }

    sql += ' ORDER BY floor_number ASC';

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
   * Count floors
   * @param {Object} filters - {block_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM floors WHERE 1=1';
    const values = [];

    if (filters.block_id) {
      sql += ` AND block_id = $${values.length + 1}`;
      values.push(filters.block_id);
    }

    const { rows } = await query(sql, values);
    return Number(rows[0].total);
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
      WHERE (f.floor_number::text ILIKE $1 OR b.name ILIKE $1 OR p.title ILIKE $1)
      AND EXISTS (SELECT 1 FROM project_links WHERE project_id = p.id)
      ORDER BY p.id ASC, b.id ASC, f.floor_number ASC
    `;

    const { rows } = await query(sql, [term]);
    return rows;
  }
}

module.exports = FloorModel;
