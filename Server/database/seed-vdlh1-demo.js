/* Demo 8-period timetable for VDLH-1 (Mon-Sat).
 * Usage:  DATABASE_URL=... node database/seed-vdlh1-demo.js
 */
const { Client } = require('pg');
const { connectionOptions } = require('../src/config/db');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// 8-period template: start 09:00, 50 min each, 60 min lunch after period 4.
const TIMES = [
  ['09:00:00', '09:50:00'],
  ['09:50:00', '10:40:00'],
  ['10:40:00', '11:30:00'],
  ['11:30:00', '12:20:00'],
  ['13:20:00', '14:10:00'],
  ['14:10:00', '15:00:00'],
  ['15:00:00', '15:50:00'],
  ['15:50:00', '16:40:00'],
];

const GRID = {
  Monday: [
    ['Data Structures', 'Dr. A. Sharma', 'E3', '#3b82f6', 'Unit 3 - Trees'],
    ['Operating Systems', 'Prof. K. Rao', 'E3', '#10b981', 'CPU scheduling'],
    ['DBMS', 'Dr. S. Patel', 'E3', '#8b5cf6', 'SQL joins lab prep'],
    ['Computer Networks', 'Prof. M. Iyer', 'E3', '#f59e0b', 'TCP/IP basics'],
    ['Machine Learning', 'Dr. R. Verma', 'E3', '#14b8d4', 'Regression'],
    ['Web Technologies', 'Prof. L. Das', 'E3', '#ef4444', 'React props'],
    ['Compiler Design', 'Dr. N. Gupta', 'E3', '#ec4899', 'Lexical analysis'],
    ['Cloud Computing', 'Prof. V. Nair', 'E3', '#22c55e', 'EC2 intro'],
  ],
  Tuesday: [
    ['DBMS', 'Dr. S. Patel', 'E3', '#8b5cf6', 'Normalization'],
    ['Data Structures', 'Dr. A. Sharma', 'E3', '#3b82f6', 'Graphs BFS/DFS'],
    ['Operating Systems', 'Prof. K. Rao', 'E3', '#10b981', 'Deadlocks'],
    ['Web Technologies', 'Prof. L. Das', 'E3', '#ef4444', 'Hooks lab'],
    ['Computer Networks', 'Prof. M. Iyer', 'E3', '#f59e0b', 'Subnetting'],
    ['Cloud Computing', 'Prof. V. Nair', 'E3', '#22c55e', 'S3 buckets'],
    ['Machine Learning', 'Dr. R. Verma', 'E3', '#14b8d4', 'Classification'],
    ['Compiler Design', 'Dr. N. Gupta', 'E3', '#ec4899', 'Parsing'],
  ],
  Wednesday: [
    ['Machine Learning', 'Dr. R. Verma', 'E3', '#14b8d4', 'Decision trees'],
    ['DBMS', 'Dr. S. Patel', 'E3', '#8b5cf6', 'Transactions'],
    ['Data Structures', 'Dr. A. Sharma', 'E3', '#3b82f6', 'Hashing'],
    ['Compiler Design', 'Dr. N. Gupta', 'E3', '#ec4899', 'Syntax trees'],
    ['Operating Systems', 'Prof. K. Rao', 'E3', '#10b981', 'Paging'],
    ['Computer Networks', 'Prof. M. Iyer', 'E3', '#f59e0b', 'Routing'],
    ['Web Technologies', 'Prof. L. Das', 'E3', '#ef4444', 'API fetch'],
    ['Cloud Computing', 'Prof. V. Nair', 'E3', '#22c55e', 'Lambda demo'],
  ],
  Thursday: [
    ['Computer Networks', 'Prof. M. Iyer', 'E3', '#f59e0b', 'DNS + DHCP'],
    ['Machine Learning', 'Dr. R. Verma', 'E3', '#14b8d4', 'Clustering'],
    ['Web Technologies', 'Prof. L. Das', 'E3', '#ef4444', 'Forms lab'],
    ['Data Structures', 'Dr. A. Sharma', 'E3', '#3b82f6', 'Heaps'],
    ['DBMS', 'Dr. S. Patel', 'E3', '#8b5cf6', 'Indexing'],
    ['Compiler Design', 'Dr. N. Gupta', 'E3', '#ec4899', 'Codegen'],
    ['Operating Systems', 'Prof. K. Rao', 'E3', '#10b981', 'File systems'],
    ['Cloud Computing', 'Prof. V. Nair', 'E3', '#22c55e', 'VPC basics'],
  ],
  Friday: [
    ['Web Technologies', 'Prof. L. Das', 'E3', '#ef4444', 'Mini project'],
    ['Computer Networks', 'Prof. M. Iyer', 'E3', '#f59e0b', 'Wireless LAN'],
    ['Machine Learning', 'Dr. R. Verma', 'E3', '#14b8d4', 'Neural nets'],
    ['DBMS', 'Dr. S. Patel', 'E3', '#8b5cf6', 'NoSQL intro'],
    ['Data Structures', 'Dr. A. Sharma', 'E3', '#3b82f6', 'DP - knapsack'],
    ['Operating Systems', 'Prof. K. Rao', 'E3', '#10b981', 'Virtualization'],
    ['Cloud Computing', 'Prof. V. Nair', 'E3', '#22c55e', 'Docker 101'],
    ['Compiler Design', 'Dr. N. Gupta', 'E3', '#ec4899', 'Optimization'],
  ],
  Saturday: [
    ['Data Structures', 'Dr. A. Sharma', 'E3', '#3b82f6', 'Revision + quiz'],
    ['DBMS', 'Dr. S. Patel', 'E3', '#8b5cf6', 'Lab - queries'],
    ['Operating Systems', 'Prof. K. Rao', 'E3', '#10b981', 'Lab - shell'],
    ['Web Technologies', 'Prof. L. Das', 'E3', '#ef4444', 'Lab - build'],
    ['Machine Learning', 'Dr. R. Verma', 'E3', '#14b8d4', 'Lab - pandas'],
    ['Computer Networks', 'Prof. M. Iyer', 'E3', '#f59e0b', 'Lab - packet tracer'],
    ['Cloud Computing', 'Prof. V. Nair', 'E3', '#22c55e', 'Doubt clearing'],
    ['Library / Mentor Hour', 'Class Mentor', 'E3', '#6366f1', 'Project mentoring'],
  ],
};

async function main() {
  const client = new Client(connectionOptions({ direct: true }));
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT r.* FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN blocks b ON b.id = f.block_id
       WHERE LOWER(r.name) = 'vdlh-1' ORDER BY r.id LIMIT 5`
    );
    if (!rows.length) {
      console.log('VDLH-1 not found. Run node database/seed-vdlh.js first.');
      return;
    }
    const room = rows[0];
    console.log(`Seeding VDLH-1 (#${room.id}) with 8 periods x 6 days…`);
    await client.query(
      `UPDATE rooms SET room_type='Classroom', branch='CSE' WHERE id=$1`, [room.id]
    );
    await client.query('DELETE FROM timetables WHERE room_id = $1', [room.id]);
    const hasColor = await client.query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='timetables' AND column_name='color' LIMIT 1`
    ).then((r) => r.rowCount > 0).catch(() => false);
    const hasNotes = await client.query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='timetables' AND column_name='notes' LIMIT 1`
    ).then((r) => r.rowCount > 0).catch(() => false);
    for (const day of DAYS) {
      const periods = GRID[day];
      for (let p = 0; p < 8; p += 1) {
        const [subject, lecturer, batch, color, notes] = periods[p];
        const [start, end] = TIMES[p];
        const cols = ['room_id', 'day', 'start_time', 'end_time', 'subject', 'lecturer', 'batch'];
        const vals = [room.id, day, start, end, subject, lecturer, batch];
        if (hasColor) { cols.push('color'); vals.push(color); }
        if (hasNotes) { cols.push('notes'); vals.push(notes); }
        cols.push('created_at');
        const placeholders = vals.map((_, i) => `$${i + 1}`).join(',');
        await client.query(
          `INSERT INTO timetables (${cols.join(',')}) VALUES (${placeholders},NOW())`, vals
        );
      }
    }
    console.log('Done: VDLH-1 now has 48 slots (8 periods x Mon-Sat), batch E3.');
  } finally {
    await client.end();
  }
}

main().catch((error) => { console.error('Seed failed:', error.message); process.exitCode = 1; });
