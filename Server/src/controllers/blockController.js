/**
 * Block Controller
 * Handles building block operations with input validation
 */

const BlockModel = require('../models/blockModel');
const ProjectModel = require('../models/projectModel');
const { formatResponse } = require('../utils/responseFormatter');

const parseNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const respondWithError = (res, error, fallbackMessage) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  return res.status(status).json(formatResponse(false, error?.message || fallbackMessage));
};

/**
 * POST /api/blocks
 * Create a new block
 * @access Private - JWT required, project owner only
 */
const createBlock = async (req, res) => {
  const { project_id, name, type, shape } = req.body;
  const rawX = req.body.x ?? req.body.position?.x;
  const rawY = req.body.y ?? req.body.position?.y;
  const rawWidth = req.body.width ?? req.body.dimensions?.width;
  const rawHeight = req.body.height ?? req.body.dimensions?.height;

  // Validate required fields
  if (!project_id || !name || rawX === undefined || rawY === undefined || rawWidth === undefined || rawHeight === undefined) {
    return res.status(400).json(
      formatResponse(false, 'Project ID, name, x, y, width, and height are required')
    );
  }

  const projectId = Number(project_id);
  const x = parseNumber(rawX);
  const y = parseNumber(rawY);
  const width = parseNumber(rawWidth);
  const height = parseNumber(rawHeight);

  // Validate IDs are numeric
  if (!Number.isInteger(projectId)) {
    return res.status(400).json(formatResponse(false, 'Invalid project ID'));
  }

  // Validate name is a string and not empty
  if (typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json(formatResponse(false, 'Block name must be a non-empty string'));
  }

  // Validate coordinates and dimensions are numbers
  if (x === null || y === null || width === null || height === null) {
    return res.status(400).json(formatResponse(false, 'Coordinates and dimensions must be numbers'));
  }

  // Validate dimensions are positive
  if (width <= 0 || height <= 0) {
    return res.status(400).json(formatResponse(false, 'Width and height must be positive numbers'));
  }

  try {
    // Verify project exists and user owns it
    const project = await ProjectModel.getById(projectId);
    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to create block in this project'));
    }

    // Create block
    const blockId = await BlockModel.create({
      project_id: projectId,
      name: name.trim(),
      type: type || 'block',
      shape: shape || 'rectangle',
      x,
      y,
      width,
      height,
    });

    const block = await BlockModel.getById(blockId);

    res.status(201).json(
      formatResponse(true, 'Block created successfully', {
        id: block.id,
        project_id: block.project_id,
        name: block.name,
        type: block.type,
        shape: block.shape || 'rectangle',
        position: { x: block.x, y: block.y },
        dimensions: { width: block.width, height: block.height },
      })
    );
  } catch (error) {
    console.error('Create block error:', error);
    return respondWithError(res, error, 'Failed to create block');
  }
};

/**
 * GET /api/projects/:id/blocks
 * Get all blocks for a specific project
 * @access Private - JWT required, project owner only
 */
const getProjectBlocks = async (req, res) => {
  const { id: project_id } = req.params;

  // Validate project ID is numeric
  if (!Number.isInteger(Number(project_id))) {
    return res.status(400).json(formatResponse(false, 'Invalid project ID'));
  }

  try {
    // Verify project exists and user owns it
    const project = await ProjectModel.getById(project_id);
    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to access this project'));
    }

    const blocks = await BlockModel.list({ project_id });

    const formattedBlocks = blocks.map((b) => ({
      id: b.id,
      project_id: b.project_id,
      name: b.name,
      type: b.type,
      shape: b.shape || 'rectangle',
      position: { x: b.x, y: b.y },
      dimensions: { width: b.width, height: b.height },
    }));

    res.status(200).json(
      formatResponse(true, 'Blocks retrieved successfully', formattedBlocks)
    );
  } catch (error) {
    console.error('Get project blocks error:', error);
    return respondWithError(res, error, 'Failed to retrieve blocks');
  }
};

/**
 * PUT /api/blocks/:id
 * Update block
 * @access Private - JWT required, project owner only
 */
const updateBlock = async (req, res) => {
  const { id } = req.params;
  const { name, type, shape } = req.body;
  const rawX = req.body.x ?? req.body.position?.x;
  const rawY = req.body.y ?? req.body.position?.y;
  const rawWidth = req.body.width ?? req.body.dimensions?.width;
  const rawHeight = req.body.height ?? req.body.dimensions?.height;
  const x = rawX === undefined ? undefined : parseNumber(rawX);
  const y = rawY === undefined ? undefined : parseNumber(rawY);
  const width = rawWidth === undefined ? undefined : parseNumber(rawWidth);
  const height = rawHeight === undefined ? undefined : parseNumber(rawHeight);

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  }

  // Validate at least one field is provided
  if (name === undefined && type === undefined && shape === undefined && rawX === undefined && rawY === undefined && rawWidth === undefined && rawHeight === undefined) {
    return res.status(400).json(formatResponse(false, 'At least one field must be provided for update'));
  }

  // Validate field types if provided
  if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0)) {
    return res.status(400).json(formatResponse(false, 'Block name must be a non-empty string'));
  }

  if (type !== undefined && (typeof type !== 'string' || type.trim().length === 0)) {
    return res.status(400).json(formatResponse(false, 'Block type must be a non-empty string'));
  }

  if (shape !== undefined && (typeof shape !== 'string' || shape.trim().length === 0)) {
    return res.status(400).json(formatResponse(false, 'Block shape must be a non-empty string'));
  }

  if ((rawX !== undefined || rawY !== undefined || rawWidth !== undefined || rawHeight !== undefined)) {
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
  }

  try {
    // Verify block exists and user owns the project
    const block = await BlockModel.getById(id);
    if (!block) {
      return res.status(404).json(formatResponse(false, 'Block not found'));
    }

    const project = await ProjectModel.getById(block.project_id);
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to modify this block'));
    }

    const updated = await BlockModel.update(id, {
      name: name !== undefined ? name.trim() : undefined,
      type: type !== undefined ? type.trim() : undefined,
      shape: shape !== undefined ? shape.trim() : undefined,
      x,
      y,
      width,
      height,
    });

    if (!updated) {
      return res.status(500).json(formatResponse(false, 'Failed to update block'));
    }

    const updatedBlock = await BlockModel.getById(id);

    res.status(200).json(
      formatResponse(true, 'Block updated successfully', {
        id: updatedBlock.id,
        project_id: updatedBlock.project_id,
        name: updatedBlock.name,
        type: updatedBlock.type,
        shape: updatedBlock.shape || 'rectangle',
        position: { x: updatedBlock.x, y: updatedBlock.y },
        dimensions: { width: updatedBlock.width, height: updatedBlock.height },
      })
    );
  } catch (error) {
    console.error('Update block error:', error);
    return respondWithError(res, error, 'Failed to update block');
  }
};

/**
 * DELETE /api/blocks/:id
 * Delete block (cascades to floors and rooms)
 * @access Private - JWT required, project owner only
 */
const deleteBlock = async (req, res) => {
  const { id } = req.params;

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  }

  try {
    // Verify block exists and user owns the project
    const block = await BlockModel.getById(id);
    if (!block) {
      return res.status(404).json(formatResponse(false, 'Block not found'));
    }

    const project = await ProjectModel.getById(block.project_id);
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to delete this block'));
    }

    await BlockModel.delete(id);

    res.status(200).json(formatResponse(true, 'Block deleted successfully'));
  } catch (error) {
    console.error('Delete block error:', error);
    return respondWithError(res, error, 'Failed to delete block');
  }
};

module.exports = {
  createBlock,
  getProjectBlocks,
  updateBlock,
  deleteBlock,
};
