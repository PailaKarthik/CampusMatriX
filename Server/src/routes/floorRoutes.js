/**
 * Floor Routes
 * Handles floor CRUD operations within blocks
 */

const express = require('express');
const router = express.Router();
const floorController = require('../controllers/floorController');
const roomController = require('../controllers/roomController');
const { authenticate } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/floors
 * @desc    Create a new floor in a block
 * @body    { block_id, floor_number }
 * @access  Private - JWT required, project owner only
 */
router.post('/', authenticate, asyncHandler(floorController.createFloor));

/**
 * @route   GET /api/floors/:id/rooms
 * @desc    Get all rooms for a floor
 * @param   id - Floor ID
 * @access  Private - JWT required, project owner only
 */
router.get('/:id/rooms', authenticate, asyncHandler(roomController.getFloorRooms));

/**
 * @route   PUT /api/floors/:id
 * @desc    Update floor
 * @body    { floor_number }
 * @access  Private - JWT required, project owner only
 */
router.put('/:id', authenticate, asyncHandler(floorController.updateFloor));

/**
 * @route   DELETE /api/floors/:id
 * @desc    Delete floor (cascades to rooms)
 * @access  Private - JWT required, project owner only
 */
router.delete('/:id', authenticate, asyncHandler(floorController.deleteFloor));

/**
 * @route   POST /api/floors/:id/duplicate
 * @desc    Copy a floor with all of its rooms in one transaction
 * @param   id - Floor ID
 * @access  Private - JWT required, project owner only
 */
router.post('/:id/duplicate', authenticate, asyncHandler(floorController.duplicateFloor));

module.exports = router;
