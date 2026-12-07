const { verifyToken } = require('../utils/generateToken');
const { formatResponse } = require('../utils/responseFormatter');
const SessionModel = require('../models/sessionModel');

async function authenticate(req, res, next) {
  if (req.account) return next();
  const header = req.get('authorization') || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json(formatResponse(false, 'Sign in to continue'));
  }
  let decoded;
  try {
    decoded = verifyToken(header.slice(7));
    if (!Number.isInteger(decoded?.userId) || decoded.userId < 1 || decoded.userId > 2147483647
      || typeof decoded.sessionId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(decoded.sessionId)) {
      throw new Error('Invalid session claims');
    }
  } catch {
    return res.status(401).json(formatResponse(false, 'Invalid or expired session'));
  }
  try {
    const account = await SessionModel.findAccount(decoded.sessionId, decoded.userId);
    if (!account) return res.status(401).json(formatResponse(false, 'Invalid or expired session'));
    req.account = account;
    req.sessionId = decoded.sessionId;
    req.user = { userId: account.id, email: account.email, role: account.role, creator_status: account.creator_status };
    return next();
  } catch (error) {
    return next(error);
  }
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json(formatResponse(false, 'Administrator access required'));
  }
  return next();
}

function hasCreatorAccess(user) {
  return user?.role === 'creator' && user.creator_status === 'approved';
}

function creatorOnly(req, res, next) {
  if (req.user?.role !== 'creator') return res.status(403).json(formatResponse(false, 'Creator access required'));
  if (!hasCreatorAccess(req.user)) {
    return res.status(403).json(formatResponse(false, 'An administrator must approve creator access'));
  }
  return next();
}

function optionalAuth(req, res, next) {
  if (!req.get('authorization')) return next();
  return authenticate(req, res, next);
}

module.exports = { authenticate, adminOnly, creatorOnly, hasCreatorAccess, optionalAuth };
