const { readdir, readFile } = require('node:fs/promises');
const path = require('node:path');
const { Client } = require('pg');
const { connectionOptions } = require('../src/config/db');

async function initializeDatabase() {
  const schema = await readFile(path.join(__dirname, 'schema-clean.sql'), 'utf8');
  const migrationsPath = path.join(__dirname, 'migrations');
  const migrations = (await readdir(migrationsPath)).filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name)).sort();
  const client = new Client(connectionOptions({ direct: true }));

  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('campus_matrix_schema'))");
    await client.query(schema);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    for (const version of migrations) {
      const { rowCount } = await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING', [version]
      );
      if (rowCount) await client.query(await readFile(path.join(migrationsPath, version), 'utf8'));
    }
    await client.query('COMMIT');
    console.log('Campus Matrix database is ready.');
  } finally {
    await client.end();
  }
}

initializeDatabase().catch((error) => {
  console.error('Database initialization failed:', error.message);
  process.exitCode = 1;
});
