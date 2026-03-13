/**
 * Timetable Routes
 */

const express = require('express');
const router = express.Router();
const timetableController = require('../controllers/timetableController');
const { authenticate } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/timetables
 * @desc    Create a new timetable entry
 * @access  Private
 */
router.post('/', authenticate, asyncHandler(timetableController.createTimetable));

/**
 * @route   GET /api/timetables
 * @desc    Get all timetable entries (with optional filters: roomId, date)
 * @access  Public
 */
router.get('/', asyncHandler(timetableController.getAllTimetables));

/**
 * @route   GET /api/timetables/:id
 * @desc    Get timetable by ID
 * @access  Public
 */
router.get('/:id', asyncHandler(timetableController.getTimetableById));

/**
 * @route   GET /api/timetables/room/:roomId/schedule
 * @desc    Get room schedule for a date range
 * @access  Public
 */
router.get('/room/:roomId/schedule', asyncHandler(timetableController.getRoomSchedule));

/**
 * @route   PUT /api/timetables/:id
 * @desc    Update timetable
 * @access  Private
 */
router.put('/:id', authenticate, asyncHandler(timetableController.updateTimetable));

/**
 * @route   DELETE /api/timetables/:id
 * @desc    Delete timetable
 * @access  Private
 */
router.delete('/:id', authenticate, asyncHandler(timetableController.deleteTimetable));

module.exports = router;
