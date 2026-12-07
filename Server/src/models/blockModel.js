const { query } = require('../config/db');
const { presentColumns, clearColumnCache } = require('../utils/columns');

const isUndefinedColumn = (error) => error?.code === '42703' || /column .* does not exist/i.test(error?.message || '');
const mentions = (error, name) => {
  const message = String(error?.message || '');
  return /does not exist/i.test(message) && message.toLowerCase().includes(String(name).toLowerCase());
};

const uniqueCopyName = (base, existing) => {
  const clean = String(base || 'Place').replace(/\s+copy(\s+\d+)?$/i, '').trim() || 'Place';
  const taken = new Set(existing.map((name) => String(name || '').toLowerCase()));
  let candidate = `${clean} copy`;
  let n = 2;
  while (taken.has(candidate.toLowerCase())) { candidate = `${clean} copy ${n}`; n += 1; }
  return candidate;
};

class BlockModel {
  /**
   * Create a new block
   * @param {Object} blockData - Block data
   * @returns {Promise<number>} Block ID
   */
  static async create(blockData) {
    const { project_id, name, type, shape, x, y, width, height, rotation, curve, color } = blockData;

    // Build exact SQL for the columns this database has (probed once per
    // process) so creation never pays a failed-statement round trip.
    let retried = false;
    for (;;) {
      const has = await presentColumns();
      const cols = ['project_id', 'name', 'type', 'shape', 'x', 'y', 'width', 'height'];
      const vals = [project_id, name, type || 'block', shape || 'rectangle', x, y, width, height];
      if (has.has('blocks.rotation')) { cols.push('rotation'); vals.push(rotation ?? 0); }
      if (has.has('blocks.curve')) { cols.push('curve'); vals.push(curve ?? 0); }
      if (has.has('blocks.color')) { cols.push('color'); vals.push(color ?? null); }
      try {
        const { rows: [created] } = await query(
          `INSERT INTO blocks (${cols.join(', ')}) VALUES (${vals.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
          vals
        );
        return created.id;
      } catch (error) {
        // Paranoia backstop: if the schema changed under this process,
        // re-probe once and rebuild instead of failing the save.
        if (retried || !isUndefinedColumn(error)) throw error;
        retried = true;
        clearColumnCache();
      }
    }
  }

  /**
   * Get block by ID
   * @param {number} id - Block ID
   * @returns {Promise<Object>} Block object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM blocks WHERE id = $1';
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Load a block with its project ownership and canvas in ONE query,
   * so write paths verify everything with a single round trip.
   * @param {number} id - Block ID
   * @returns {Promise<Object|null>} Block row plus owner_id/canvas fields
   */
  static async getScope(id) {
    const sql = `SELECT b.*, p.owner_id AS owner_id, p.canvas_width AS canvas_width, p.canvas_height AS canvas_height
      FROM blocks b JOIN projects p ON p.id = b.project_id WHERE b.id = $1`;
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Deep-copy a block with all of its floors and rooms in as few round
   * trips as physically possible: two parallel reads, then ONE atomic
   * statement that inserts the shell, every floor and every room
   * (rooms re-pointed at the matching new floor by floor_number). Replaces N sequential create calls, which is
   * what made big-building duplicates take seconds on remote databases.
   * @param {number} sourceId - Block ID to copy
   * @param {Object} overrides - {name?, x?, y?} explicit values (history redo)
   * @param {number|null} ownerId - verify ownership inside the transaction
   * @returns {Promise<{block: Object, floors: number, rooms: number}>}
   */
  static async duplicate(sourceId, { name, x, y } = {}, ownerId = null) {
    // One read round trip: the source shell plus every sibling name
    // (for unique naming) in a single row.
    const { rows: [src] } = await query(
      `SELECT b.*, p.owner_id AS owner_id, p.canvas_width AS canvas_width, p.canvas_height AS canvas_height,
        (SELECT COALESCE(json_agg(s.name), '[]'::json) FROM blocks s WHERE s.project_id = b.project_id AND s.id <> b.id) AS siblings
       FROM blocks b JOIN projects p ON p.id = b.project_id WHERE b.id = $1`,
      [sourceId]
    );
    if (!src) {
      const error = new Error('Block not found');
      error.status = 404;
      throw error;
    }
    if (ownerId != null && src.owner_id !== ownerId) {
      const error = new Error('Unauthorized to duplicate this block');
      error.status = 403;
      throw error;
    }
    const explicitName = typeof name === 'string' ? name.trim() : '';
    const siblings = src.siblings || [];
    let finalName = explicitName;
    if (finalName) {
      if (siblings.some((sibling) => String(sibling).toLowerCase() === finalName.toLowerCase())) {
        const error = new Error('A place with this name already exists in this campus');
        error.status = 409;
        throw error;
      }
    } else {
      finalName = uniqueCopyName(src.name, siblings);
    }
    const canvasWidth = Number(src.canvas_width) || 800;
    const canvasHeight = Number(src.canvas_height) || 600;
    const width = Math.round(Number(src.width));
    const height = Math.round(Number(src.height));
    let fx = x === undefined ? Math.round(Number(src.x)) + 24 : Math.round(Number(x));
    let fy = y === undefined ? Math.round(Number(src.y)) + 24 : Math.round(Number(y));
    if (!Number.isFinite(fx) || !Number.isFinite(fy)) {
      const error = new Error('Coordinates must be numbers');
      error.status = 400;
      throw error;
    }
    fx = Math.max(0, Math.min(canvasWidth - width, fx));
    fy = Math.max(0, Math.min(canvasHeight - height, fy));
    if (!(width > 0 && height > 0 && fx + width <= canvasWidth && fy + height <= canvasHeight)) {
      const error = new Error('Place the entire component within the campus map');
      error.status = 400;
      throw error;
    }
    // Build for exactly what the probe found (per table), so the copy
    // succeeds on the first attempt. (Run `npm run db:init` in Server
    // so every column is simply present.)
    let retried = false;
    for (;;) {
      const has = await presentColumns();
      const blockCols = ['project_id', 'name', 'type', 'shape', 'x', 'y', 'width', 'height'];
      const blockVals = [src.project_id, finalName, src.type || 'block', src.shape || 'rectangle', fx, fy, width, height];
      if (has.has('blocks.rotation')) { blockCols.push('rotation'); blockVals.push(src.rotation ?? 0); }
      if (has.has('blocks.curve')) { blockCols.push('curve'); blockVals.push(src.curve ?? 0); }
      if (has.has('blocks.color')) { blockCols.push('color'); blockVals.push(src.color ?? null); }
      const roomCols = ['floor_id', 'name', 'room_type', 'branch', 'time_table', 'x', 'y', 'width', 'height', 'capacity', 'latitude', 'longitude'];
      const roomSelect = ['nf.id', 'r.name', 'r.room_type', 'r.branch', 'r.time_table', 'r.x', 'r.y', 'r.width', 'r.height', 'r.capacity', 'r.latitude', 'r.longitude'];
      if (has.has('rooms.rotation')) { roomCols.push('rotation'); roomSelect.push('r.rotation'); }
      if (has.has('rooms.color')) { roomCols.push('color'); roomSelect.push('r.color'); }
      const params = [...blockVals, sourceId];
      const oldIdx = params.length;
      // One atomic statement copies the shell, every floor and every room
      // (rooms re-pointed at the matching new floor by floor_number).
      const sql = `WITH new_block AS (
          INSERT INTO blocks (${blockCols.join(', ')})
          VALUES (${blockVals.map((_, i) => `$${i + 1}`).join(', ')})
          RETURNING *
        ),
        new_floors AS (
          INSERT INTO floors (block_id, floor_number)
          SELECT (SELECT id FROM new_block), floor_number FROM floors WHERE block_id = $${oldIdx} ORDER BY floor_number
          RETURNING id, floor_number
        ),
        new_rooms AS (
          INSERT INTO rooms (${[...roomCols, 'created_at'].join(', ')})
          SELECT ${roomSelect.join(', ')}, NOW()
          FROM rooms r
          JOIN floors ofl ON ofl.id = r.floor_id
          JOIN new_floors nf ON nf.floor_number = ofl.floor_number
          WHERE ofl.block_id = $${oldIdx}
          RETURNING id
        )
        SELECT (SELECT row_to_json(nb) FROM new_block nb) AS block,
          (SELECT COUNT(*) FROM new_floors) AS floors,
          (SELECT COUNT(*) FROM new_rooms) AS rooms`;
      try {
        const { rows: [result] } = await query(sql, params);
        return { block: result.block, floors: Number(result.floors), rooms: Number(result.rooms) };
      } catch (error) {
        // Safety backstop only: if the schema changed under this process,
        // re-probe once and rebuild instead of failing the copy.
        if (retried || !isUndefinedColumn(error)) throw error;
        retried = true;
        clearColumnCache();
      }
    }
  }

  /**
   * Update block
   * @param {number} id - Block ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<Object|null>} The updated block
   */
  static async update(id, updateData) {
    const updates = [];
    const values = [];

    const fields = ['name', 'type', 'shape', 'x', 'y', 'width', 'height', 'rotation', 'curve', 'color'];
    const pending = new Map();
    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        pending.set(field, updateData[field]);
      }
    });

    if (pending.size === 0) return null;

    // Pre-strip columns this database doesn't have (probed once per
    // process) so the first attempt already succeeds — a failed statement
    // would discard a pooled connection and force a cold reconnect.
    const has = await presentColumns();
    for (const col of ['rotation', 'curve', 'color']) {
      if (pending.has(col) && !has.has(`blocks.${col}`)) pending.delete(col);
    }
    if (pending.size === 0) return null;

    // Backstop loop in case the schema changed under this process.
    for (;;) {
      updates.length = 0;
      values.length = 0;
      for (const [field, value] of pending) {
        updates.push(`${field} = $${values.length + 1}`);
        values.push(value);
      }
      values.push(id);
      const sql = `UPDATE blocks SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING *`;
      try {
        const { rows: [updated] } = await query(sql, values);
        return updated || null;
      } catch (error) {
        if (!isUndefinedColumn(error)) throw error;
        const dropped = ['rotation', 'curve', 'color'].find((field) => pending.has(field) && mentions(error, field));
        if (!dropped) throw error;
        pending.delete(dropped);
        if (pending.size === 0) throw error;
      }
    }
  }

  /**
   * Delete block
   * @param {number} id - Block ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM blocks WHERE id = $1';
    const { rowCount } = await query(sql, [id]);
    return rowCount > 0;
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
      sql += ` AND project_id = $${values.length + 1}`;
      values.push(filters.project_id);
    }

    if (filters.search) {
      sql += ` AND name ILIKE $${values.length + 1}`;
      values.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY name ASC';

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
   * Count blocks
   * @param {Object} filters - {project_id}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM blocks WHERE 1=1';
    const values = [];

    if (filters.project_id) {
      sql += ` AND project_id = $${values.length + 1}`;
      values.push(filters.project_id);
    }

    const { rows } = await query(sql, values);
    return Number(rows[0].total);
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
    const sql = `
      SELECT b.* FROM blocks b WHERE b.name ILIKE $1
      AND EXISTS (SELECT 1 FROM project_links WHERE project_id = b.project_id) ORDER BY b.name
    `;
    const { rows } = await query(sql, [term]);
    return rows;
  }
}

module.exports = BlockModel;
