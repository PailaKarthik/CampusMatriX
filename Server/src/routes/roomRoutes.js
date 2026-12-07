/**
 * Room Routes
 * Handles room CRUD operations within floors
 */

const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const facultyController = require('../controllers/facultyController');
const { authenticate, creatorOnly, optionalAuth } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/rooms
 * @desc    Create a new room in a floor
 * @body    { floor_id, name, x, y, width, height, room_type?, branch?, capacity?, latitude?, longitude? }
 * @access  Private - JWT required, project owner only
 */
router.post('/', authenticate, asyncHandler(roomController.createRoom));

/**
 * @route   PUT /api/rooms/:id
 * @desc    Update room
 * @body    { name?, room_type?, branch?, photo_url?, x?, y?, width?, height?, capacity?, latitude?, longitude? }
 * @access  Private - JWT required, project owner only
 */
router.put('/:id', authenticate, asyncHandler(roomController.updateRoom));

/**
 * @route   DELETE /api/rooms/:id
 * @desc    Delete room
 * @access  Private - JWT required, project owner only
 */
router.delete('/:id', authenticate, asyncHandler(roomController.deleteRoom));

/** Staff-room faculty roster (multiple faculty per staff room). */
router.get('/:roomId/faculty', optionalAuth, asyncHandler(facultyController.listFaculty));
router.put('/:roomId/faculty', authenticate, creatorOnly, asyncHandler(facultyController.replaceFaculty));

module.exports = router;
