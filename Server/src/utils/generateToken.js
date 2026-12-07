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
const generateToken = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRE, algorithm: 'HS256' });

/**
 * Verify JWT token
 */
const verifyToken = (token) => jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });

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
