/**
 * Block Routes
 * Handles block CRUD operations within projects
 */

const express = require('express');
const router = express.Router();
const blockController = require('../controllers/blockController');
const floorController = require('../controllers/floorController');
const { authenticate } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/blocks
 * @desc    Create a new block in a project
 * @body    { project_id, name, x, y, width, height }
 * @access  Private - JWT required, project owner only
 */
router.post('/', authenticate, asyncHandler(blockController.createBlock));

/**
 * @route   GET /api/blocks/:id/floors
 * @desc    Get all floors for a block
 * @param   id - Block ID
 * @access  Private - JWT required, project owner only
 */
router.get('/:id/floors', authenticate, asyncHandler(floorController.getBlockFloors));

/**
 * @route   PUT /api/blocks/:id
 * @desc    Update block
 * @body    { name?, x?, y?, width?, height? }
 * @access  Private - JWT required, project owner only
 */
router.put('/:id', authenticate, asyncHandler(blockController.updateBlock));

/**
 * @route   DELETE /api/blocks/:id
 * @desc    Delete block (cascades to floors and rooms)
 * @access  Private - JWT required, project owner only
 */
router.delete('/:id', authenticate, asyncHandler(blockController.deleteBlock));

/**
 * @route   POST /api/blocks/:id/duplicate
 * @desc    Deep-copy a block with all of its floors and rooms in one transaction
 * @param   id - Block ID
 * @access  Private - JWT required, project owner only
 */
router.post('/:id/duplicate', authenticate, asyncHandler(blockController.duplicateBlock));

module.exports = router;
