const dotenv = require('dotenv');

dotenv.config();

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);
const DEFAULT_JWT_SECRET = 'your_super_secret_jwt_key_change_this_in_production';

function parseInteger(value, defaultValue) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }

  const parsed = Number.parseInt(String(value), 10);
  return Number.isInteger(parsed) ? parsed : defaultValue;
}

function parseBoolean(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }

  const normalized = String(value).trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

function normalizeCorsOrigins(value) {
  const raw = value === undefined || value === null ? '*' : String(value).trim();
  if (!raw || raw === '*') {
    return '*';
  }

  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length > 0 ? origins : '*';
}

function normalizeList(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return [];
  }

  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeMethods(value) {
  const methods = normalizeList(value).map((method) => method.toUpperCase());
  if (methods.length > 0) {
    return methods;
  }

  return ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'];
}

/**
 * Parse DATABASE_URL in format: mysql://user:password@host:port/database
 * Falls back to individual DB_* variables if not provided
 */
function parseDatabaseUrl(urlString) {
  if (!urlString) {
    return null;
  }

  try {
    const url = new URL(urlString);
    return {
      host: url.hostname,
      user: url.username || 'root',
      password: decodeURIComponent(url.password || ''),
      database: url.pathname.substring(1), // Remove leading '/'
      port: parseInt(url.port, 10) || 3306,
    };
  } catch (error) {
    console.error('[CONFIG] Invalid DATABASE_URL format:', error.message);
    return null;
  }
}

function isLikelyOriginPattern(value) {
  if (value === '*') {
    return true;
  }

  // Allow wildcard subdomain patterns such as https://*.example.com
  return /^https?:\/\/.+/i.test(value);
}

function validateConfig(config) {
  const errors = [];
  const warnings = [];

  if (!ALLOWED_NODE_ENVS.has(config.NODE_ENV)) {
    errors.push(`NODE_ENV must be one of: ${Array.from(ALLOWED_NODE_ENVS).join(', ')}`);
  }

  if (config.PORT <= 0 || config.PORT > 65535) {
    errors.push('PORT must be between 1 and 65535');
  }

  if (config.DB_PORT <= 0 || config.DB_PORT > 65535) {
    errors.push('DB_PORT must be between 1 and 65535');
  }

  if (config.RATE_LIMIT_WINDOW_MS <= 0) {
    errors.push('RATE_LIMIT_WINDOW_MS must be greater than 0');
  }

  if (config.RATE_LIMIT_MAX <= 0) {
    errors.push('RATE_LIMIT_MAX must be greater than 0');
  }

  if (config.AUTH_RATE_LIMIT_MAX <= 0) {
    errors.push('AUTH_RATE_LIMIT_MAX must be greater than 0');
  }

  if (config.NODE_ENV === 'production') {
    if (!config.JWT_SECRET || config.JWT_SECRET === DEFAULT_JWT_SECRET || config.JWT_SECRET.length < 32) {
      errors.push('JWT_SECRET must be set to a strong non-default value (minimum 32 characters) in production');
    }

    if (config.CORS_ALLOW_CREDENTIALS && config.CORS_ORIGIN === '*') {
      errors.push('CORS_ORIGIN cannot be * when CORS_ALLOW_CREDENTIALS is true in production');
    }

    if (config.CORS_ORIGIN === '*') {
      warnings.push('CORS_ORIGIN is set to * in production. Restrict it to trusted origins.');
    }

    if (!config.DB_PASSWORD) {
      warnings.push('DB_PASSWORD is empty in production. Confirm this is intentional.');
    }

    if (config.ADMIN_EMAILS.length === 0) {
      warnings.push('ADMIN_EMAILS is empty in production. Admin login endpoints will be unavailable.');
    }
  }

  if (Array.isArray(config.CORS_ORIGIN)) {
    const invalidOrigins = config.CORS_ORIGIN.filter((origin) => !isLikelyOriginPattern(origin));
    if (invalidOrigins.length > 0) {
      warnings.push(`Some CORS_ORIGIN entries may be invalid: ${invalidOrigins.join(', ')}`);
    }
  }

  if (errors.length > 0) {
    const error = new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
    error.name = 'ConfigValidationError';
    throw error;
  }

  if (warnings.length > 0) {
    warnings.forEach((warning) => {
      console.warn(`[CONFIG WARNING] ${warning}`);
    });
  }
}

// Parse DATABASE_URL if provided (takes precedence)
const dbUrlConfig = parseDatabaseUrl(process.env.DATABASE_URL);

const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  HOST: process.env.HOST || '0.0.0.0',
  PORT: parseInteger(process.env.PORT, 5000),
  TRUST_PROXY: parseBoolean(process.env.TRUST_PROXY, false),
  APP_VERSION: process.env.APP_VERSION || '1.0.0',

  DB_HOST: dbUrlConfig?.host || process.env.DB_HOST || 'localhost',
  DB_USER: dbUrlConfig?.user || process.env.DB_USER || 'root',
  DB_PASSWORD: dbUrlConfig?.password || process.env.DB_PASSWORD || '',
  DB_NAME: dbUrlConfig?.database || process.env.DB_NAME || 'campus_matrix',
  DB_PORT: dbUrlConfig?.port || parseInteger(process.env.DB_PORT, 3306),
  DB_CONNECTION_LIMIT: parseInteger(process.env.DB_CONNECTION_LIMIT, 10),

  JWT_SECRET: process.env.JWT_SECRET || DEFAULT_JWT_SECRET,
  JWT_EXPIRE: process.env.JWT_EXPIRE || '7d',

  CORS_ORIGIN: normalizeCorsOrigins(process.env.CORS_ORIGIN),
  CORS_ALLOW_CREDENTIALS: parseBoolean(process.env.CORS_ALLOW_CREDENTIALS, true),
  CORS_METHODS: normalizeMethods(process.env.CORS_METHODS),
  CORS_ALLOWED_HEADERS: normalizeList(process.env.CORS_ALLOWED_HEADERS),
  CORS_EXPOSED_HEADERS: normalizeList(process.env.CORS_EXPOSED_HEADERS),
  BODY_LIMIT: process.env.BODY_LIMIT || '10mb',

  ML_SERVICE_URL: process.env.ML_SERVICE_URL || 'http://localhost:5001',
  ML_SERVICE_TIMEOUT: parseInteger(process.env.ML_SERVICE_TIMEOUT, 30000),

  RATE_LIMIT_WINDOW_MS: parseInteger(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  RATE_LIMIT_MAX: parseInteger(process.env.RATE_LIMIT_MAX, 300),
  AUTH_RATE_LIMIT_MAX: parseInteger(process.env.AUTH_RATE_LIMIT_MAX, 50),

  GRACEFUL_SHUTDOWN_TIMEOUT_MS: parseInteger(process.env.GRACEFUL_SHUTDOWN_TIMEOUT_MS, 10000),
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  API_BASE_URL: process.env.API_BASE_URL || '',
  ADMIN_EMAILS: normalizeList(process.env.ADMIN_EMAILS),
};

validateConfig(config);

module.exports = {
  config,
  DEFAULT_JWT_SECRET,
};
