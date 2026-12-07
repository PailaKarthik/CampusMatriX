/**
 * Block Controller
 * Handles building block operations with input validation
 */

const BlockModel = require('../models/blockModel');
const ProjectModel = require('../models/projectModel');
const { formatResponse } = require('../utils/responseFormatter');

const parseNumber = (value) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
};

const fitsCanvas = (project, { x, y, width, height }) =>
  x >= 0 && y >= 0 && width > 0 && height > 0 &&
  (!project.canvas_width || x + width <= project.canvas_width) &&
  (!project.canvas_height || y + height <= project.canvas_height);

const parseRotation = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  const normalized = Math.round(parsed) % 360;
  return normalized < 0 ? normalized + 360 : normalized;
};

const parseCurve = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(-2000, Math.min(2000, Math.round(parsed)));
};

const parseColor = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') return null;
  const hex = value.trim().toLowerCase();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(hex)) return null;
  return hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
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
  const rotation = parseRotation(req.body.rotation);
  const curve = parseCurve(req.body.curve);
  const color = parseColor(req.body.color);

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

  if (rotation === null) {
    return res.status(400).json(formatResponse(false, 'Rotation must be a number of degrees'));
  }

  if (curve === null) {
    return res.status(400).json(formatResponse(false, 'Curve bend must be a number'));
  }

  if (color === null) {
    return res.status(400).json(formatResponse(false, 'Color must be a hex value like #4f74ff'));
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
    if (!fitsCanvas(project, { x, y, width, height })) {
      return res.status(400).json(formatResponse(false, 'Place the entire component within the campus map'));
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
      rotation: rotation ?? 0,
      curve: curve ?? 0,
      color: color ?? null,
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
        rotation: Number(block.rotation ?? 0),
        curve: Number(block.curve ?? 0),
        color: block.color || null,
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
      rotation: Number(b.rotation ?? 0),
      curve: Number(b.curve ?? 0),
      color: b.color || null,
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
  const rotation = parseRotation(req.body.rotation);
  const curve = parseCurve(req.body.curve);
  const color = parseColor(req.body.color);

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  }

  // Validate at least one field is provided
  if (name === undefined && type === undefined && shape === undefined && rawX === undefined && rawY === undefined && rawWidth === undefined && rawHeight === undefined && req.body.rotation === undefined && req.body.curve === undefined && req.body.color === undefined) {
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

  if (rotation === null) {
    return res.status(400).json(formatResponse(false, 'Rotation must be a number of degrees'));
  }

  if (curve === null) {
    return res.status(400).json(formatResponse(false, 'Curve bend must be a number'));
  }

  if (color === null) {
    return res.status(400).json(formatResponse(false, 'Color must be a hex value like #4f74ff'));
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
    // Verify block exists and user owns the project — one query.
    const scope = await BlockModel.getScope(id);
    if (!scope) {
      return res.status(404).json(formatResponse(false, 'Block not found'));
    }

    if (scope.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to modify this block'));
    }

    if ([x, y, width, height].some((value) => value !== undefined) &&
        !fitsCanvas(scope, { x: Number(x ?? scope.x), y: Number(y ?? scope.y), width: Number(width ?? scope.width), height: Number(height ?? scope.height) })) {
      return res.status(400).json(formatResponse(false, 'Place the entire component within the campus map'));
    }
    const updatedBlock = await BlockModel.update(id, {
      name: name !== undefined ? name.trim() : undefined,
      type: type !== undefined ? type.trim() : undefined,
      shape: shape !== undefined ? shape.trim() : undefined,
      x,
      y,
      width,
      height,
      rotation,
      curve,
      color,
    });

    if (!updatedBlock) {
      return res.status(500).json(formatResponse(false, 'Failed to update block'));
    }

    res.status(200).json(
      formatResponse(true, 'Block updated successfully', {
        id: updatedBlock.id,
        project_id: updatedBlock.project_id,
        name: updatedBlock.name,
        type: updatedBlock.type,
        shape: updatedBlock.shape || 'rectangle',
        position: { x: updatedBlock.x, y: updatedBlock.y },
        dimensions: { width: updatedBlock.width, height: updatedBlock.height },
        rotation: Number(updatedBlock.rotation ?? 0),
        curve: Number(updatedBlock.curve ?? 0),
        color: updatedBlock.color || null,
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
    // Verify block exists and user owns the project — one query.
    const scope = await BlockModel.getScope(id);
    if (!scope) {
      return res.status(404).json(formatResponse(false, 'Block not found'));
    }

    if (scope.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to delete this block'));
    }

    await BlockModel.delete(id);

    res.status(200).json(formatResponse(true, 'Block deleted successfully'));
  } catch (error) {
    console.error('Delete block error:', error);
    return respondWithError(res, error, 'Failed to delete block');
  }
};

/**
 * POST /api/blocks/:id/duplicate
 * Deep-copy a block with all of its floors and rooms in one transaction.
 * @access Private - JWT required, project owner only
 */
const duplicateBlock = async (req, res) => {
  const { id } = req.params;
  const { name } = req.body;
  const rawX = req.body.x ?? req.body.position?.x;
  const rawY = req.body.y ?? req.body.position?.y;

  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  }
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    return res.status(400).json(formatResponse(false, 'Block name must be a non-empty string'));
  }
  const x = rawX === undefined ? undefined : parseNumber(rawX);
  const y = rawY === undefined ? undefined : parseNumber(rawY);
  if ((rawX !== undefined && x === null) || (rawY !== undefined && y === null)) {
    return res.status(400).json(formatResponse(false, 'Coordinates must be numbers'));
  }

  try {
    const { block, floors, rooms } = await BlockModel.duplicate(
      id, { name, x, y }, req.user.userId
    );
    res.status(201).json(
      formatResponse(true, 'Block duplicated successfully', {
        id: block.id,
        project_id: block.project_id,
        name: block.name,
        type: block.type,
        shape: block.shape || 'rectangle',
        position: { x: block.x, y: block.y },
        dimensions: { width: block.width, height: block.height },
        rotation: Number(block.rotation ?? 0),
        curve: Number(block.curve ?? 0),
        color: block.color || null,
        counts: { floors, rooms },
      })
    );
  } catch (error) {
    console.error('Duplicate block error:', error);
    return respondWithError(res, error, 'Failed to duplicate block');
  }
};

module.exports = {
  createBlock,
  getProjectBlocks,
  updateBlock,
  deleteBlock,
  duplicateBlock,
};
