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
      notes,
    } = timetableData;

    const sql = `
      INSERT INTO timetables 
      (room_id, day, start_time, end_time, subject, lecturer, batch, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `;

    const [result] = await query(sql, [
      room_id,
      day,
      start_time,
      end_time,
      subject,
      lecturer,
      batch,
      notes,
    ]);

    return result.insertId;
  }

  /**
   * Get timetable by ID
   * @param {number} id - Timetable ID
   * @returns {Promise<Object>} Timetable object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM timetables WHERE id = ?';
    const [rows] = await query(sql, [id]);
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

    const fields = ['day', 'start_time', 'end_time', 'subject', 'lecturer', 'batch', 'notes'];
    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE timetables SET ${updates.join(', ')} WHERE id = ?`;
    const [result] = await query(sql, values);

    return result.affectedRows > 0;
  }

  /**
   * Delete timetable
   * @param {number} id - Timetable ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM timetables WHERE id = ?';
    const [result] = await query(sql, [id]);
    return result.affectedRows > 0;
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
      sql += ' AND room_id = ?';
      values.push(filters.room_id);
    }

    if (filters.day) {
      sql += ' AND day = ?';
      values.push(filters.day);
    }

    if (filters.search) {
      sql += ' AND subject LIKE ?';
      values.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY day ASC, start_time ASC';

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
   * Count timetables
   * @param {Object} filters - {room_id, day}
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM timetables WHERE 1=1';
    const values = [];

    if (filters.room_id) {
      sql += ' AND room_id = ?';
      values.push(filters.room_id);
    }

    if (filters.day) {
      sql += ' AND day = ?';
      values.push(filters.day);
    }

    const [rows] = await query(sql, values);
    return rows[0].total;
  }

  /**
   * Find timetables by room and day
   * @param {number} roomId - Room ID
   * @param {string} day - Day of week
   * @returns {Promise<Array>} Array of timetables
   */
  static async findByRoomAndDay(roomId, day) {
    const sql = 'SELECT * FROM timetables WHERE room_id = ? AND day = ? ORDER BY start_time ASC';
    const [rows] = await query(sql, [roomId, day]);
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
      WHERE room_id = ? 
      ORDER BY FIELD(day, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'),
               start_time ASC
    `;
    const [rows] = await query(sql, [roomId]);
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
}

module.exports = TimetableModel;
