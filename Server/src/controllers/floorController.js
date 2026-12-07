/**
 * Floor Controller
 * Handles floor-level operations with input validation
 */

const FloorModel = require('../models/floorModel');
const BlockModel = require('../models/blockModel');
const { formatResponse } = require('../utils/responseFormatter');

const respondWithError = (res, error, fallbackMessage) => {
  if (error.code === '23505') return res.status(409).json(formatResponse(false, 'This building already has that floor'));
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

/**
 * POST /api/floors
 * Create a new floor
 * @access Private - JWT required, project owner only
 */
const createFloor = async (req, res) => {
  const { block_id, floor_number } = req.body;

  // Validate required fields
  if (!block_id || floor_number === undefined) {
    return res.status(400).json(
      formatResponse(false, 'Block ID and floor number are required')
    );
  }

  // Validate IDs and floor number are numeric
  if (!Number.isInteger(Number(block_id))) {
    return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  }

  if (!Number.isInteger(floor_number)) {
    return res.status(400).json(formatResponse(false, 'Floor number must be an integer'));
  }

  try {
    // Verify block exists and user owns the project — one query.
    const scope = await BlockModel.getScope(block_id);
    if (!scope) {
      return res.status(404).json(formatResponse(false, 'Block not found'));
    }

    if (scope.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to create floor in this block'));
    }

    // Create floor
    const floorId = await FloorModel.create({
      block_id,
      floor_number,
    });

    const floor = await FloorModel.getById(floorId);

    res.status(201).json(
      formatResponse(true, 'Floor created successfully', {
        id: floor.id,
        block_id: floor.block_id,
        floor_number: floor.floor_number,
      })
    );
  } catch (error) {
    console.error('Create floor error:', error);
    return respondWithError(res, error, 'Failed to create floor');
  }
};

/**
 * GET /api/blocks/:id/floors
 * Get all floors for a specific block
 * @access Private - JWT required, project owner only
 */
const getBlockFloors = async (req, res) => {
  const { id: block_id } = req.params;

  // Validate block ID is numeric
  if (!Number.isInteger(Number(block_id))) {
    return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  }

  try {
    // Verify block exists and user owns the project — one query.
    const scope = await BlockModel.getScope(block_id);
    if (!scope) {
      return res.status(404).json(formatResponse(false, 'Block not found'));
    }

    if (scope.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to access this block'));
    }

    const floors = await FloorModel.list({ block_id });

    const formattedFloors = floors.map((f) => ({
      id: f.id,
      block_id: f.block_id,
      floor_number: f.floor_number,
    }));

    res.status(200).json({
      ...formatResponse(true, 'Floors retrieved successfully', formattedFloors),
      building: { name: scope.name, projectId: scope.project_id },
    });
  } catch (error) {
    console.error('Get block floors error:', error);
    return respondWithError(res, error, 'Failed to retrieve floors');
  }
};

/**
 * PUT /api/floors/:id
 * Update floor
 * @access Private - JWT required, project owner only
 */
const updateFloor = async (req, res) => {
  const { id } = req.params;
  const { floor_number } = req.body;

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid floor ID'));
  }

  // Validate field is provided
  if (floor_number === undefined) {
    return res.status(400).json(formatResponse(false, 'Floor number must be provided for update'));
  }

  // Validate floor number is integer
  if (!Number.isInteger(floor_number)) {
    return res.status(400).json(formatResponse(false, 'Floor number must be an integer'));
  }

  try {
    // Verify floor exists and user owns the project — one query.
    const scope = await FloorModel.getScope(id);
    if (!scope) {
      return res.status(404).json(formatResponse(false, 'Floor not found'));
    }

    if (scope.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to modify this floor'));
    }

    const updated = await FloorModel.update(id, { floor_number });

    if (!updated) {
      return res.status(500).json(formatResponse(false, 'Failed to update floor'));
    }

    const updatedFloor = await FloorModel.getById(id);

    res.status(200).json(
      formatResponse(true, 'Floor updated successfully', {
        id: updatedFloor.id,
        block_id: updatedFloor.block_id,
        floor_number: updatedFloor.floor_number,
      })
    );
  } catch (error) {
    console.error('Update floor error:', error);
    return respondWithError(res, error, 'Failed to update floor');
  }
};

/**
 * DELETE /api/floors/:id
 * Delete floor (cascades to rooms)
 * @access Private - JWT required, project owner only
 */
const deleteFloor = async (req, res) => {
  const { id } = req.params;

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid floor ID'));
  }

  try {
    // Verify floor exists and user owns the project — one query.
    const scope = await FloorModel.getScope(id);
    if (!scope) {
      return res.status(404).json(formatResponse(false, 'Floor not found'));
    }

    if (scope.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to delete this floor'));
    }

    await FloorModel.delete(id);

    res.status(200).json(formatResponse(true, 'Floor deleted successfully'));
  } catch (error) {
    console.error('Delete floor error:', error);
    return respondWithError(res, error, 'Failed to delete floor');
  }
};

const formatRoom = (r) => ({
  id: r.id,
  floor_id: r.floor_id,
  name: r.name,
  room_type: r.room_type,
  branch: r.branch,
  time_table: r.time_table,
  position: { x: r.x, y: r.y },
  dimensions: { width: r.width, height: r.height },
  rotation: Number(r.rotation ?? 0),
  color: r.color || null,
  capacity: r.capacity,
  coordinates: { latitude: r.latitude, longitude: r.longitude },
  created_at: r.created_at,
});

/**
 * POST /api/floors/:id/duplicate
 * Copy a floor with all of its rooms in one transaction.
 * @access Private - JWT required, project owner only
 */
const duplicateFloor = async (req, res) => {
  const { id } = req.params;
  const { floor_number } = req.body;

  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid floor ID'));
  }
  if (floor_number !== undefined && !Number.isInteger(floor_number)) {
    return res.status(400).json(formatResponse(false, 'Floor number must be an integer'));
  }

  try {
    const { floor, rooms } = await FloorModel.duplicate(id, { floor_number }, req.user.userId);
    res.status(201).json(
      formatResponse(true, 'Floor duplicated successfully', {
        floor: { id: floor.id, block_id: floor.block_id, floor_number: floor.floor_number },
        rooms: rooms.map(formatRoom),
        counts: { rooms: rooms.length },
      })
    );
  } catch (error) {
    console.error('Duplicate floor error:', error);
    return respondWithError(res, error, 'Failed to duplicate floor');
  }
};

module.exports = {
  createFloor,
  getBlockFloors,
  updateFloor,
  deleteFloor,
  duplicateFloor,
};
