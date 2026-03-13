/**
 * Search Routes
 */

const express = require('express');
const router = express.Router();
const searchController = require('../controllers/searchController');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   GET /api/search
 * @desc    Global search across all entities
 * @access  Public
 */
router.get('/', asyncHandler(searchController.globalSearch));

/**
 * @route   POST /api/search
 * @desc    ML-based semantic search using RAG
 * @access  Public
 * @body    { query: string, projectId: number }
 */
router.post('/', asyncHandler(searchController.mlSearch));

/**
 * @route   GET /api/search/projects
 * @desc    Search projects
 * @access  Public
 */
router.get('/projects', asyncHandler(searchController.searchProjects));

/**
 * @route   GET /api/search/rooms
 * @desc    Search rooms
 * @access  Public
 */
router.get('/rooms', asyncHandler(searchController.searchRooms));

/**
 * @route   GET /api/search/nearby
 * @desc    Find rooms near a location (GPS)
 * @access  Public
 */
router.get('/nearby', asyncHandler(searchController.searchNearby));

/**
 * @route   GET /api/search/availability
 * @desc    Search available rooms for a time slot
 * @access  Public
 */
router.get('/availability', asyncHandler(searchController.searchAvailableRooms));

/**
 * @route   GET /api/search/ml/health
 * @desc    Health check for ML service
 * @access  Public
 */
router.get('/ml/health', asyncHandler(searchController.mlHealthCheck));

module.exports = router;
