/**
 * Authentication Middleware
 * Verifies JWT token and attaches user info to request
 */

const { verifyToken } = require('../utils/generateToken');
const { formatResponse } = require('../utils/responseFormatter');

/**
 * Verify JWT token from Authorization header
 */
const authenticate = (req, res, next) => {
  try {
    console.log('\n🔐 ══════════════════════════════════════')
    console.log('🔐 [AUTH] Authenticating request')
    console.log('🔐 [AUTH] URL:', req.originalUrl)
    console.log('🔐 [AUTH] Method:', req.method)
    console.log('🔐 [AUTH] All headers keys:', Object.keys(req.headers))
    
    const authHeader = req.headers.authorization;
    console.log('🔐 [AUTH] Authorization header value:', authHeader)

    if (!authHeader) {
      console.warn('🔐 [AUTH] ❌ Authorization header is missing')
      return res
        .status(401)
        .json(formatResponse(false, 'Missing authorization header'));
    }

    if (!authHeader.startsWith('Bearer ')) {
      console.warn('🔐 [AUTH] ❌ Authorization header does not start with Bearer')
      console.log('🔐 [AUTH] Header starts with:', authHeader.substring(0, 20))
      return res
        .status(401)
        .json(formatResponse(false, 'Invalid authorization header format'));
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    console.log('🔐 [AUTH] Token extracted (first 30 chars):', token.substring(0, 30) + '...')
    
    try {
      const decoded = verifyToken(token);
      console.log('🔐 [AUTH] ✅ Token verified successfully')
      console.log('🔐 [AUTH] Decoded user:', decoded)
      console.log('🔐 ══════════════════════════════════════\n')

      req.user = decoded;
      next();
    } catch (tokenError) {
      console.error('🔐 [AUTH] ❌ Token verification failed:', tokenError.message)
      console.log('🔐 ══════════════════════════════════════\n')
      return res.status(401).json(formatResponse(false, 'Invalid or expired token'));
    }
  } catch (error) {
    console.error('🔐 [AUTH] ❌ Authentication error:', error)
    console.log('🔐 ══════════════════════════════════════\n')
    return res.status(401).json(formatResponse(false, 'Authentication error'));
  }
};

/**
 * Optional authentication - doesn't fail if no token
 */
const optionalAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = verifyToken(token);
      req.user = decoded;
    }

    next();
  } catch (error) {
    // Continue without authentication
    next();
  }
};

/**
 * Admin-only route guard
 * Requires authentication + admin role
 */
const adminOnly = (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json(formatResponse(false, 'Authentication required'));
    }

    if (req.user.role !== 'admin') {
      return res.status(403).json(formatResponse(false, 'Admin access required'));
    }

    next();
  } catch (error) {
    return res.status(500).json(formatResponse(false, 'authorization error'));
  }
};

module.exports = {
  authenticate,
  optionalAuth,
  adminOnly,
};
