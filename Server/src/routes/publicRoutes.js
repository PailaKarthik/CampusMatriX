/**
 * Public Routes
 * Routes that don't require authentication
 */

const express = require('express');
const router = express.Router();
const publicController = require('../controllers/publicController');
const analyticsController = require('../controllers/analyticsController');
const { config } = require('../config/env');
const { formatResponse } = require('../utils/responseFormatter');
const { asyncHandler } = require('../middleware/errorHandler');

router.get('/campuses', asyncHandler(publicController.listCampuses));
router.post('/:token/views', asyncHandler(analyticsController.recordView));

/**
 * @route   GET /api/public/health
 * @desc    Health check endpoint
 * @access  Public
 */
router.get('/health', (req, res) => {
  res.status(200).json(
    formatResponse(true, 'Server is healthy', {
      timestamp: new Date().toISOString(),
      status: 'operational',
      version: config.APP_VERSION,
    })
  );
});

/**
 * @route   GET /api/public/info
 * @desc    Get server information
 * @access  Public
 */
router.get('/info', (req, res) => {
  res.status(200).json(
    formatResponse(true, 'Server information', {
      name: 'Campus Matrix Server',
      version: config.APP_VERSION,
      environment: config.NODE_ENV,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  );
});

/**
 * @route   GET /api/public/stats
 * @desc    Get basic server statistics
 * @access  Public
 */
router.get('/stats', (req, res) => {
  res.status(200).json(
    formatResponse(true, 'Server statistics', {
      memory: process.memoryUsage(),
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  );
});

/**
 * SHARED PROJECT VIEWING ROUTES
 * Read-only public access to campus layouts via share tokens
 */

/**
 * @route   GET /api/public/block/:blockId
 * @desc    Get block details with all floors and rooms (read-only)
 * @param   blockId - Block ID
 * @access  Public - No authentication required
 * @returns Block with nested floors and rooms
 */
router.get('/block/:blockId', asyncHandler(publicController.getBlockPublic));

/**
 * @route   GET /api/public/floor/:floorId
 * @desc    Get floor details with all rooms (read-only)
 * @param   floorId - Floor ID
 * @access  Public - No authentication required
 * @returns Floor with nested rooms
 */
router.get('/floor/:floorId', asyncHandler(publicController.getFloorPublic));

/**
 * @route   GET /api/public/:token
 * @desc    Get shared project and all related data via share token
 * @param   token - Share token (UUID)
 * @access  Public - No authentication required
 * @returns Nested structure with project, blocks, floors, rooms
 */
router.get('/:token', asyncHandler(publicController.getProjectByToken));

module.exports = router;
