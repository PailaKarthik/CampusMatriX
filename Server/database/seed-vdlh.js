/* Seed realistic CSE timetables for Vamsadhara block rooms VDLH-1..VDLH-4.
 * Usage:  DATABASE_URL=... node database/seed-vdlh.js
 * Finds the block named like %vamsadhara%, ensures 4 Classroom rooms exist
 * (creating floor/rooms if needed), marks them CSE, then replaces each
 * room's weekly grid with a deterministic random timetable (Mon–Sat).
 */
const { Client } = require('pg');
const { connectionOptions } = require('../src/config/db');

const PERIOD_COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#14b8d4', '#ef4444', '#ec4899', '#22c55e'];
const SUBJECTS = [
  { subject: 'Data Structures', lecturer: 'Dr. A. Sharma' },
  { subject: 'Operating Systems', lecturer: 'Prof. K. Rao' },
  { subject: 'DBMS', lecturer: 'Dr. S. Patel' },
  { subject: 'Computer Networks', lecturer: 'Prof. M. Iyer' },
  { subject: 'Machine Learning', lecturer: 'Dr. R. Verma' },
  { subject: 'Web Technologies', lecturer: 'Prof. L. Das' },
  { subject: 'Compiler Design', lecturer: 'Dr. N. Gupta' },
  { subject: 'Cloud Computing', lecturer: 'Prof. V. Nair' },
];
const BATCHES = ['E3', '3rd year CSE', '3rd CSE', 'CSE 3rd year'];
const STARTS = ['09:00:00', '10:00:00', '11:15:00', '12:15:00', '14:00:00', '15:00:00'];
const ENDS = ['10:00:00', '11:00:00', '12:15:00', '13:15:00', '15:00:00', '16:00:00'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pick(list, rand) { return list[Math.floor(rand() * list.length)]; }

// Deterministic PRNG so re-runs produce the same grid.
function mulberry32(seed) {
  let value = seed;
  return () => {
    value |= 0; value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const client = new Client(connectionOptions({ direct: true }));
  await client.connect();
  try {
    const { rows: blocks } = await client.query(
      `SELECT b.*, p.title AS project FROM blocks b JOIN projects p ON p.id = b.project_id
       WHERE LOWER(b.name) LIKE '%vamsadhara%' ORDER BY b.id LIMIT 5`
    );
    if (!blocks.length) {
      console.log('No block matching %vamsadhara% found. Blocks present:');
      const { rows } = await client.query('SELECT id, name FROM blocks ORDER BY id LIMIT 30');
      rows.forEach((r) => console.log(`  #${r.id} ${r.name}`));
      return;
    }
    for (const block of blocks) {
      console.log(`Seeding block #${block.id} "${block.name}" (${block.project})`);
      let { rows: floors } = await client.query('SELECT * FROM floors WHERE block_id = $1 ORDER BY floor_number, id', [block.id]);
      if (!floors.length) {
        const { rows } = await client.query('INSERT INTO floors (block_id, floor_number) VALUES ($1, 0) RETURNING *', [block.id]);
        floors = rows;
        console.log('  created ground floor');
      }
      const floor = floors[0];
      for (let n = 1; n <= 4; n += 1) {
        const name = `VDLH-${n}`;
        let { rows } = await client.query('SELECT * FROM rooms WHERE floor_id = $1 AND LOWER(name) = LOWER($2)', [floor.id, name]);
        let room = rows[0];
        if (!room) {
          const grid = { x: 40 + ((n - 1) % 2) * 220, y: 40 + Math.floor((n - 1) / 2) * 170, w: 190, h: 140 };
          const inserted = await client.query(
            `INSERT INTO rooms (floor_id, name, room_type, branch, x, y, width, height, capacity, created_at)
             VALUES ($1,$2,'Classroom','CSE',$3,$4,$5,$6,60,NOW()) RETURNING *`,
            [floor.id, name, grid.x, grid.y, grid.w, grid.h]
          );
          room = inserted.rows[0];
          console.log(`  created room ${name} (#${room.id})`);
        } else {
          await client.query(`UPDATE rooms SET room_type='Classroom', branch='CSE' WHERE id=$1`, [room.id]);
          console.log(`  room ${name} (#${room.id}) marked CSE Classroom`);
        }
        const rand = mulberry32(room.id * 97 + 13);
        await client.query('DELETE FROM timetables WHERE room_id = $1', [room.id]);
        const hasColor = await client.query(
          `SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='timetables' AND column_name='color' LIMIT 1`
        ).then((r) => r.rowCount > 0).catch(() => false);
        for (const day of DAYS) {
          const shuffled = [...SUBJECTS].sort(() => rand() - 0.5).slice(0, 6);
          for (let p = 0; p < 6; p += 1) {
            const entry = shuffled[p];
            const batch = p % 2 === 0 ? BATCHES[n % BATCHES.length] : BATCHES[(n + p) % BATCHES.length];
            const color = PERIOD_COLORS[(p + n) % PERIOD_COLORS.length];
            if (hasColor) {
              await client.query(
                `INSERT INTO timetables (room_id, day, start_time, end_time, subject, lecturer, batch, color, created_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
                [room.id, day, STARTS[p], ENDS[p], entry.subject, entry.lecturer, batch, color]
              );
            } else {
              await client.query(
                `INSERT INTO timetables (room_id, day, start_time, end_time, subject, lecturer, batch, created_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
                [room.id, day, STARTS[p], ENDS[p], entry.subject, entry.lecturer, batch]
              );
            }
          }
        }
        console.log(`  timetable replaced: 6 periods x 6 days for ${name}`);
      }
    }
    console.log('Done.');
  } finally {
    await client.end();
  }
}

main().catch((error) => { console.error('Seed failed:', error.message); process.exitCode = 1; });
