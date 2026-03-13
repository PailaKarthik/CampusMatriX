/**
 * Project Routes
 * Handles project management and campus layout operations
 */

const express = require('express');
const router = express.Router();
const projectController = require('../controllers/projectController');
const blockController = require('../controllers/blockController');
const { authenticate } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/projects
 * @desc    Create a new project
 * @body    { title, canvas_width, canvas_height, top_left_lat?, top_left_lng?, bottom_right_lat?, bottom_right_lng? }
 * @access  Private - JWT required
 */
router.post('/', authenticate, asyncHandler(projectController.createProject));

/**
 * @route   GET /api/projects
 * @desc    Retrieve all projects for authenticated user
 * @access  Private - JWT required
 */
router.get('/', authenticate, asyncHandler(projectController.listProjects));

/**
 * @route   GET /api/projects/:id
 * @desc    Get project details by ID
 * @param   id - Project ID
 * @access  Private - JWT required, owner only
 */
router.get('/:id', authenticate, asyncHandler(projectController.getProject));

/**
 * @route   DELETE /api/projects/:id
 * @desc    Delete a project and all associated data
 * @param   id - Project ID
 * @access  Private - JWT required, owner only
 */
router.delete('/:id', authenticate, asyncHandler(projectController.deleteProject));

/**
 * @route   GET /api/projects/:id/blocks
 * @desc    Get all blocks for a project
 * @param   id - Project ID
 * @access  Private - JWT required, owner only
 */
router.get('/:id/blocks', authenticate, asyncHandler(blockController.getProjectBlocks));

/**
 * @route   PUT /api/projects/:id/bounds
 * @desc    Update project geographic boundaries (map bounds)
 * @param   id - Project ID
 * @body    { top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng }
 * @access  Private - JWT required, owner only
 */
router.put('/:id/bounds', authenticate, asyncHandler(projectController.updateProjectBounds));

/**
 * @route   POST /api/projects/:id/publish
 * @desc    Generate public sharing link for project
 * @param   id - Project ID
 * @access  Private - JWT required, owner only
 */
router.post('/:id/publish', authenticate, asyncHandler(projectController.generatePublicLink));

module.exports = router;
