/**
 * Public Controller
 * Handles read-only public APIs for campus layout viewing
 */

const ProjectModel = require('../models/projectModel');
const ProjectLinkModel = require('../models/projectLinkModel');
const BlockModel = require('../models/blockModel');
const FloorModel = require('../models/floorModel');
const RoomModel = require('../models/roomModel');
const { formatResponse } = require('../utils/responseFormatter');

const respondWithError = (res, error, fallbackMessage) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

/**
 * GET /api/public/:token
 * Get project and all related data (blocks, floors, rooms) via share token
 * @access Public - No authentication required
 */
const getProjectByToken = async (req, res) => {
  const { token } = req.params;

  // Validate token format (UUID v4 format check)
  if (!token || typeof token !== 'string' || token.trim().length === 0) {
    return res.status(400).json(formatResponse(false, 'Invalid or missing share token'));
  }

  try {
    // Verify token exists
    const projectLink = await ProjectLinkModel.getByToken(token);
    if (!projectLink) {
      return res.status(404).json(formatResponse(false, 'Share token not found or expired'));
    }

    // Get project details
    const project = await ProjectModel.getById(projectLink.project_id);
    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    // Get all blocks for project
    const blocks = await BlockModel.list({ project_id: project.id });

    // Build hierarchical structure with blocks, floors, and rooms
    const projectStructure = {
      id: project.id,
      title: project.title,
      canvas_width: project.canvas_width,
      canvas_height: project.canvas_height,
      bounds: {
        top_left: { lat: project.top_left_lat, lng: project.top_left_lng },
        bottom_right: { lat: project.bottom_right_lat, lng: project.bottom_right_lng },
        min_lat: project.bottom_right_lat,
        max_lat: project.top_left_lat,
        min_lng: project.top_left_lng,
        max_lng: project.bottom_right_lng,
      },
      created_at: project.created_at,
      blocks: [],
    };

    // Fetch floors and rooms for each block
    for (const block of blocks) {
      const floors = await FloorModel.list({ block_id: block.id });
      const blockData = {
        id: block.id,
        project_id: block.project_id,
        name: block.name,
        type: block.type || 'block',
        position: { x: block.x, y: block.y },
        dimensions: { width: block.width, height: block.height },
        floors: [],
      };

      // Fetch rooms for each floor
      for (const floor of floors) {
        const rooms = await RoomModel.list({ floor_id: floor.id });
        const floorData = {
          id: floor.id,
          block_id: floor.block_id,
          floor_number: floor.floor_number,
          position: { x: null, y: null },
          dimensions: { width: null, height: null },
          rooms: rooms.map((r) => ({
            id: r.id,
            floor_id: r.floor_id,
            name: r.name,
            room_type: r.room_type,
            branch: r.branch,
            position: { x: r.x, y: r.y },
            dimensions: { width: r.width, height: r.height },
            capacity: r.capacity,
            coordinates: { latitude: r.latitude, longitude: r.longitude },
            created_at: r.created_at,
          })),
        };

        blockData.floors.push(floorData);
      }

      projectStructure.blocks.push(blockData);
    }

    res.status(200).json(
      formatResponse(true, 'Project structure retrieved successfully', projectStructure)
    );
  } catch (error) {
    console.error('Get project by token error:', error);
    return respondWithError(res, error, 'Failed to retrieve project');
  }
};

/**
 * GET /api/public/block/:blockId
 * Get block details with all floors and rooms
 * @access Public - No authentication required
 */
const getBlockPublic = async (req, res) => {
  const { blockId } = req.params;

  // Validate block ID is numeric
  if (!Number.isInteger(Number(blockId))) {
    return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  }

  try {
    // Get block
    const block = await BlockModel.getById(blockId);
    if (!block) {
      return res.status(404).json(formatResponse(false, 'Block not found'));
    }

    // Get project info for context
    const project = await ProjectModel.getById(block.project_id);
    if (!project) {
      return res.status(404).json(formatResponse(false, 'Parent project not found'));
    }

    // Get all floors for block
    const floors = await FloorModel.list({ block_id: block.id });

    // Build block structure with floors and rooms
    const blockData = {
      id: block.id,
      project_id: block.project_id,
      project_title: project.title,
      name: block.name,
      type: block.type || 'block',
      position: { x: block.x, y: block.y },
      dimensions: { width: block.width, height: block.height },
      floors: [],
    };

    // Fetch rooms for each floor
    for (const floor of floors) {
      const rooms = await RoomModel.list({ floor_id: floor.id });
      const floorData = {
        id: floor.id,
        block_id: floor.block_id,
        floor_number: floor.floor_number,
        position: { x: null, y: null },
        dimensions: { width: null, height: null },
        rooms: rooms.map((r) => ({
          id: r.id,
          floor_id: r.floor_id,
          name: r.name,
          room_type: r.room_type,
          branch: r.branch,
          position: { x: r.x, y: r.y },
          dimensions: { width: r.width, height: r.height },
          capacity: r.capacity,
          coordinates: { latitude: r.latitude, longitude: r.longitude },
          created_at: r.created_at,
        })),
      };

      blockData.floors.push(floorData);
    }

    res.status(200).json(formatResponse(true, 'Block retrieved successfully', blockData));
  } catch (error) {
    console.error('Get block public error:', error);
    return respondWithError(res, error, 'Failed to retrieve block');
  }
};

/**
 * GET /api/public/floor/:floorId
 * Get floor details with all rooms
 * @access Public - No authentication required
 */
const getFloorPublic = async (req, res) => {
  const { floorId } = req.params;

  // Validate floor ID is numeric
  if (!Number.isInteger(Number(floorId))) {
    return res.status(400).json(formatResponse(false, 'Invalid floor ID'));
  }

  try {
    // Get floor
    const floor = await FloorModel.getById(floorId);
    if (!floor) {
      return res.status(404).json(formatResponse(false, 'Floor not found'));
    }

    // Get block info for context
    const block = await BlockModel.getById(floor.block_id);
    if (!block) {
      return res.status(404).json(formatResponse(false, 'Parent block not found'));
    }

    const project = await ProjectModel.getById(block.project_id);
    if (!project) {
      return res.status(404).json(formatResponse(false, 'Parent project not found'));
    }

    // Get all rooms for floor
    const rooms = await RoomModel.list({ floor_id: floor.id });

    // Build floor structure with rooms
    const floorData = {
      id: floor.id,
      block_id: floor.block_id,
      block_name: block.name,
      project_id: project.id,
      project_title: project.title,
      floor_number: floor.floor_number,
      position: { x: null, y: null },
      dimensions: { width: null, height: null },
      rooms: rooms.map((r) => ({
        id: r.id,
        floor_id: r.floor_id,
        name: r.name,
        room_type: r.room_type,
        branch: r.branch,
        position: { x: r.x, y: r.y },
        dimensions: { width: r.width, height: r.height },
        capacity: r.capacity,
        coordinates: { latitude: r.latitude, longitude: r.longitude },
        created_at: r.created_at,
      })),
    };

    res.status(200).json(formatResponse(true, 'Floor retrieved successfully', floorData));
  } catch (error) {
    console.error('Get floor public error:', error);
    return respondWithError(res, error, 'Failed to retrieve floor');
  }
};

module.exports = {
  getProjectByToken,
  getBlockPublic,
  getFloorPublic,
};
