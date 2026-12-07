const { query } = require('../config/db');

// Newer columns (rotation/curve/color) only exist on databases that ran
// their migrations. Probing once per server process lets writers build
// exact SQL on the first attempt: a failed statement doesn't just cost a
// round trip — Postgres connection pools discard the errored connection,
// so the retry pays a full cold reconnect (seconds on remote databases).
// The cache is safe because migrations only land via `npm run db:init`
// followed by a server restart, which clears it.
let cache = null;

async function presentColumns() {
  if (!cache) {
    const { rows } = await query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND (
         (table_name IN ('blocks', 'rooms') AND column_name IN ('rotation', 'curve', 'color'))
         OR (table_name = 'rooms' AND column_name = 'photo_url')
         OR (table_name = 'timetables' AND column_name = 'color')
       )`
    );
    cache = new Set(rows.map((row) => `${row.table_name}.${row.column_name}`));
  }
  return cache;
}

function clearColumnCache() {
  cache = null;
}

module.exports = { presentColumns, clearColumnCache };
