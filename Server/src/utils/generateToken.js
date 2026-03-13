/**
 * Token Generation Utility
 * Handles JWT token creation and verification
 */

const jwt = require('jsonwebtoken');
const { config } = require('../config/env');

const JWT_SECRET = config.JWT_SECRET;
const JWT_EXPIRE = config.JWT_EXPIRE;

/**
 * Generate JWT token
 */
const generateToken = (payload) => {
  try {
    console.log('🔑 [TOKEN] Generating token with payload:', payload)
    console.log('🔑 [TOKEN] Using SECRET (first 20 chars):', JWT_SECRET ? JWT_SECRET.substring(0, 20) + '...' : 'NOT SET')
    console.log('🔑 [TOKEN] Using EXPIRY:', JWT_EXPIRE)
    
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRE });
    console.log('🔑 [TOKEN] ✅ Token generated successfully')
    return token;
  } catch (error) {
    console.error('🔑 [TOKEN] ❌ Token generation failed:', error.message);
    throw new Error('Token generation failed: ' + error.message);
  }
};

/**
 * Verify JWT token
 */
const verifyToken = (token) => {
  try {
    console.log('🔑 [TOKEN] Verifying token...')
    console.log('🔑 [TOKEN] Token (first 20 chars):', token.substring(0, 20) + '...')
    console.log('🔑 [TOKEN] Using SECRET (first 20 chars):', JWT_SECRET ? JWT_SECRET.substring(0, 20) + '...' : 'NOT SET')
    
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('🔑 [TOKEN] ✅ Token verified, decoded:', decoded)
    return decoded;
  } catch (error) {
    console.error('🔑 [TOKEN] ❌ Token verification failed:', error.message);
    throw error;
  }
};

/**
 * Decode JWT token without verification
 */
const decodeToken = (token) => {
  try {
    return jwt.decode(token);
  } catch (error) {
    throw new Error('Token decoding failed: ' + error.message);
  }
};

/**
 * Refresh token (generate new token from existing, valid token)
 */
const refreshToken = (oldToken) => {
  try {
    const decoded = verifyToken(oldToken);
    // Remove exp and iat from payload for new token
    const { exp, iat, ...payload } = decoded;
    return generateToken(payload);
  } catch (error) {
    throw new Error('Token refresh failed: ' + error.message);
  }
};

module.exports = {
  generateToken,
  verifyToken,
  decodeToken,
  refreshToken,
};
