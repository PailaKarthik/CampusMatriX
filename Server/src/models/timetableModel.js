const { query } = require('../config/db');

const toDayName = (dateOrDay) => {
  if (!dateOrDay || typeof dateOrDay !== 'string') {
    return null;
  }

  // Already a day label
  if (/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/i.test(dateOrDay)) {
    const normalized = dateOrDay.toLowerCase();
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }

  // ISO date or date-like string
  const date = new Date(dateOrDay);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
};

class TimetableModel {
  /**
   * Create a new timetable entry
   * @param {Object} timetableData - Timetable data
   * @returns {Promise<number>} Timetable ID
   */
  static async create(timetableData) {
    const {
      room_id,
      day,
      start_time,
      end_time,
      subject,
      lecturer,
      batch,
      color,
      notes,
    } = timetableData;

    const sql = `
      INSERT INTO timetables
      (room_id, day, start_time, end_time, subject, lecturer, batch, color, notes, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
      RETURNING id
    `;

    const { rows: [created] } = await query(sql, [
      room_id,
      day,
      start_time,
      end_time,
      subject,
      lecturer,
      batch,
      color ?? null,
      notes,
    ]);
    return created.id;
  }

  /**
   * Get timetable by ID
   * @param {number} id - Timetable ID
   * @returns {Promise<Object>} Timetable object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM timetables WHERE id = $1';
    const { rows } = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Update timetable
   * @param {number} id - Timetable ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<boolean>} True if updated
   */
  static async update(id, updateData) {
    const updates = [];
    const values = [];

    const fields = ['day', 'start_time', 'end_time', 'subject', 'lecturer', 'batch', 'color', 'notes'];
    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates.push(`${field} = $${values.length + 1}`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE timetables SET ${updates.join(', ')} WHERE id = $${values.length}`;
    const { rowCount } = await query(sql, values);

    return rowCount > 0;
  }

  /**
   * Delete timetable
   * @param {number} id - Timetable ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM timetables WHERE id = $1';
    const { rowCount } = await query(sql, [id]);
    return rowCount > 0;
  }

  /**
   * List timetables with filtering
   * @param {Object} filters - {room_id, day, limit, offset, search}
   * @returns {Promise<Array>} Array of timetables
   */
  static async list(filters = {}) {
    let sql = 'SELECT * FROM timetables WHERE 1=1';
    const values = [];

    if (filters.room_id) {
      sql += ` AND room_id = $${values.length + 1}`;
      values.push(filters.room_id);
    }

    if (filters.day) {
      sql += ` AND LOWER(day) = LOWER($${values.length + 1})`;
      values.push(filters.day);
    }

    if (filters.search) {
      sql += ` AND subject ILIKE $${values.length + 1}`;
      values.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY day ASC, start_time ASC';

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
   * Count timetables
   * @param {Object} filters - {room_id, day}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM timetables WHERE 1=1';
    const values = [];

    if (filters.room_id) {
      sql += ` AND room_id = $${values.length + 1}`;
      values.push(filters.room_id);
    }

    if (filters.day) {
      sql += ` AND LOWER(day) = LOWER($${values.length + 1})`;
      values.push(filters.day);
    }

    const { rows } = await query(sql, values);
    return Number(rows[0].total);
  }

  /**
   * Find timetables by room and day
   * @param {number} roomId - Room ID
   * @param {string} day - Day of week
   * @returns {Promise<Array>} Array of timetables
   */
  static async findByRoomAndDay(roomId, day) {
    const sql = 'SELECT * FROM timetables WHERE room_id = $1 AND LOWER(day) = LOWER($2) ORDER BY start_time ASC';
    const { rows } = await query(sql, [roomId, day]);
    return rows;
  }

  /**
   * Get timetable for a room schedule
   * @param {number} roomId - Room ID
   * @returns {Promise<Array>} Room schedule for entire week
   */
  static async getRoomSchedule(roomId) {
    const sql = `
      SELECT * FROM timetables
      WHERE room_id = $1
      ORDER BY COALESCE(array_position(ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], LOWER(day)), 0),
               start_time ASC
    `;
    const { rows } = await query(sql, [roomId]);
    return rows;
  }

  /**
   * Compatibility method aliases used by controller
   */
  static async findAll() {
    return this.list();
  }

  static async findById(id) {
    return this.getById(id);
  }

  static async findByRoomId(roomId) {
    return this.list({ room_id: roomId });
  }

  static async findByDate(dateOrDay) {
    const day = toDayName(dateOrDay);
    if (!day) {
      return [];
    }
    return this.list({ day });
  }

  static async findByRoomAndDate(roomId, dateOrDay) {
    const day = toDayName(dateOrDay);
    if (!day) {
      return [];
    }
    return this.list({ room_id: roomId, day });
  }

  static async findByRoomAndDateRange(roomId, startDate, endDate) {
    // Schema stores weekday labels (not calendar dates), so return the room schedule.
    return this.getRoomSchedule(roomId);
  }

  /**
   * Replace a room's whole weekly grid in one transaction.
   * @param {number} roomId
   * @param {Array} slots - validated slot objects
   * @returns {Promise<Array>} inserted rows
   */
  static async replaceRoomSchedule(roomId, slots = []) {
    const { transaction } = require('../config/db');
    return transaction(async (client) => {
      await client.query('DELETE FROM timetables WHERE room_id = $1', [roomId]);
      if (!slots.length) return [];
      const hasColor = await client.query(
        `SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='timetables' AND column_name='color' LIMIT 1`
      ).then((r) => r.rowCount > 0).catch(() => true);
      const rows = [];
      for (const slot of slots) {
        const cols = ['room_id', 'day', 'start_time', 'end_time', 'subject', 'lecturer', 'batch', 'notes'];
        const vals = [roomId, slot.day, slot.start_time, slot.end_time, slot.subject ?? null, slot.lecturer ?? null, slot.batch ?? null, slot.notes ?? null];
        if (hasColor) { cols.push('color'); vals.push(slot.color ?? null); }
        const placeholders = vals.map((_, i) => `$${i + 1}`);
        const { rows: [row] } = await client.query(
          `INSERT INTO timetables (${cols.join(', ')}, created_at) VALUES (${placeholders.join(', ')}, NOW()) RETURNING *`,
          vals
        );
        rows.push(row);
      }
      return rows;
    });
  }
}

module.exports = TimetableModel;
