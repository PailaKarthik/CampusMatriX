const { query } = require('../config/db');
const { presentColumns, clearColumnCache } = require('../utils/columns');

const isUndefinedColumn = (error) => error?.code === '42703' || /column .* does not exist/i.test(error?.message || '');
const mentions = (error, name) => {
  const message = String(error?.message || '');
  return /does not exist/i.test(message) && message.toLowerCase().includes(String(name).toLowerCase());
};

const publishedRooms = `
  SELECT r.* FROM rooms r JOIN floors f ON f.id = r.floor_id
  JOIN blocks b ON b.id = f.block_id
  WHERE EXISTS (SELECT 1 FROM project_links WHERE project_id = b.project_id)
`;
const pixelFields = new Set(['x', 'y', 'width', 'height']);

class RoomModel {
  /**
   * Create a new room
   * @param {Object} roomData - Room data
   * @returns {Promise<number>} Room ID
   */
  static async create(roomData) {
    const {
      floor_id,
      name,
      room_type,
      branch,
      time_table,
      x,
      y,
      width,
      height,
      capacity,
      latitude,
      longitude,
      rotation,
      color,
      photo_url,
    } = roomData;

    // Build exact SQL for the columns this database has (probed once per
    // process) so creation succeeds on the first attempt.
    let retried = false;
    for (;;) {
      const has = await presentColumns();
      const cols = ['floor_id', 'name', 'room_type', 'branch', 'time_table', 'x', 'y', 'width', 'height', 'capacity', 'latitude', 'longitude'];
      const vals = [floor_id, name, room_type, branch, time_table, x, y, width, height, capacity, latitude, longitude];
      const casts = ['','', '', '', '', '::numeric', '::numeric', '::numeric', '::numeric', '', '', ''];
      if (has.has('rooms.rotation')) { cols.push('rotation'); vals.push(rotation ?? 0); casts.push('::numeric'); }
      if (has.has('rooms.color')) { cols.push('color'); vals.push(color ?? null); casts.push(''); }
      if (has.has('rooms.photo_url')) { cols.push('photo_url'); vals.push(photo_url ?? null); casts.push(''); }
      try {
        const placeholders = vals.map((_, i) => `$${i + 1}${casts[i]}`);
        const { rows: [created] } = await query(
          `INSERT INTO rooms (${[...cols, 'created_at'].join(', ')})
           VALUES (${[...placeholders, 'NOW()'].join(', ')})
           RETURNING id`,
          vals
        );
        return created.id;
      } catch (error) {
        // Safety backstop only: re-probe once if the schema changed under us.
        if (retried || !isUndefinedColumn(error)) throw error;
        retried = true;
        clearColumnCache();
      }
    }
  }

  /**
   * Get room by ID
   * @param {number} id - Room ID
   * @returns {Promise<Object>} Room object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM rooms WHERE id = $1';
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Load a room with its project ownership in ONE query.
   * @param {number} id - Room ID
   * @returns {Promise<Object|null>} Room row plus owner_id
   */
  static async getScope(id) {
    const sql = `SELECT r.*, p.owner_id AS owner_id FROM rooms r
      JOIN floors f ON f.id = r.floor_id JOIN blocks b ON b.id = f.block_id
      JOIN projects p ON p.id = b.project_id WHERE r.id = $1`;
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Update room
   * @param {number} id - Room ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<Object|null>} The updated room
   */
  static async update(id, updateData) {
    const pending = new Map();
    const fields = ['name', 'room_type', 'branch', 'time_table', 'x', 'y', 'width', 'height', 'capacity', 'latitude', 'longitude', 'rotation', 'color', 'photo_url'];
    fields.forEach((field) => {
      if (updateData[field] !== undefined) pending.set(field, updateData[field]);
    });

    if (pending.size === 0) return null;

    // Pre-strip columns this database doesn't have so the first attempt
    // already succeeds (a failed statement discards a pooled connection).
    const has = await presentColumns();
    for (const col of ['rotation', 'color', 'photo_url']) {
      if (pending.has(col) && !has.has(`rooms.${col}`)) pending.delete(col);
    }
    if (pending.size === 0) return null;

    // Backstop loop in case the schema changed under this process.
    for (;;) {
      const updates = [];
      const values = [];
      for (const [field, value] of pending) {
        const typeCast = pixelFields.has(field) ? '::numeric' : '';
        updates.push(`${field} = $${values.length + 1}${typeCast}`);
        values.push(value);
      }
      values.push(id);
      const sql = `UPDATE rooms SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING *`;
      try {
        const { rows: [updated] } = await query(sql, values);
        return updated || null;
      } catch (error) {
        // Databases predating a migration raise 42703 for the missing
        // column — drop just that column and retry so edits never fail
        // because of an unapplied migration.
        if (!isUndefinedColumn(error)) throw error;
        const dropped = ['rotation', 'color', 'photo_url'].find((field) => pending.has(field) && mentions(error, field));
        if (!dropped) throw error;
        pending.delete(dropped);
        if (pending.size === 0) throw error;
      }
    }
  }

  /**
   * Delete room
   * @param {number} id - Room ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM rooms WHERE id = $1';
    const { rowCount } = await query(sql, [id]);
    return rowCount > 0;
  }

  /**
   * List rooms with filtering
   * @param {Object} filters - {floor_id, room_type, branch, capacity, limit, offset, search}
   * @returns {Promise<Array>} Array of rooms
   */
  static async list(filters = {}) {
    let sql = 'SELECT * FROM rooms WHERE 1=1';
    const values = [];

    if (filters.floor_id) {
      sql += ` AND floor_id = $${values.length + 1}`;
      values.push(filters.floor_id);
    }

    if (filters.room_type) {
      sql += ` AND LOWER(room_type) = LOWER($${values.length + 1})`;
      values.push(filters.room_type);
    }

    if (filters.branch) {
      sql += ` AND LOWER(branch) = LOWER($${values.length + 1})`;
      values.push(filters.branch);
    }

    if (filters.capacity) {
      sql += ` AND capacity >= $${values.length + 1}`;
      values.push(filters.capacity);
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
   * Count rooms
   * @param {Object} filters
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM rooms WHERE 1=1';
    const values = [];

    if (filters.floor_id) {
      sql += ` AND floor_id = $${values.length + 1}`;
      values.push(filters.floor_id);
    }

    if (filters.room_type) {
      sql += ` AND LOWER(room_type) = LOWER($${values.length + 1})`;
      values.push(filters.room_type);
    }

    const { rows } = await query(sql, values);
    return Number(rows[0].total);
  }

  /**
   * Find rooms by type
   * @param {string} roomType - Room type
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByType(roomType) {
    const sql = `${publishedRooms} AND LOWER(r.room_type) = LOWER($1) ORDER BY r.name`;
    const { rows } = await query(sql, [roomType]);
    return rows;
  }

  /**
   * Find rooms by capacity
   * @param {number} minCapacity - Minimum capacity
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByCapacity(minCapacity) {
    const sql = `${publishedRooms} AND r.capacity >= $1 ORDER BY r.capacity`;
    const { rows } = await query(sql, [minCapacity]);
    return rows;
  }

  /**
   * Find rooms by type and capacity
   * @param {string} roomType - Room type
   * @param {number} minCapacity - Minimum capacity
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByTypeAndCapacity(roomType, minCapacity) {
    const sql = `${publishedRooms} AND LOWER(r.room_type) = LOWER($1) AND r.capacity >= $2 ORDER BY r.capacity`;
    const { rows } = await query(sql, [roomType, minCapacity]);
    return rows;
  }

  /**
   * Find rooms by floor ID
   * @param {number} floorId - Floor ID
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByFloorId(floorId) {
    const sql = `${publishedRooms} AND r.floor_id = $1 ORDER BY r.name`;
    const { rows } = await query(sql, [floorId]);
    return rows;
  }

  /**
   * Find all rooms
   * @returns {Promise<Array>} Array of rooms
   */
  static async findAll() {
    const sql = `${publishedRooms} ORDER BY r.name`;
    const { rows } = await query(sql);
    return rows;
  }

  /**
   * Search rooms by name, type, branch, timetable, lecturer, batch, or faculty.
   * Matches timetable + faculty rows through EXISTS so a room is found when
   * any of its periods or staff members match (e.g. "3rd year CSE", "Dr Rao").
   * @param {string} searchTerm - Search term (with or without % wildcard)
   * @returns {Promise<Array>} Matching rooms
   */
  static async search(searchTerm) {
    if (!searchTerm || typeof searchTerm !== 'string') {
      return [];
    }

    const term = searchTerm.includes('%') ? searchTerm : `%${searchTerm.trim()}%`;
    const sql = `
      ${publishedRooms}
      AND (
        r.name ILIKE $1 OR r.room_type ILIKE $1 OR r.branch ILIKE $1 OR r.time_table ILIKE $1
        OR EXISTS (SELECT 1 FROM timetables t WHERE t.room_id = r.id
          AND (t.subject ILIKE $1 OR t.lecturer ILIKE $1 OR t.batch ILIKE $1 OR t.notes ILIKE $1))
        OR EXISTS (SELECT 1 FROM room_faculty rf WHERE rf.room_id = r.id
          AND (rf.name ILIKE $1 OR rf.title ILIKE $1 OR rf.department ILIKE $1))
      )
      ORDER BY r.name
    `;
    try {
      const { rows } = await query(sql, [term]);
      return rows;
    } catch (error) {
      // room_faculty may not exist on databases predating migration 009.
      if (/relation .*room_faculty.* does not exist/i.test(error?.message || '')) {
        const fallback = `
          ${publishedRooms}
          AND (r.name ILIKE $1 OR r.room_type ILIKE $1 OR r.branch ILIKE $1 OR r.time_table ILIKE $1
            OR EXISTS (SELECT 1 FROM timetables t WHERE t.room_id = r.id
              AND (t.subject ILIKE $1 OR t.lecturer ILIKE $1 OR t.batch ILIKE $1 OR t.notes ILIKE $1)))
          ORDER BY r.name
        `;
        const { rows } = await query(fallback, [term]);
        return rows;
      }
      throw error;
    }
  }

  /**
   * Check room availability for a time slot
   * @param {number} roomId - Room ID
   * @param {string} day - Day of week
   * @param {string} startTime - Start time (HH:MM:SS)
   * @param {string} endTime - End time (HH:MM:SS)
   * @returns {Promise<boolean>} True if available
   */
  static async checkAvailability(roomId, day, startTime, endTime) {
    const sql = `
      SELECT NOT EXISTS (
        SELECT 1 FROM timetables WHERE room_id = $1 AND LOWER(day) = LOWER($2)
        AND (
          (start_time < $3 AND end_time > $4)
          OR (start_time < $4 AND end_time > $3)
          OR (start_time >= $4 AND end_time <= $3)
        )
      ) AS available
    `;

    const { rows } = await query(sql, [roomId, day, endTime, startTime]);
    return rows[0].available;
  }

  /**
   * Find nearby rooms (GPS)
   * @param {number} latitude - User latitude
   * @param {number} longitude - User longitude
   * @param {number} radiusKm - Search radius in kilometers
   * @returns {Promise<Array>} Array of nearby rooms with distance
   */
  static async findNearby(latitude, longitude, radiusKm = 1) {
    const sql = `
      SELECT * FROM (
        SELECT r.*, b.id AS block_id,
          6371 * acos(LEAST(1, GREATEST(-1,
            cos(radians($1)) * cos(radians(r.latitude)) * cos(radians(r.longitude) - radians($2))
            + sin(radians($1)) * sin(radians(r.latitude))
          ))) AS distance_km
        FROM rooms r
        JOIN floors f ON r.floor_id = f.id
        JOIN blocks b ON f.block_id = b.id
        WHERE r.latitude IS NOT NULL AND r.longitude IS NOT NULL
          AND EXISTS (SELECT 1 FROM project_links WHERE project_id = b.project_id)
      ) AS nearby
      WHERE distance_km <= $3
      ORDER BY distance_km ASC
    `;

    const { rows } = await query(sql, [latitude, longitude, radiusKm]);
    return rows;
  }
}

module.exports = RoomModel;
