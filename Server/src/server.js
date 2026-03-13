/**
 * Server Entry Point
 * Loads environment variables, connects to database, and starts Express server
 */

const app = require('./app');
const { checkConnection, pool } = require('./config/db');
const { config } = require('./config/env');

// Configuration
const PORT = config.PORT;
const HOST = config.HOST;
const NODE_ENV = config.NODE_ENV;

/**
 * Connect to database
 * Tests the connection pool and verifies database is accessible
 */
async function connectDatabase() {
  try {
    console.log('🔌 Connecting to database...');

    await checkConnection();
    console.log('✅ Database connection successful');
    console.log(`   Host: ${config.DB_HOST}`);
    console.log(`   Port: ${config.DB_PORT}`);
    console.log(`   Database: ${config.DB_NAME}`);
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    if (NODE_ENV === 'production') {
      throw error; // Exit in production
    } else {
      console.warn('⚠️  Continuing in development mode without database...');
      return false;
    }
  }
}

/**
 * Start Express server
 */
function startServer() {
  const server = app.listen(PORT, HOST, () => { 
    console.log(`🚀 Server running in ${NODE_ENV} mode at http://${HOST}:${PORT}`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} is already in use. Set a different PORT value and retry.`);
    } else if (error.code === 'EACCES') {
      console.error(`❌ Insufficient privileges to bind on ${HOST}:${PORT}.`);
    } else {
      console.error('❌ Server startup error:', error.message);
    }
    process.exit(1);
  });

  return server;
}

/**
 * Initialize Application
 * Call this after everything is configured
 */
async function initialize() {
  let server;
  let shuttingDown = false;

  try {
    // Connect to database
    const dbConnected = await connectDatabase();

    // Start server
    server = startServer();

    if (!dbConnected) {
      console.warn('⚠️  Some database-backed endpoints may return 503 until the database is reachable.');
    }

    // Handle graceful shutdown
    const gracefulShutdown = async (signal = 'unknown', exitCode = 0) => {
      if (shuttingDown) {
        return;
      }

      shuttingDown = true;
      console.log(`\n⏹️  Received ${signal}. Shutting down server...`);

      const forceExitTimer = setTimeout(() => {
        console.error('❌ Graceful shutdown timed out. Forcing process exit.');
        process.exit(1);
      }, config.GRACEFUL_SHUTDOWN_TIMEOUT_MS);

      forceExitTimer.unref();

      if (server) {
        await new Promise((resolve) => {
          server.close(() => {
            console.log('✅ HTTP server closed');
            resolve();
          });
        });
      }

      try {
        await pool.end();
        console.log('✅ Database pool closed');
      } catch (error) {
        console.warn('⚠️  Failed to close database pool cleanly:', error.message);
      }

      clearTimeout(forceExitTimer);
      process.exit(exitCode);
    };

    // Handle termination signals
    process.on('SIGTERM', () => {
      gracefulShutdown('SIGTERM', 0);
    });
    process.on('SIGINT', () => {
      gracefulShutdown('SIGINT', 0);
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (err) => {
      console.error('❌ Uncaught Exception:', err);
      gracefulShutdown('uncaughtException', 1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
      gracefulShutdown('unhandledRejection', 1);
    });

  } catch (error) {
    console.error('❌ Failed to initialize server:', error.message);
    process.exit(1);
  }
}

// Start the application
initialize();

module.exports = app;
