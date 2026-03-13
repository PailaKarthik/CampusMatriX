/**
 * Authentication Controller
 * Handles user and admin registration, login, and authentication
 */

const UserModel = require('../models/userModel');
const { config } = require('../config/env');
const { generateToken } = require('../utils/generateToken');
const { hashPassword, comparePassword } = require('../utils/password');
const { formatResponse } = require('../utils/responseFormatter');

const respondWithError = (res, error, fallbackMessage) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

const isAllowedAdminEmail = (email) =>
  config.ADMIN_EMAILS.map((item) => item.toLowerCase()).includes(String(email || '').toLowerCase());

/**
 * POST /api/auth/register
 * Register a new student/user
 */
const register = async (req, res) => {
  try {
    const { email, password, name, college } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json(formatResponse(false, 'Email, password, and name are required'));
    }

    // Check if user exists
    const existingUser = await UserModel.getByEmail(email);
    if (existingUser) {
      return res.status(409).json(formatResponse(false, 'User already exists with this email'));
    }

    // Hash password
    const password_hash = await hashPassword(password);

    // Create user
    const userId = await UserModel.create({
      name,
      email,
      college: college || null,
      password_hash,
    });

    // Get created user
    const user = await UserModel.getById(userId);

    // Generate token
    const token = generateToken({ 
      userId: user.id, 
      email: user.email,
      role: 'student'
    });

    res.status(201).json(
      formatResponse(true, 'User registered successfully', {
        user: { 
          id: user.id, 
          email: user.email, 
          name: user.name,
          college: user.college 
        },
        token,
      })
    );
  } catch (error) {
    console.error('Registration error:', error);
    return respondWithError(res, error, 'Registration failed');
  }
};

/**
 * POST /api/auth/login
 * Login user/student
 */
const login = async (req, res) => {
  try {
    console.log('🔐 [LOGIN] Request received')
    const { email, password } = req.body;
    console.log('🔐 [LOGIN] Email:', email)

    // Validation
    if (!email || !password) {
      return res.status(400).json(formatResponse(false, 'Email and password are required'));
    }

    // Find user
    console.log('🔐 [LOGIN] Looking up user in database...')
    const user = await UserModel.getByEmail(email);
    if (!user) {
      console.warn('🔐 [LOGIN] ❌ User not found:', email)
      return res.status(401).json(formatResponse(false, 'Invalid email or password'));
    }

    console.log('🔐 [LOGIN] ✅ User found:', user.id)

    // Verify password
    console.log('🔐 [LOGIN] Verifying password...')
    const isPasswordValid = await comparePassword(password, user.password_hash);
    if (!isPasswordValid) {
      console.warn('🔐 [LOGIN] ❌ Invalid password')
      return res.status(401).json(formatResponse(false, 'Invalid email or password'));
    }

    console.log('🔐 [LOGIN] ✅ Password valid')

    // Generate token
    console.log('🔐 [LOGIN] Generating JWT token...')
    const token = generateToken({ 
      userId: user.id, 
      email: user.email,
      role: 'student'
    });

    console.log('🔐 [LOGIN] ✅ Login successful, sending token')
    res.status(200).json(
      formatResponse(true, 'Login successful', {
        user: { 
          id: user.id, 
          email: user.email, 
          name: user.name,
          college: user.college 
        },
        token,
      })
    );
  } catch (error) {
    console.error('🔐 [LOGIN] ❌ Error:', error);
    return respondWithError(res, error, 'Login failed');
  }
};

/**
 * POST /api/auth/register-admin
 * Register a new admin user
 * Requires existing admin authentication
 */
const registerAdmin = async (req, res) => {
  try {
    const { email, password, name, college } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json(formatResponse(false, 'Email, password, and name are required'));
    }

    if (!isAllowedAdminEmail(email)) {
      return res.status(403).json(formatResponse(false, 'Email is not authorized for admin access'));
    }

    // Check if user exists
    const existingUser = await UserModel.getByEmail(email);
    if (existingUser) {
      return res.status(409).json(formatResponse(false, 'User already exists with this email'));
    }

    // Hash password
    const password_hash = await hashPassword(password);

    // Create admin user
    const userId = await UserModel.create({
      name,
      email,
      college: college || 'Admin',
      password_hash,
    });

    // Get created user
    const user = await UserModel.getById(userId);

    // Generate token with admin role
    const token = generateToken({ 
      userId: user.id, 
      email: user.email,
      role: 'admin'
    });

    res.status(201).json(
      formatResponse(true, 'Admin registered successfully', {
        user: { 
          id: user.id, 
          email: user.email, 
          name: user.name,
          college: user.college,
          role: 'admin'
        },
        token,
      })
    );
  } catch (error) {
    console.error('Admin registration error:', error);
    return respondWithError(res, error, 'Admin registration failed');
  }
};

/**
 * POST /api/auth/login-admin
 * Login admin user
 */
const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json(formatResponse(false, 'Email and password are required'));
    }

    if (config.ADMIN_EMAILS.length === 0) {
      return res.status(403).json(formatResponse(false, 'Admin login is disabled'));
    }

    if (!isAllowedAdminEmail(email)) {
      return res.status(403).json(formatResponse(false, 'Email is not authorized for admin access'));
    }

    // Find user
    const user = await UserModel.getByEmail(email);
    if (!user) {
      return res.status(401).json(formatResponse(false, 'Invalid email or password'));
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json(formatResponse(false, 'Invalid email or password'));
    }

    // Generate token with admin role
    const token = generateToken({ 
      userId: user.id, 
      email: user.email,
      role: 'admin'
    });

    res.status(200).json(
      formatResponse(true, 'Admin login successful', {
        user: { 
          id: user.id, 
          email: user.email, 
          name: user.name,
          college: user.college,
          role: 'admin'
        },
        token,
      })
    );
  } catch (error) {
    console.error('Admin login error:', error);
    return respondWithError(res, error, 'Admin login failed');
  }
};

/**
 * GET /api/auth/profile
 * Get authenticated user's profile
 */
const getProfile = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Get user
    const user = await UserModel.getById(userId);
    if (!user) {
      return res.status(404).json(formatResponse(false, 'User not found'));
    }

    res.status(200).json(
      formatResponse(true, 'Profile retrieved successfully', {
        user: { 
          id: user.id, 
          email: user.email, 
          name: user.name,
          college: user.college,
          role: req.user.role || 'student'
        },
      })
    );
  } catch (error) {
    console.error('Get profile error:', error);
    return respondWithError(res, error, 'Failed to retrieve profile');
  }
};

/**
 * PUT /api/auth/profile
 * Update authenticated user's profile
 */
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { name, college } = req.body;

    // Update user
    const updated = await UserModel.update(userId, {
      name,
      college,
    });

    if (!updated) {
      return res.status(400).json(formatResponse(false, 'Failed to update profile'));
    }

    // Get updated user
    const user = await UserModel.getById(userId);

    res.status(200).json(
      formatResponse(true, 'Profile updated successfully', {
        user: { 
          id: user.id, 
          email: user.email, 
          name: user.name,
          college: user.college,
          role: req.user.role || 'student'
        },
      })
    );
  } catch (error) {
    console.error('Update profile error:', error);
    return respondWithError(res, error, 'Failed to update profile');
  }
};

/**
 * POST /api/auth/logout
 * Logout user (client-side handling of token)
 */
const logout = async (req, res) => {
  try {
    res.status(200).json(formatResponse(true, 'Logout successful'));
  } catch (error) {
    return respondWithError(res, error, 'Logout failed');
  }
};

module.exports = {
  register,
  login,
  registerAdmin,
  loginAdmin,
  getProfile,
  updateProfile,
  logout,
};
