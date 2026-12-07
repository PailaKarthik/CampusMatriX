/**
 * Timetable Controller
 * Handles timetable and schedule operations
 */

const Timetable = require('../models/timetableModel');
const { query } = require('../config/db');
const { NotFoundError } = require('../middleware/errorHandler');
const { hasCreatorAccess } = require('../middleware/authMiddleware');
const { formatResponse } = require('../utils/responseFormatter');

const respondWithError = (res, error, fallbackMessage) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

const toInteger = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};

const isValidTime = (value) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value);

async function visibleRooms(ids, user, ownerOnly = false) {
  if (!ids.length) return new Set();
  const ownerId = hasCreatorAccess(user) ? user.userId : null;
  const { rows } = await query(`
    SELECT r.id FROM rooms r JOIN floors f ON f.id = r.floor_id
    JOIN blocks b ON b.id = f.block_id JOIN projects p ON p.id = b.project_id
    WHERE r.id = ANY($1::integer[])
    AND (p.owner_id = $2 ${ownerOnly ? '' : 'OR EXISTS (SELECT 1 FROM project_links WHERE project_id = p.id)'})
  `, [ids, ownerId]);
  return new Set(rows.map((row) => row.id));
}

async function requireRoom(roomId, user, ownerOnly) {
  const id = toInteger(roomId);
  if (!id || !(await visibleRooms([id], user, ownerOnly)).has(id)) throw new NotFoundError('Room not found');
}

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

const parseColor = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') return null;
  const hex = value.trim().toLowerCase();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(hex)) return null;
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
};

const VALID_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function validateSlot(slot, index) {
  const label = `Row ${index + 1}`;
  const day = toDayName(slot.day ?? slot.date);
  if (!day || !VALID_DAYS.includes(day)) return `${label}: day must be Monday–Sunday`;
  const startTime = normalizeTime(slot.startTime ?? slot.start_time);
  const endTime = normalizeTime(slot.endTime ?? slot.end_time);
  if (!isValidTime(startTime) || !isValidTime(endTime)) return `${label}: start and end must be HH:MM`;
  if (startTime >= endTime) return `${label}: start must be earlier than end`;
  const subject = String(slot.subject ?? slot.eventName ?? '').trim();
  if (!subject) return `${label}: subject is required`;
  if (subject.length > 255) return `${label}: subject is too long`;
  for (const key of ['lecturer', 'batch']) {
    const value = slot[key];
    if (value !== undefined && value !== null && String(value).length > 255) return `${label}: ${key} is too long`;
  }
  const color = parseColor(slot.color);
  if (color === null) return `${label}: color must be a hex like #3b82f6`;
  const notes = slot.notes ?? slot.description;
  if (notes !== undefined && notes !== null && String(notes).length > 2000) return `${label}: notes are too long`;
  return null;
}

function checkOverlaps(slots) {
  const byDay = new Map();
  for (const slot of slots) {
    const day = toDayName(slot.day ?? slot.date);
    const start = normalizeTime(slot.startTime ?? slot.start_time);
    const end = normalizeTime(slot.endTime ?? slot.end_time);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push({ start, end, subject: slot.subject ?? slot.eventName });
  }
  for (const [day, entries] of byDay) {
    entries.sort((a, b) => (a.start < b.start ? -1 : 1));
    for (let i = 1; i < entries.length; i += 1) {
      if (entries[i].start < entries[i - 1].end) {
        return `${day}: "${entries[i].subject || 'Session'}" overlaps ${entries[i - 1].start.slice(0, 5)}–${entries[i - 1].end.slice(0, 5)}`;
      }
    }
  }
  return null;
}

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
    const color = parseColor(req.body.color);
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

    if (color === null) {
      return res.status(400).json(formatResponse(false, 'color must be a hex value like #3b82f6'));
    }

    await requireRoom(roomId, req.user, true);
    const timetableId = await Timetable.create({
      room_id: roomId,
      day,
      start_time: startTime,
      end_time: endTime,
      subject,
      lecturer,
      batch,
      color: color ?? null,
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

    const roomIds = [...new Set(timetables.map((slot) => slot.room_id))];
    const visible = await visibleRooms(roomIds, req.user);
    res.status(200).json(formatResponse(true, 'Timetables retrieved successfully', timetables.filter((slot) => visible.has(slot.room_id))));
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
    await requireRoom(timetable.room_id, req.user, false);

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
    const color = parseColor(req.body.color);
    if (color === null) {
      return res.status(400).json(formatResponse(false, 'color must be a hex value like #3b82f6'));
    }
    const updateData = {
      subject,
      day: day ? toDayName(day) : undefined,
      start_time: startTime ? normalizeTime(startTime) : undefined,
      end_time: endTime ? normalizeTime(endTime) : undefined,
      lecturer: req.body.lecturer,
      batch: req.body.batch,
      color,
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

    const current = await Timetable.getById(id);
    if (!current) throw new NotFoundError('Timetable not found');
    await requireRoom(current.room_id, req.user, true);
    if ((updateData.start_time ?? current.start_time) >= (updateData.end_time ?? current.end_time)) {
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
 * POST /api/timetables/bulk
 * Replace a room's whole weekly grid in one request (grid editor save).
 */
const replaceRoomTimetable = async (req, res) => {
  try {
    const roomId = toInteger(req.body.roomId ?? req.body.room_id);
    const rawSlots = req.body.slots;
    if (!roomId) return res.status(400).json(formatResponse(false, 'roomId is required'));
    if (!Array.isArray(rawSlots)) return res.status(400).json(formatResponse(false, 'slots must be an array'));
    if (rawSlots.length > 200) return res.status(400).json(formatResponse(false, 'Too many slots (max 200)'));
    await requireRoom(roomId, req.user, true);
    for (let i = 0; i < rawSlots.length; i += 1) {
      const problem = validateSlot(rawSlots[i] || {}, i);
      if (problem) return res.status(400).json(formatResponse(false, problem));
    }
    const overlap = checkOverlaps(rawSlots);
    if (overlap) return res.status(400).json(formatResponse(false, `Overlapping periods: ${overlap}`));
    const normalized = rawSlots.map((slot) => ({
      day: toDayName(slot.day ?? slot.date),
      start_time: normalizeTime(slot.startTime ?? slot.start_time),
      end_time: normalizeTime(slot.endTime ?? slot.end_time),
      subject: String(slot.subject ?? slot.eventName ?? '').trim().slice(0, 255),
      lecturer: slot.lecturer != null && String(slot.lecturer).trim() ? String(slot.lecturer).trim().slice(0, 255) : null,
      batch: slot.batch != null && String(slot.batch).trim() ? String(slot.batch).trim().slice(0, 100) : null,
      color: parseColor(slot.color) ?? null,
      notes: slot.notes ?? slot.description ?? null,
    }));
    const saved = await Timetable.replaceRoomSchedule(roomId, normalized);
    res.status(200).json(formatResponse(true, 'Timetable saved', saved));
  } catch (error) {
    return respondWithError(res, error, 'Failed to save timetable');
  }
};

/**
 * DELETE /api/timetables/:id
 * Delete timetable
 */
const deleteTimetable = async (req, res) => {
  try {
    const { id } = req.params;
    const current = await Timetable.getById(id);
    if (!current) throw new NotFoundError('Timetable not found');
    await requireRoom(current.room_id, req.user, true);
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

    await requireRoom(roomId, req.user, false);
    const schedule = await Timetable.findByRoomAndDateRange(roomId, startDate, endDate);

    res.status(200).json(formatResponse(true, 'Schedule retrieved successfully', schedule));
  } catch (error) {
    return respondWithError(res, error, 'Failed to retrieve room schedule');
  }
};

module.exports = {
  createTimetable,
  replaceRoomTimetable,
  getAllTimetables,
  getTimetableById,
  updateTimetable,
  deleteTimetable,
  getRoomSchedule,
};
