const UserModel = require('../models/userModel');
const SessionModel = require('../models/sessionModel');
const { accountInput } = require('../utils/accountInput');
const { hashPassword, comparePassword } = require('../utils/password');
const { formatResponse } = require('../utils/responseFormatter');

const profile = ({ id, email, name, college, role, creator_status }) => ({ id, email, name, college, role, creator_status });

async function session(user) {
  return { user: profile(user), token: await SessionModel.create(user) };
}

async function registerAccount(req, res, role) {
  const { name, email, college, password } = accountInput(req.body, { requireUniversity: role === 'creator' });
  try {
    const user = await UserModel.create(
      { name, email, college, password_hash: await hashPassword(password), role },
      { actorId: req.account?.id }
    );
    const data = role === 'creator' ? await session(user) : { user: profile(user) };
    return res.status(201).json(formatResponse(true, 'Account created', data));
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json(formatResponse(false, 'An account already exists for this email'));
    }
    throw error;
  }
}

const register = (req, res) => registerAccount(req, res, 'creator');
const registerAdmin = (req, res) => registerAccount(req, res, 'admin');

async function loginAccount(req, res, requiredRole) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json(formatResponse(false, 'Email and password are required'));
  }
  const user = await UserModel.getByEmail(email.trim().toLowerCase());
  if (!user || Buffer.byteLength(password) > 72 || !(await comparePassword(password, user.password_hash))) {
    return res.status(401).json(formatResponse(false, 'Invalid email or password'));
  }
  if (requiredRole && user.role !== requiredRole) {
    return res.status(403).json(formatResponse(false, 'Administrator access required'));
  }
  return res.json(formatResponse(true, 'Signed in', await session(user)));
}

const login = (req, res) => loginAccount(req, res);
const loginAdmin = (req, res) => loginAccount(req, res, 'admin');
const getProfile = (req, res) => res.json(formatResponse(true, 'Profile retrieved', { user: profile(req.account) }));

async function updateProfile(req, res) {
  const { name, college } = req.body ?? {};
  if ((name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 255))
      || (college !== undefined && (typeof college !== 'string' || college.trim().length > 255))) {
    return res.status(400).json(formatResponse(false, 'Enter a valid name or university of up to 255 characters.'));
  }
  const updated = await UserModel.update(req.account.id, { name: name?.trim(), college: college?.trim() });
  if (!updated) return res.status(400).json(formatResponse(false, 'Provide a name or university to update'));
  const user = await UserModel.getById(req.account.id);
  return res.json(formatResponse(true, 'Profile updated', { user: profile(user) }));
}

async function requestCreator(req, res) {
  const college = typeof req.body?.college === 'string' ? req.body.college.trim() : '';
  if (!college || college.length > 255) {
    return res.status(400).json(formatResponse(false, 'Enter your university name'));
  }
  const account = await UserModel.requestCreator(req.account.id, college);
  if (!account) return res.status(409).json(formatResponse(false, 'This account cannot submit another creator request right now.'));
  return res.json(formatResponse(true, 'Creator access requested', { user: profile(account) }));
}

async function pendingCreators(req, res) {
  return res.json(formatResponse(true, 'Creator requests', await UserModel.listPendingCreators()));
}

async function approvedCreators(req, res) {
  return res.json(formatResponse(true, 'Approved creators', await UserModel.listApprovedCreators()));
}

async function reviewCreator(req, res) {
  const id = Number(req.params.id);
  const { approved } = req.body ?? {};
  if (!Number.isInteger(id) || id < 1 || id > 2147483647 || typeof approved !== 'boolean') {
    return res.status(400).json(formatResponse(false, 'A user ID and approval decision are required'));
  }
  const changed = await UserModel.reviewCreator(id, approved, req.account.id);
  if (!changed) return res.status(409).json(formatResponse(false, 'This account has no pending creator request'));
  return res.json(formatResponse(true, approved ? 'Creator approved' : 'Creator request declined'));
}

async function logout(req, res) {
  await SessionModel.revoke(req.sessionId);
  return res.json(formatResponse(true, 'Signed out'));
}

module.exports = { register, login, registerAdmin, loginAdmin, getProfile, updateProfile, requestCreator, pendingCreators, approvedCreators, reviewCreator, logout };
