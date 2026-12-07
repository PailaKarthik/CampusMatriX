/**
 * Error Handler Middleware
 * Centralizes error handling for all routes
 */

const { formatResponse } = require('../utils/responseFormatter');
const { config } = require('../config/env');

/**
 * Custom Application Error Class
 * For type-safe error handling
 */
class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Validation Error Class
 */
class ValidationError extends AppError {
  constructor(message = 'Validation error') {
    super(message, 400);
    this.name = 'ValidationError';
  }
}

/**
 * Authentication Error Class
 */
class AuthenticationError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401);
    this.name = 'AuthenticationError';
  }
}

/**
 * Authorization Error Class
 */
class AuthorizationError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403);
    this.name = 'AuthorizationError';
  }
}

/**
 * Not Found Error Class
 */
class NotFoundError extends AppError {
  constructor(message = 'Not found') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

/**
 * Conflict Error Class
 */
class ConflictError extends AppError {
  constructor(message = 'Conflict') {
    super(message, 409);
    this.name = 'ConflictError';
  }
}

/**
 * Rate Limit Error Class
 */
class RateLimitError extends AppError {
  constructor(message = 'Too many requests') {
    super(message, 429);
    this.name = 'RateLimitError';
  }
}

/**
 * Global error handler
 * Must be the last middleware registered
 * Handles all types of errors and returns standardized JSON responses
 */
const errorHandler = (err, req, res, next) => {
  const isProduction = config.NODE_ENV === 'production';

  // Determine error status and message
  let status = 500;
  let message = 'Internal server error';
  let details = null;

  // Handle custom AppError types
  if (err instanceof AppError) {
    status = err.status;
    message = err.message;
  }
  // Handle JWT errors
  else if (err.name === 'JsonWebTokenError') {
    status = 401;
    message = 'Invalid or expired token';
  } else if (err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Token expired';
  }
  // Handle Mongoose/Sequelize validation errors
  else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation error';
    if (err.details) {
      details = err.details;
    }
  }
  // Handle PostgreSQL constraint violations
  else if (err.code === '23505') {
    status = 409;
    message = 'Duplicate entry - this record already exists';
  } else if (err.code === '23503') {
    status = 400;
    message = 'Invalid reference - parent record not found';
  } else if (err.code === '23502') {
    status = 400;
    message = 'Missing required fields';
  } else if (err.code === '23514' || err.code === '22001' || err.code === '22003' || err.code === '22P02') {
    status = 400;
    message = 'Invalid field value';
  }
  // Handle syntax/parse errors
  else if (err instanceof SyntaxError || err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid request format';
  }
  // Handle general Node.js errors
  else if (err.code === 'ECONNREFUSED') {
    status = 503;
    message = 'Service temporarily unavailable';
  } else if (err.code === 'ENOTFOUND') {
    status = 503;
    message = 'Service temporarily unavailable';
  } else if (err.code === 'ECONNABORTED') {
    status = 408;
    message = 'Request timeout';
  }
  // Fallback for unknown errors
  else {
    status = err.status || 500;
    message = err.message || 'Internal server error';
  }

  if (isProduction && status >= 500) {
    message = 'Internal server error';
  }

  // Log error details
  logError(err, req, status, message);

  // Build response
  const response = {
    success: false,
    message: message,
    requestId: req.requestId,
  };

  // Include details in development mode
  if (!isProduction) {
    response.error = {
      type: err.name,
      stack: err.stack,
      code: err.code,
      details: details,
    };
  }

  // Include request context in development mode
  if (!isProduction) {
    response.request = {
      method: req.method,
      path: req.path,
      timestamp: new Date().toISOString(),
    };
  }

  // Send response
  res.status(status).json(response);
};

/**
 * 404 Not Found Handler
 * Handles routes that don't match any handler
 */
const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.path}`,
    requestId: req.requestId,
  });
};

/**
 * Async error wrapper
 * Wraps async route handlers to catch errors and pass to error handler
 * Usage: asyncHandler(yourAsyncFunction)
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch((err) => {
    // Pass error to next middleware (error handler)
    next(err);
  });
};

/**
 * Log error details
 * Logs appropriate information based on environment and error type
 */
const logError = (err, req, status, message) => {
  const logData = {
    timestamp: new Date().toISOString(),
    status,
    message,
    errorType: err.name,
    method: req.method,
    path: req.path,
    ip: req.ip,
    requestId: req.requestId,
    userId: req.user?.userId || 'anonymous',
  };

  // Log based on severity
  if (status >= 500) {
    console.error('[SERVER ERROR]', JSON.stringify(logData, null, 2));
    if (config.NODE_ENV === 'development') {
      console.error('Stack:', err.stack);
    }
  } else if (status >= 400) {
    console.warn('[CLIENT ERROR]', JSON.stringify(logData, null, 2));
  } else {
    console.log('[INFO]', JSON.stringify(logData, null, 2));
  }
};

/**
 * Request validation middleware
 * Validates request parameters before processing
 */
const validateRequest = (validationRules) => {
  return (req, res, next) => {
    const errors = {};

    for (const [field, rules] of Object.entries(validationRules)) {
      const value = req.body?.[field] || req.query?.[field] || req.params?.[field];

      for (const rule of rules) {
        const error = rule(value, field);
        if (error) {
          errors[field] = error;
          break;
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    next();
  };
};

/**
 * Safe JSON parse helper
 * Safely parses JSON without throwing
 */
const safeJsonParse = (jsonString, fallback = null) => {
  try {
    return JSON.parse(jsonString);
  } catch (err) {
    console.warn('Failed to parse JSON:', err.message);
    return fallback;
  }
};

module.exports = {
  errorHandler,
  notFoundHandler,
  asyncHandler,
  validateRequest,
  safeJsonParse,
  // Custom error classes
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  logError,
};
