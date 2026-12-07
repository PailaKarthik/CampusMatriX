/**
 * Express Application Setup
 * Configure Express with middleware and routes
 */

const express = require('express');
const { randomUUID } = require('crypto');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const hpp = require('hpp');
const rateLimit = require('express-rate-limit');
const { config } = require('./config/env');
const { checkConnection } = require('./config/db');

// Import middlewares
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { authenticate, creatorOnly } = require('./middleware/authMiddleware');

// Import routes
const publicRoutes = require('./routes/publicRoutes');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const projectRoutes = require('./routes/projectRoutes');
const blockRoutes = require('./routes/blockRoutes');
const floorRoutes = require('./routes/floorRoutes');
const roomRoutes = require('./routes/roomRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const searchRoutes = require('./routes/searchRoutes');
const storageRoutes = require('./routes/storageRoutes');
const assistantRoutes = require('./routes/assistantRoutes');

const app = express();
const isTest = config.NODE_ENV === 'test';

app.disable('x-powered-by');

if (config.TRUST_PROXY || config.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// ============================================
// MIDDLEWARE SETUP
// ============================================

// Correlate every request and response with a request id.
app.use((req, res, next) => {
  const incomingRequestId = req.headers['x-request-id'];
  const requestId =
    typeof incomingRequestId === 'string' && incomingRequestId.trim().length > 0
      ? incomingRequestId.trim()
      : randomUUID();

  req.requestId = requestId;
  res.setHeader('x-request-id', requestId);
  next();
});

// Security middleware
app.use(helmet());
app.use(hpp());
app.use(compression());

// CORS middleware
const corsOriginConfig = config.CORS_ORIGIN;
const wildcardToRegex = (pattern) => {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\*/g, '.*')}$`);
};

const corsOriginMatchers = Array.isArray(corsOriginConfig)
  ? corsOriginConfig.map((originPattern) => ({
      pattern: originPattern,
      regex: originPattern.includes('*') ? wildcardToRegex(originPattern) : null,
    }))
  : [];

const corsOptions = {
  origin(origin, callback) {
    if (!origin || corsOriginConfig === '*') {
      return callback(null, true);
    }

    const isAllowed = corsOriginMatchers.some(({ pattern, regex }) => {
      if (regex) {
        return regex.test(origin);
      }
      return pattern === origin;
    });

    if (isAllowed) {
      return callback(null, true);
    }

    const error = new Error('Origin not allowed by CORS policy');
    error.status = 403;
    return callback(error);
  },
  credentials: config.CORS_ALLOW_CREDENTIALS,
  methods: config.CORS_METHODS,
  allowedHeaders: config.CORS_ALLOWED_HEADERS.length > 0 ? config.CORS_ALLOWED_HEADERS : undefined,
  exposedHeaders: config.CORS_EXPOSED_HEADERS.length > 0 ? config.CORS_EXPOSED_HEADERS : undefined,
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Generic API rate limiting
if (!isTest) {
  app.use(
    '/api',
    rateLimit({
      windowMs: config.RATE_LIMIT_WINDOW_MS,
      max: config.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: 'Too many requests, please try again later.',
      },
    })
  );

  // Stricter limiter for authentication routes
  const authRateLimiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max: config.AUTH_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many authentication attempts, please try again later.',
    },
  });

  app.use('/api/auth/login', authRateLimiter);
  app.use('/api/auth/register', authRateLimiter);
  app.use('/api/auth/login-admin', authRateLimiter);
  app.use('/api/auth/register-admin', authRateLimiter);
}

// Logging middleware
app.use(
  morgan(config.NODE_ENV === 'production' ? 'combined' : 'dev', {
    skip: () => isTest,
  })
);

// Request parsing middleware
app.use(express.json({ limit: config.BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: config.BODY_LIMIT }));

// ============================================
// ROUTES SETUP
// ============================================

// Public routes
app.use('/api/public', publicRoutes);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/projects', authenticate, creatorOnly, projectRoutes);
app.use('/api/blocks', authenticate, creatorOnly, blockRoutes);
app.use('/api/floors', authenticate, creatorOnly, floorRoutes);
app.use('/api/rooms', authenticate, creatorOnly, roomRoutes);
app.use('/api/timetables', timetableRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/storage', storageRoutes);

// Ask-campus assistant: public but share-token scoped; strict per-IP budget
// so one viewer can't burn through the Gemini free tier.
if (!isTest) {
  app.use('/api/assistant', rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many assistant questions — try again in a bit.' },
  }));
}
app.use('/api/assistant', assistantRoutes);

// Liveness probe (app process is alive)
app.get('/health/live', (req, res) => {
  res.status(200).json({
    status: 'alive',
    timestamp: new Date().toISOString(),
  });
});

// Readiness probe (dependencies are reachable)
app.get('/health/ready', async (req, res) => {
  let database = 'unavailable';

  try {
    await checkConnection();
    database = 'connected';
  } catch (error) {
    database = 'unavailable';
  }

  const isReady = database === 'connected' || config.NODE_ENV !== 'production';

  res.status(isReady ? 200 : 503).json({
    status: isReady ? 'ready' : 'not ready',
    database,
    environment: config.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// Legacy route for backward compatibility
app.get('/health', async (req, res) => {
  let database = 'unavailable';

  try {
    await checkConnection();
    database = 'connected';
  } catch (error) {
    database = 'unavailable';
  }

  res.status(200).json({
    status: 'Server is running',
    database,
    timestamp: new Date().toISOString(),
  });
});

// ============================================
// ERROR HANDLING MIDDLEWARE
// ============================================

// 404 handler - must be before error handler
app.use(notFoundHandler);

// Global error handler - must be last
app.use(errorHandler);

module.exports = app;
