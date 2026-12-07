/**
 * Authentication Routes
 */

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');

// ============================================================================
// ACCOUNT AND CREATOR REQUEST ROUTES
// ============================================================================

/**
 * @route   POST /api/auth/register
 * @desc    Register a creator account and request approval
 * @access  Public
 */
router.post('/register', asyncHandler(authController.register));

/**
 * @route   POST /api/auth/login
 * @desc    Sign in with an existing account
 * @access  Public
 */
router.post('/login', asyncHandler(authController.login));

/**
 * @route   GET /api/auth/profile
 * @desc    Get authenticated user's profile
 * @access  Private
 */
router.get('/profile', authenticate, asyncHandler(authController.getProfile));

/**
 * @route   PUT /api/auth/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/profile', authenticate, asyncHandler(authController.updateProfile));

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user
 * @access  Private
 */
router.post('/logout', authenticate, asyncHandler(authController.logout));
router.post('/creator-request', authenticate, asyncHandler(authController.requestCreator));
router.get('/creator-requests', authenticate, adminOnly, asyncHandler(authController.pendingCreators));
router.get('/approved-creators', authenticate, adminOnly, asyncHandler(authController.approvedCreators));
router.patch('/creator-requests/:id', authenticate, adminOnly, asyncHandler(authController.reviewCreator));

// ============================================================================
// ADMIN ROUTES
// ============================================================================

/**
 * @route   POST /api/auth/register-admin
 * @desc    Register a new admin user
 * @access  Private (requires admin authentication)
 */
router.post('/register-admin', authenticate, adminOnly, asyncHandler(authController.registerAdmin));

/**
 * @route   POST /api/auth/login-admin
 * @desc    Login as admin
 * @access  Public
 */
router.post('/login-admin', asyncHandler(authController.loginAdmin));

module.exports = router;
