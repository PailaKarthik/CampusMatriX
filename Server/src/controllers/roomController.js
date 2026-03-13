/**
 * Room Controller
 * Handles room operations with comprehensive input validation
 */

const RoomModel = require('../models/roomModel');
const FloorModel = require('../models/floorModel');
const BlockModel = require('../models/blockModel');
const ProjectModel = require('../models/projectModel');
const { formatResponse } = require('../utils/responseFormatter');

const parseNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseInteger = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};

const respondWithError = (res, error, fallbackMessage) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

/**
 * POST /api/rooms
 * Create a new room
 * @access Private - JWT required, project owner only
 */
const createRoom = async (req, res) => {
  const { floor_id, name, room_type, branch, time_table, capacity } = req.body;
  const rawX = req.body.x ?? req.body.position?.x;
  const rawY = req.body.y ?? req.body.position?.y;
  const rawWidth = req.body.width ?? req.body.dimensions?.width;
  const rawHeight = req.body.height ?? req.body.dimensions?.height;
  const rawLatitude = req.body.latitude ?? req.body.coordinates?.latitude;
  const rawLongitude = req.body.longitude ?? req.body.coordinates?.longitude;

  const parsedFloorId = parseInteger(floor_id);
  const x = parseNumber(rawX);
  const y = parseNumber(rawY);
  const width = parseNumber(rawWidth);
  const height = parseNumber(rawHeight);
  const parsedCapacity = capacity === undefined ? undefined : parseInteger(capacity);
  const latitude = rawLatitude === undefined ? undefined : parseNumber(rawLatitude);
  const longitude = rawLongitude === undefined ? undefined : parseNumber(rawLongitude);

  // Validate required fields
  if (!floor_id || !name || rawX === undefined || rawY === undefined || rawWidth === undefined || rawHeight === undefined) {
    return res.status(400).json(
      formatResponse(false, 'Floor ID, name, x, y, width, and height are required')
    );
  }

  // Validate IDs are numeric
  if (parsedFloorId === null) {
    return res.status(400).json(formatResponse(false, 'Invalid floor ID'));
  }

  // Validate name is a string and not empty
  if (typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json(formatResponse(false, 'Room name must be a non-empty string'));
  }

  // Validate coordinates and dimensions are numbers
  if (x === null || y === null || width === null || height === null) {
    return res.status(400).json(formatResponse(false, 'Coordinates and dimensions must be numbers'));
  }

  // Validate dimensions are positive
  if (width <= 0 || height <= 0) {
    return res.status(400).json(formatResponse(false, 'Width and height must be positive numbers'));
  }

  // Validate optional fields if provided
  if (parsedCapacity !== undefined && (parsedCapacity === null || parsedCapacity < 0)) {
    return res.status(400).json(formatResponse(false, 'Capacity must be a non-negative number'));
  }

  if (latitude !== undefined && (latitude === null || latitude < -90 || latitude > 90)) {
    return res.status(400).json(formatResponse(false, 'Latitude must be between -90 and 90'));
  }

  if (longitude !== undefined && (longitude === null || longitude < -180 || longitude > 180)) {
    return res.status(400).json(formatResponse(false, 'Longitude must be between -180 and 180'));
  }

  if (room_type !== undefined && room_type !== null && typeof room_type !== 'string') {
    return res.status(400).json(formatResponse(false, 'Room type must be a string'));
  }

  if (branch !== undefined && branch !== null && typeof branch !== 'string') {
    return res.status(400).json(formatResponse(false, 'Branch must be a string'));
  }

  if (time_table !== undefined && time_table !== null && typeof time_table !== 'string') {
    return res.status(400).json(formatResponse(false, 'Time table must be a string'));
  }

  try {
    // Verify floor exists and user owns the project
    const floor = await FloorModel.getById(parsedFloorId);
    if (!floor) {
      return res.status(404).json(formatResponse(false, 'Floor not found'));
    }

    const block = await BlockModel.getById(floor.block_id);
    const project = await ProjectModel.getById(block.project_id);
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to create room in this floor'));
    }

    // Create room
    const roomId = await RoomModel.create({
      floor_id: parsedFloorId,
      name: name.trim(),
      room_type: room_type || null,
      branch: branch || null,
      time_table: time_table || null,
      x,
      y,
      width,
      height,
      capacity: parsedCapacity ?? null,
      latitude: latitude ?? null,
      longitude: longitude ?? null,
    });

    const room = await RoomModel.getById(roomId);

    res.status(201).json(
      formatResponse(true, 'Room created successfully', {
        id: room.id,
        floor_id: room.floor_id,
        name: room.name,
        room_type: room.room_type,
        branch: room.branch,
        time_table: room.time_table,
        position: { x: room.x, y: room.y },
        dimensions: { width: room.width, height: room.height },
        capacity: room.capacity,
        coordinates: { latitude: room.latitude, longitude: room.longitude },
        created_at: room.created_at,
      })
    );
  } catch (error) {
    console.error('Create room error:', error);
    return respondWithError(res, error, 'Failed to create room');
  }
};

/**
 * GET /api/floors/:id/rooms
 * Get all rooms for a specific floor
 * @access Private - JWT required, project owner only
 */
const getFloorRooms = async (req, res) => {
  const { id: floor_id } = req.params;

  // Validate floor ID is numeric
  if (!Number.isInteger(Number(floor_id))) {
    return res.status(400).json(formatResponse(false, 'Invalid floor ID'));
  }

  try {
    // Verify floor exists and user owns the project
    const floor = await FloorModel.getById(floor_id);
    if (!floor) {
      return res.status(404).json(formatResponse(false, 'Floor not found'));
    }

    const block = await BlockModel.getById(floor.block_id);
    const project = await ProjectModel.getById(block.project_id);
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to access this floor'));
    }

    const rooms = await RoomModel.list({ floor_id });

    const formattedRooms = rooms.map((r) => ({
      id: r.id,
      floor_id: r.floor_id,
      name: r.name,
      room_type: r.room_type,
      branch: r.branch,
      time_table: r.time_table,
      position: { x: r.x, y: r.y },
      dimensions: { width: r.width, height: r.height },
      capacity: r.capacity,
      coordinates: { latitude: r.latitude, longitude: r.longitude },
      created_at: r.created_at,
    }));

    res.status(200).json(
      formatResponse(true, 'Rooms retrieved successfully', formattedRooms)
    );
  } catch (error) {
    console.error('Get floor rooms error:', error);
    return respondWithError(res, error, 'Failed to retrieve rooms');
  }
};

/**
 * PUT /api/rooms/:id
 * Update room
 * @access Private - JWT required, project owner only
 */
const updateRoom = async (req, res) => {
  const { id } = req.params;
  const { name, room_type, branch, time_table } = req.body;
  const rawX = req.body.x ?? req.body.position?.x;
  const rawY = req.body.y ?? req.body.position?.y;
  const rawWidth = req.body.width ?? req.body.dimensions?.width;
  const rawHeight = req.body.height ?? req.body.dimensions?.height;
  const rawLatitude = req.body.latitude ?? req.body.coordinates?.latitude;
  const rawLongitude = req.body.longitude ?? req.body.coordinates?.longitude;
  const hasCapacity = req.body.capacity !== undefined;
  const x = rawX === undefined ? undefined : parseNumber(rawX);
  const y = rawY === undefined ? undefined : parseNumber(rawY);
  const width = rawWidth === undefined ? undefined : parseNumber(rawWidth);
  const height = rawHeight === undefined ? undefined : parseNumber(rawHeight);
  const capacity = !hasCapacity ? undefined : parseInteger(req.body.capacity);
  const latitude = rawLatitude === undefined ? undefined : parseNumber(rawLatitude);
  const longitude = rawLongitude === undefined ? undefined : parseNumber(rawLongitude);

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid room ID'));
  }

  // Validate at least one field is provided
  if (
    name === undefined &&
    room_type === undefined &&
    branch === undefined &&
    time_table === undefined &&
    rawX === undefined &&
    rawY === undefined &&
    rawWidth === undefined &&
    rawHeight === undefined &&
    capacity === undefined &&
    rawLatitude === undefined &&
    rawLongitude === undefined
  ) {
    return res.status(400).json(formatResponse(false, 'At least one field must be provided for update'));
  }

  // Validate field types if provided
  if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
    return res.status(400).json(formatResponse(false, 'Room name must be a non-empty string'));
  }

  if (rawX !== undefined && x === null) {
    return res.status(400).json(formatResponse(false, 'X coordinate must be a number'));
  }

  if (rawY !== undefined && y === null) {
    return res.status(400).json(formatResponse(false, 'Y coordinate must be a number'));
  }

  if (rawWidth !== undefined && (width === null || width <= 0)) {
    return res.status(400).json(formatResponse(false, 'Width must be a positive number'));
  }

  if (rawHeight !== undefined && (height === null || height <= 0)) {
    return res.status(400).json(formatResponse(false, 'Height must be a positive number'));
  }

  if (hasCapacity && (capacity === null || capacity < 0)) {
    return res.status(400).json(formatResponse(false, 'Capacity must be a non-negative number'));
  }

  if (rawLatitude !== undefined && (latitude === null || latitude < -90 || latitude > 90)) {
    return res.status(400).json(formatResponse(false, 'Latitude must be between -90 and 90'));
  }

  if (rawLongitude !== undefined && (longitude === null || longitude < -180 || longitude > 180)) {
    return res.status(400).json(formatResponse(false, 'Longitude must be between -180 and 180'));
  }

  if (room_type !== undefined && room_type !== null && typeof room_type !== 'string') {
    return res.status(400).json(formatResponse(false, 'Room type must be a string'));
  }

  if (branch !== undefined && branch !== null && typeof branch !== 'string') {
    return res.status(400).json(formatResponse(false, 'Branch must be a string'));
  }

  if (time_table !== undefined && time_table !== null && typeof time_table !== 'string') {
    return res.status(400).json(formatResponse(false, 'Time table must be a string'));
  }

  try {
    // Verify room exists and user owns the project
    const room = await RoomModel.getById(id);
    if (!room) {
      return res.status(404).json(formatResponse(false, 'Room not found'));
    }

    const floor = await FloorModel.getById(room.floor_id);
    const block = await BlockModel.getById(floor.block_id);
    const project = await ProjectModel.getById(block.project_id);
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to modify this room'));
    }

    const updated = await RoomModel.update(id, {
      name: name !== undefined ? name.trim() : undefined,
      room_type,
      branch,
      time_table,
      x,
      y,
      width,
      height,
      capacity,
      latitude,
      longitude,
    });

    if (!updated) {
      return res.status(500).json(formatResponse(false, 'Failed to update room'));
    }

    const updatedRoom = await RoomModel.getById(id);

    res.status(200).json(
      formatResponse(true, 'Room updated successfully', {
        id: updatedRoom.id,
        floor_id: updatedRoom.floor_id,
        name: updatedRoom.name,
        room_type: updatedRoom.room_type,
        branch: updatedRoom.branch,
        time_table: updatedRoom.time_table,
        position: { x: updatedRoom.x, y: updatedRoom.y },
        dimensions: { width: updatedRoom.width, height: updatedRoom.height },
        capacity: updatedRoom.capacity,
        coordinates: { latitude: updatedRoom.latitude, longitude: updatedRoom.longitude },
      })
    );
  } catch (error) {
    console.error('Update room error:', error);
    return respondWithError(res, error, 'Failed to update room');
  }
};

/**
 * DELETE /api/rooms/:id
 * Delete room
 * @access Private - JWT required, project owner only
 */
const deleteRoom = async (req, res) => {
  const { id } = req.params;

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid room ID'));
  }

  try {
    // Verify room exists and user owns the project
    const room = await RoomModel.getById(id);
    if (!room) {
      return res.status(404).json(formatResponse(false, 'Room not found'));
    }

    const floor = await FloorModel.getById(room.floor_id);
    const block = await BlockModel.getById(floor.block_id);
    const project = await ProjectModel.getById(block.project_id);
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to delete this room'));
    }

    await RoomModel.delete(id);

    res.status(200).json(formatResponse(true, 'Room deleted successfully'));
  } catch (error) {
    console.error('Delete room error:', error);
    return respondWithError(res, error, 'Failed to delete room');
  }
};

module.exports = {
  createRoom,
  getFloorRooms,
  updateRoom,
  deleteRoom,
};
