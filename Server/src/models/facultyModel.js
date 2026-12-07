const { query, transaction } = require('../config/db');

/**
 * Staff-room faculty roster. One staff room can list several faculty members;
 * every field is optional except name so partial records never block saves.
 */
class FacultyModel {
  static async tableExists(clientOrQuery = { query }) {
    try {
      const runner = clientOrQuery.query ? clientOrQuery : { query };
      const { rows } = await runner.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='room_faculty' LIMIT 1`
      );
      return rows.length > 0;
    } catch {
      return false;
    }
  }

  static async listByRoom(roomId) {
    if (!(await this.tableExists())) return [];
    const { rows } = await query('SELECT * FROM room_faculty WHERE room_id = $1 ORDER BY name ASC, id ASC', [roomId]);
    return rows;
  }

  static async listByRoomIds(roomIds = []) {
    if (!roomIds.length || !(await this.tableExists())) return new Map();
    const { rows } = await query('SELECT * FROM room_faculty WHERE room_id = ANY($1::integer[]) ORDER BY name ASC, id ASC', [roomIds]);
    const grouped = new Map(roomIds.map((id) => [Number(id), []]));
    for (const row of rows) {
      const key = Number(row.room_id);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(row);
    }
    return grouped;
  }

  static async replaceForRoom(roomId, members = []) {
    return transaction(async (client) => {
      const exists = await client.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='room_faculty' LIMIT 1`
      );
      if (!exists.rowCount) return [];
      await client.query('DELETE FROM room_faculty WHERE room_id = $1', [roomId]);
      const rows = [];
      for (const member of members.slice(0, 50)) {
        const name = String(member.name || '').trim();
        if (!name) continue;
        const { rows: [row] } = await client.query(
          `INSERT INTO room_faculty (room_id, name, title, department, created_at)
           VALUES ($1, $2, $3, $4, NOW()) RETURNING *`,
          [roomId, name.slice(0, 255), String(member.title || '').trim().slice(0, 255) || null,
           String(member.department || '').trim().slice(0, 100) || null]
        );
        rows.push(row);
      }
      return rows;
    });
  }

  static async remove(id) {
    if (!(await this.tableExists())) return false;
    const { rowCount } = await query('DELETE FROM room_faculty WHERE id = $1', [id]);
    return rowCount > 0;
  }
}

module.exports = FacultyModel;
