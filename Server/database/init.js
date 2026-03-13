/**
 * Database Initialization Script
 * Executes schema-clean.sql to create all required tables (without problematic COMMENT syntax)
 * 
 * Usage: node database/init.js
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { config } = require('../src/config/env');

async function initializeDatabase() {
  let connection;
  
  try {
    console.log('\n╔══════════════════════════════════════════╗');
    console.log('║  Database Initialization                  ║');
    console.log('╚══════════════════════════════════════════╝\n');

    // Create connection (without specifying database first)
    console.log('🔌 Connecting to MySQL server...');
    connection = await mysql.createConnection({
      host: config.DB_HOST,
      user: config.DB_USER,
      password: config.DB_PASSWORD,
      port: config.DB_PORT,
      multipleStatements: true,
    });
    console.log('✅ Connected to MySQL server\n');

    // Create database if it doesn't exist
    console.log(`📦 Creating database "${config.DB_NAME}" if it doesn't exist...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${config.DB_NAME}`);
    console.log(`✅ Database "${config.DB_NAME}" ready\n`);

    // Select the database
    await connection.changeUser({ database: config.DB_NAME });

    // Read and execute schema.sql
    const schemaPath = path.join(__dirname, 'schema-clean.sql');
    console.log(`📖 Reading schema from: ${schemaPath}`);
    
    if (!fs.existsSync(schemaPath)) {
      throw new Error(`Schema file not found: ${schemaPath}`);
    }

    const schema = fs.readFileSync(schemaPath, 'utf8');
    console.log('✅ Schema file loaded\n');

    // Execute schema (split by ; and filter empty statements)
    console.log('🛠️  Creating tables...');
    
    // Split by semicolon and clean up
    const statements = schema
      .split(';')
      .map(stmt => {
        // Remove only leading comments (lines that start with --)
        return stmt
          .split('\n')
          .filter(line => !line.trim().startsWith('--'))
          .join('\n')
          .trim();
      })
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));

    console.log(`Found ${statements.length} SQL statements to execute\n`);

    let createdCount = 0;
    let errorCount = 0;
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      try {
        await connection.query(statement);
        createdCount++;
      } catch (error) {
        // Ignore "already exists" errors
        if (error.message.includes('already exists')) {
          createdCount++;
        } else {
          errorCount++;
          console.warn(`⚠️  Error in statement ${i + 1}: ${error.message}`);
        }
      }
    }
    console.log(`✅ Successfully executed ${createdCount} statements (${errorCount} skipped)\n`);

    // Backward-compatible migration for older databases.
    await connection.query(`
      ALTER TABLE rooms
      ADD COLUMN IF NOT EXISTS time_table TEXT AFTER branch
    `);
    console.log('✅ Ensured rooms.time_table column exists\n');

    await connection.query(`
      ALTER TABLE blocks
      ADD COLUMN IF NOT EXISTS shape VARCHAR(30) DEFAULT 'rectangle' AFTER type
    `);
    console.log('✅ Ensured blocks.shape column exists\n');

    // Verify tables
    console.log('📊 Verifying tables...');
    const [tables] = await connection.query('SHOW TABLES');
    const tableNames = tables.map(t => Object.values(t)[0]);
    
    const expectedTables = ['users', 'projects', 'project_links', 'blocks', 'floors', 'rooms', 'timetables'];
    const createdTables = expectedTables.filter(t => tableNames.includes(t));
    
    console.log(`✅ Found ${createdTables.length}/${expectedTables.length} tables:`);
    createdTables.forEach(t => console.log(`   ✓ ${t}`));
    
    const missingTables = expectedTables.filter(t => !tableNames.includes(t));
    if (missingTables.length > 0) {
      console.warn(`⚠️  Missing tables:`, missingTables);
    }

    console.log('\n╔══════════════════════════════════════════╗');
    console.log('║  ✅ Database initialized successfully!  ║');
    console.log('╚══════════════════════════════════════════╝\n');

  } catch (error) {
    console.error('\n❌ Database initialization failed:');
    console.error(error.message);
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('❌ Check your DATABASE_URL credentials in .env file');
    } else if (error.code === 'ENOTFOUND') {
      console.error('❌ Cannot reach database host. Check your connection details.');
    }
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Run initialization
initializeDatabase();
