/**
 * Search Controller
 * Handles searching across projects, blocks, floors, and rooms
 */

const Project = require('../models/projectModel');
const Block = require('../models/blockModel');
const Floor = require('../models/floorModel');
const Room = require('../models/roomModel');
const { formatResponse } = require('../utils/responseFormatter');
const { queryML, healthCheck } = require('../services/mlService');

const toInteger = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};

const toFiniteNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const isValidTimeString = (value) => typeof value === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(value);

const normalizeTimeString = (value) => (value.length === 5 ? `${value}:00` : value);

const dateToDayName = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
};

const respondWithError = (res, error, fallbackMessage) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

/**
 * GET /api/search
 * Search across all entities
 */
const globalSearch = async (req, res) => {
  try {
    const query = String(req.query.query || '').trim();

    if (!query || query.trim().length < 2) {
      return res.status(400).json(formatResponse(false, 'Query must be at least 2 characters'));
    }

    const searchQuery = `%${query}%`;

    const [projects, blocks, floors, rooms] = await Promise.all([
      Project.search(searchQuery),
      Block.search(searchQuery),
      Floor.search(searchQuery),
      Room.search(searchQuery),
    ]);

    res.status(200).json(
      formatResponse(true, 'Search results retrieved successfully', {
        projects,
        blocks,
        floors,
        rooms,
        totalResults: projects.length + blocks.length + floors.length + rooms.length,
      })
    );
  } catch (error) {
    return respondWithError(res, error, 'Failed to retrieve search results');
  }
};

/**
 * GET /api/search/projects
 * Search projects by name or location
 */
const searchProjects = async (req, res) => {
  try {
    const query = String(req.query.query || '').trim();
    const location = String(req.query.location || '').trim();

    if (!query && !location) {
      return res.status(400).json(formatResponse(false, 'Query or location parameter is required'));
    }

    let projects;
    if (query) {
      projects = await Project.search(`%${query}%`);
    } else {
      projects = await Project.searchByLocation(`%${location}%`);
    }

    res.status(200).json(formatResponse(true, 'Projects found', projects));
  } catch (error) {
    return respondWithError(res, error, 'Failed to search projects');
  }
};

/**
 * GET /api/search/rooms
 * Search rooms by name, type, or floor
 */
const searchRooms = async (req, res) => {
  try {
    const query = String(req.query.query || '').trim();
    const roomType = String(req.query.roomType || '').trim();
    const floorId = req.query.floorId;
    const capacity = req.query.capacity;
    const parsedFloorId = floorId === undefined ? undefined : toInteger(floorId);
    const parsedCapacity = capacity === undefined ? undefined : toInteger(capacity);

    if (!query && !roomType && !floorId && !capacity) {
      return res.status(400).json(formatResponse(false, 'At least one search parameter is required'));
    }

    if (floorId !== undefined && parsedFloorId === null) {
      return res.status(400).json(formatResponse(false, 'floorId must be an integer'));
    }

    if (capacity !== undefined && (parsedCapacity === null || parsedCapacity < 0)) {
      return res.status(400).json(formatResponse(false, 'capacity must be a non-negative integer'));
    }

    let rooms;

    if (query) {
      rooms = await Room.search(`%${query}%`);
    } else if (roomType && parsedCapacity !== undefined) {
      rooms = await Room.findByTypeAndCapacity(roomType, parsedCapacity);
    } else if (roomType) {
      rooms = await Room.findByType(roomType);
    } else if (parsedFloorId !== undefined) {
      rooms = await Room.findByFloorId(parsedFloorId);
    } else {
      rooms = await Room.findByCapacity(parsedCapacity);
    }

    res.status(200).json(formatResponse(true, 'Rooms found', rooms));
  } catch (error) {
    return respondWithError(res, error, 'Failed to search rooms');
  }
};

/**
 * GET /api/search/nearby
 * Find rooms near a location (GPS coordinates)
 */
const searchNearby = async (req, res) => {
  try {
    const { latitude, longitude, radius } = req.query;
    const parsedLatitude = toFiniteNumber(latitude);
    const parsedLongitude = toFiniteNumber(longitude);
    const radiusMeters = radius === undefined ? 500 : toFiniteNumber(radius);

    if (!latitude || !longitude) {
      return res.status(400).json(formatResponse(false, 'Latitude and longitude are required'));
    }

    if (parsedLatitude === null || parsedLongitude === null) {
      return res.status(400).json(formatResponse(false, 'Latitude and longitude must be valid numbers'));
    }

    if (parsedLatitude < -90 || parsedLatitude > 90 || parsedLongitude < -180 || parsedLongitude > 180) {
      return res.status(400).json(formatResponse(false, 'Latitude or longitude is out of valid range'));
    }

    if (radiusMeters === null || radiusMeters <= 0) {
      return res.status(400).json(formatResponse(false, 'Radius must be a positive number in meters'));
    }

    const searchRadius = radiusMeters / 1000; // Convert meters to kilometers for SQL formula

    const rooms = await Room.findNearby(
      parsedLatitude,
      parsedLongitude,
      searchRadius
    );

    res.status(200).json(formatResponse(true, 'Nearby rooms found', rooms));
  } catch (error) {
    return respondWithError(res, error, 'Failed to search nearby rooms');
  }
};

/**
 * GET /api/search/availability
 * Search available rooms for a given time slot
 */
const searchAvailableRooms = async (req, res) => {
  try {
    const { date, startTime, endTime, capacity, roomType } = req.query;
    const parsedCapacity = capacity === undefined ? undefined : toInteger(capacity);

    if (!date || !startTime || !endTime) {
      return res
        .status(400)
        .json(formatResponse(false, 'Date, startTime, and endTime are required'));
    }

    if (!isValidTimeString(startTime) || !isValidTimeString(endTime)) {
      return res.status(400).json(formatResponse(false, 'startTime and endTime must be in HH:MM or HH:MM:SS format'));
    }

    const day = dateToDayName(date);
    if (!day) {
      return res.status(400).json(formatResponse(false, 'date must be a valid ISO date string'));
    }

    const normalizedStartTime = normalizeTimeString(startTime);
    const normalizedEndTime = normalizeTimeString(endTime);
    if (normalizedStartTime >= normalizedEndTime) {
      return res.status(400).json(formatResponse(false, 'startTime must be earlier than endTime'));
    }

    if (parsedCapacity !== undefined && (parsedCapacity === null || parsedCapacity < 0)) {
      return res.status(400).json(formatResponse(false, 'capacity must be a non-negative integer'));
    }

    // Filter: Get rooms by type and capacity first
    let rooms = [];
    if (roomType && parsedCapacity !== undefined) {
      rooms = await Room.findByTypeAndCapacity(roomType, parsedCapacity);
    } else if (roomType) {
      rooms = await Room.findByType(roomType);
    } else if (parsedCapacity !== undefined) {
      rooms = await Room.findByCapacity(parsedCapacity);
    } else {
      rooms = await Room.findAll();
    }

    // Then check availability for each room
    const availableRooms = [];
    for (const room of rooms) {
      const isAvailable = await Room.checkAvailability(
        room.id,
        day,
        normalizedStartTime,
        normalizedEndTime
      );
      if (isAvailable) {
        availableRooms.push(room);
      }
    }

    res.status(200).json(formatResponse(true, 'Available rooms found', availableRooms));
  } catch (error) {
    return respondWithError(res, error, 'Failed to search room availability');
  }
};

/**
 * POST /api/search
 * ML-based semantic search using RAG (Retrieval-Augmented Generation)
 * Queries external ML service for natural language campus questions
 */
const mlSearch = async (req, res) => {
  try {
    const query = String(req.body.query || '').trim();
    const parsedProjectId = toInteger(req.body.projectId);

    // Validate required fields
    if (!query) {
      return res.status(400).json(formatResponse(false, 'Query is required and must be a non-empty string'));
    }

    if (parsedProjectId === null) {
      return res.status(400).json(formatResponse(false, 'Valid projectId is required'));
    }

    // Verify project exists before querying ML service
    const project = await Project.getPublishedById(parsedProjectId);
    if (!project) {
      return res.status(404).json(formatResponse(false, `Project with ID ${parsedProjectId} not found`));
    }

    // Query ML service
    const mlResult = await queryML(query, parsedProjectId);

    res.status(200).json(
      formatResponse(true, 'Query processed successfully', {
        query,
        projectId: parsedProjectId,
        projectTitle: project.title,
        answer: mlResult.answer,
        confidence: mlResult.confidence,
        context: mlResult.context,
        sources: mlResult.sources,
        timestamp: new Date().toISOString(),
      })
    );
  } catch (error) {
    console.error('ML Search error:', error);

    // Determine appropriate HTTP status code
    let statusCode = 500;
    if (error.message.includes('not found')) {
      statusCode = 404;
    } else if (error.message.includes('unavailable') || error.message.includes('timeout')) {
      statusCode = 503;
    } else if (error.message.includes('required')) {
      statusCode = 400;
    }

    res.status(statusCode).json(formatResponse(false, error.message));
  }
};

/**
 * GET /api/search/ml/health
 * Health check for ML service
 */
const mlHealthCheck = async (req, res) => {
  try {
    const isHealthy = await healthCheck();

    if (isHealthy) {
      res.status(200).json(
        formatResponse(true, 'ML service is healthy', {
          service: 'ml-service',
          status: 'operational',
          timestamp: new Date().toISOString(),
        })
      );
    } else {
      res.status(503).json(
        formatResponse(false, 'ML service is unavailable', {
          service: 'ml-service',
          status: 'unavailable',
          timestamp: new Date().toISOString(),
        })
      );
    }
  } catch (error) {
    res.status(503).json(
      formatResponse(false, 'Failed to check ML service health', {
        service: 'ml-service',
        status: 'unavailable',
        timestamp: new Date().toISOString(),
      })
    );
  }
};

module.exports = {
  globalSearch,
  searchProjects,
  searchRooms,
  searchNearby,
  searchAvailableRooms,
  mlSearch,
  mlHealthCheck,
};
