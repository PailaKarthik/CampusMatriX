/**
 * Timetable Controller
 * Handles timetable and schedule operations
 */

const Timetable = require('../models/timetableModel');
const { formatResponse } = require('../utils/responseFormatter');

const respondWithError = (res, error, fallbackMessage) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

const toInteger = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};

const isValidTime = (value) => typeof value === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(value);

const toDayName = (dateOrDay) => {
  if (!dateOrDay || typeof dateOrDay !== 'string') {
    return null;
  }

  if (/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/i.test(dateOrDay)) {
    const normalized = dateOrDay.toLowerCase();
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }

  const date = new Date(dateOrDay);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
};

const normalizeTime = (value) => (value && value.length === 5 ? `${value}:00` : value);

/**
 * POST /api/timetables
 * Create a new timetable entry
 */
const createTimetable = async (req, res) => {
  try {
    const roomId = toInteger(req.body.roomId ?? req.body.room_id);
    const subject = req.body.subject ?? req.body.eventName;
    const day = toDayName(req.body.day ?? req.body.date);
    const startTime = normalizeTime(req.body.startTime ?? req.body.start_time);
    const endTime = normalizeTime(req.body.endTime ?? req.body.end_time);
    const lecturer = req.body.lecturer ?? null;
    const batch = req.body.batch ?? null;
    const notes = req.body.notes ?? req.body.description ?? null;

    if (!roomId || !subject || !day || !startTime || !endTime) {
      return res
        .status(400)
        .json(formatResponse(false, 'roomId, subject/eventName, day/date, startTime, and endTime are required'));
    }

    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      return res.status(400).json(formatResponse(false, 'startTime and endTime must be in HH:MM or HH:MM:SS format'));
    }

    if (startTime >= endTime) {
      return res.status(400).json(formatResponse(false, 'startTime must be earlier than endTime'));
    }

    const timetableId = await Timetable.create({
      room_id: roomId,
      day,
      start_time: startTime,
      end_time: endTime,
      subject,
      lecturer,
      batch,
      notes,
    });

    const timetable = await Timetable.getById(timetableId);

    res.status(201).json(formatResponse(true, 'Timetable created successfully', timetable));
  } catch (error) {
    return respondWithError(res, error, 'Failed to create timetable');
  }
};

/**
 * GET /api/timetables
 * Get all timetable entries
 */
const getAllTimetables = async (req, res) => {
  try {
    const roomId = req.query.roomId ?? req.query.room_id;
    const date = req.query.date ?? req.query.day;
    let timetables;

    if (roomId && date) {
      timetables = await Timetable.findByRoomAndDate(roomId, date);
    } else if (roomId) {
      timetables = await Timetable.findByRoomId(roomId);
    } else if (date) {
      timetables = await Timetable.findByDate(date);
    } else {
      timetables = await Timetable.findAll();
    }

    res.status(200).json(formatResponse(true, 'Timetables retrieved successfully', timetables));
  } catch (error) {
    return respondWithError(res, error, 'Failed to retrieve timetables');
  }
};

/**
 * GET /api/timetables/:id
 * Get timetable by ID
 */
const getTimetableById = async (req, res) => {
  try {
    const { id } = req.params;
    const timetable = await Timetable.findById(id);

    if (!timetable) {
      return res.status(404).json(formatResponse(false, 'Timetable not found'));
    }

    res.status(200).json(formatResponse(true, 'Timetable retrieved successfully', timetable));
  } catch (error) {
    return respondWithError(res, error, 'Failed to retrieve timetable');
  }
};

/**
 * PUT /api/timetables/:id
 * Update timetable
 */
const updateTimetable = async (req, res) => {
  try {
    const { id } = req.params;
    const subject = req.body.subject ?? req.body.eventName;
    const day = req.body.day ?? req.body.date;
    const startTime = req.body.startTime ?? req.body.start_time;
    const endTime = req.body.endTime ?? req.body.end_time;
    const notes = req.body.notes ?? req.body.description;
    const updateData = {
      subject,
      day: day ? toDayName(day) : undefined,
      start_time: startTime ? normalizeTime(startTime) : undefined,
      end_time: endTime ? normalizeTime(endTime) : undefined,
      lecturer: req.body.lecturer,
      batch: req.body.batch,
      notes,
    };

    if (updateData.day === null) {
      return res.status(400).json(formatResponse(false, 'Invalid day/date format'));
    }

    if (
      updateData.start_time !== undefined &&
      !isValidTime(updateData.start_time)
    ) {
      return res.status(400).json(formatResponse(false, 'startTime must be in HH:MM or HH:MM:SS format'));
    }

    if (
      updateData.end_time !== undefined &&
      !isValidTime(updateData.end_time)
    ) {
      return res.status(400).json(formatResponse(false, 'endTime must be in HH:MM or HH:MM:SS format'));
    }

    if (
      updateData.start_time !== undefined &&
      updateData.end_time !== undefined &&
      updateData.start_time >= updateData.end_time
    ) {
      return res.status(400).json(formatResponse(false, 'startTime must be earlier than endTime'));
    }

    const updated = await Timetable.update(id, updateData);
    if (!updated) {
      return res.status(404).json(formatResponse(false, 'Timetable not found or no changes provided'));
    }

    const timetable = await Timetable.getById(id);

    res.status(200).json(formatResponse(true, 'Timetable updated successfully', timetable));
  } catch (error) {
    return respondWithError(res, error, 'Failed to update timetable');
  }
};

/**
 * DELETE /api/timetables/:id
 * Delete timetable
 */
const deleteTimetable = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Timetable.delete(id);
    if (!deleted) {
      return res.status(404).json(formatResponse(false, 'Timetable not found'));
    }

    res.status(200).json(formatResponse(true, 'Timetable deleted successfully'));
  } catch (error) {
    return respondWithError(res, error, 'Failed to delete timetable');
  }
};

/**
 * GET /api/timetables/room/:roomId/schedule
 * Get room schedule for a date range
 */
const getRoomSchedule = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json(formatResponse(false, 'startDate and endDate are required'));
    }

    const schedule = await Timetable.findByRoomAndDateRange(roomId, startDate, endDate);

    res.status(200).json(formatResponse(true, 'Schedule retrieved successfully', schedule));
  } catch (error) {
    return respondWithError(res, error, 'Failed to retrieve room schedule');
  }
};

module.exports = {
  createTimetable,
  getAllTimetables,
  getTimetableById,
  updateTimetable,
  deleteTimetable,
  getRoomSchedule,
};
