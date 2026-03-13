const { query } = require('../config/db');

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
    } = roomData;

    const sql = `
      INSERT INTO rooms 
      (floor_id, name, room_type, branch, time_table, x, y, width, height, capacity, latitude, longitude, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `;

    const [result] = await query(sql, [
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
    ]);

    return result.insertId;
  }

  /**
   * Get room by ID
   * @param {number} id - Room ID
   * @returns {Promise<Object>} Room object or null
   */
  static async getById(id) {
    const sql = 'SELECT * FROM rooms WHERE id = ?';
    const [rows] = await query(sql, [id]);
    return rows[0] || null;
  }

  /**
   * Update room
   * @param {number} id - Room ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<boolean>} True if updated
   */
  static async update(id, updateData) {
    const updates = [];
    const values = [];

    const fields = ['name', 'room_type', 'branch', 'time_table', 'x', 'y', 'width', 'height', 'capacity', 'latitude', 'longitude'];
    fields.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    });

    if (updates.length === 0) return false;

    values.push(id);
    const sql = `UPDATE rooms SET ${updates.join(', ')} WHERE id = ?`;
    const [result] = await query(sql, values);

    return result.affectedRows > 0;
  }

  /**
   * Delete room
   * @param {number} id - Room ID
   * @returns {Promise<boolean>} True if deleted
   */
  static async delete(id) {
    const sql = 'DELETE FROM rooms WHERE id = ?';
    const [result] = await query(sql, [id]);
    return result.affectedRows > 0;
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
      sql += ' AND floor_id = ?';
      values.push(filters.floor_id);
    }

    if (filters.room_type) {
      sql += ' AND room_type = ?';
      values.push(filters.room_type);
    }

    if (filters.branch) {
      sql += ' AND branch = ?';
      values.push(filters.branch);
    }

    if (filters.capacity) {
      sql += ' AND capacity >= ?';
      values.push(filters.capacity);
    }

    if (filters.search) {
      sql += ' AND name LIKE ?';
      values.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY name ASC';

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
   * Count rooms
   * @param {Object} filters
   * @returns {Promise<number>} Total count
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM rooms WHERE 1=1';
    const values = [];

    if (filters.floor_id) {
      sql += ' AND floor_id = ?';
      values.push(filters.floor_id);
    }

    if (filters.room_type) {
      sql += ' AND room_type = ?';
      values.push(filters.room_type);
    }

    const [rows] = await query(sql, values);
    return rows[0].total;
  }

  /**
   * Find rooms by type
   * @param {string} roomType - Room type
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByType(roomType) {
    const sql = 'SELECT * FROM rooms WHERE room_type = ? ORDER BY name ASC';
    const [rows] = await query(sql, [roomType]);
    return rows;
  }

  /**
   * Find rooms by capacity
   * @param {number} minCapacity - Minimum capacity
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByCapacity(minCapacity) {
    const sql = 'SELECT * FROM rooms WHERE capacity >= ? ORDER BY capacity ASC';
    const [rows] = await query(sql, [minCapacity]);
    return rows;
  }

  /**
   * Find rooms by type and capacity
   * @param {string} roomType - Room type
   * @param {number} minCapacity - Minimum capacity
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByTypeAndCapacity(roomType, minCapacity) {
    const sql =
      'SELECT * FROM rooms WHERE room_type = ? AND capacity >= ? ORDER BY capacity ASC';
    const [rows] = await query(sql, [roomType, minCapacity]);
    return rows;
  }

  /**
   * Find rooms by floor ID
   * @param {number} floorId - Floor ID
   * @returns {Promise<Array>} Array of rooms
   */
  static async findByFloorId(floorId) {
    const sql = 'SELECT * FROM rooms WHERE floor_id = ? ORDER BY name ASC';
    const [rows] = await query(sql, [floorId]);
    return rows;
  }

  /**
   * Find all rooms
   * @returns {Promise<Array>} Array of rooms
   */
  static async findAll() {
    const sql = 'SELECT * FROM rooms ORDER BY name ASC';
    const [rows] = await query(sql);
    return rows;
  }

  /**
   * Search rooms by name, type, or branch
   * @param {string} searchTerm - Search term (with or without % wildcard)
   * @returns {Promise<Array>} Matching rooms
   */
  static async search(searchTerm) {
    if (!searchTerm || typeof searchTerm !== 'string') {
      return [];
    }

    const term = searchTerm.includes('%') ? searchTerm : `%${searchTerm.trim()}%`;
    const sql = `
      SELECT * FROM rooms
      WHERE name LIKE ?
         OR room_type LIKE ?
         OR branch LIKE ?
         OR time_table LIKE ?
      ORDER BY name ASC
    `;
    const [rows] = await query(sql, [term, term, term, term]);
    return rows;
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
      SELECT COUNT(*) as count FROM timetables 
      WHERE room_id = ? AND day = ?
      AND (
        (start_time < ? AND end_time > ?)
        OR (start_time < ? AND end_time > ?)
        OR (start_time >= ? AND end_time <= ?)
      )
    `;

    const [rows] = await query(sql, [roomId, day, endTime, startTime, startTime, endTime, startTime, endTime]);
    return rows[0].count === 0;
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
      SELECT r.*, f.id as floor_id, b.id as block_id,
      (6371 * acos(cos(radians(?)) * cos(radians(r.latitude)) * 
       cos(radians(r.longitude) - radians(?)) + 
       sin(radians(?)) * sin(radians(r.latitude)))) AS distance_km
      FROM rooms r
      JOIN floors f ON r.floor_id = f.id
      JOIN blocks b ON f.block_id = b.id
      WHERE r.latitude IS NOT NULL AND r.longitude IS NOT NULL
      HAVING distance_km <= ?
      ORDER BY distance_km ASC
    `;

    const [rows] = await query(sql, [latitude, longitude, latitude, radiusKm]);
    return rows;
  }
}

module.exports = RoomModel;
