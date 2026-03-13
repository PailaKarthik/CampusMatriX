/**
 * Project Controller
 * Handles project management and campus layout operations
 */

const ProjectModel = require('../models/projectModel');
const ProjectLinkModel = require('../models/projectLinkModel');
const BlockModel = require('../models/blockModel');
const { config } = require('../config/env');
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
 * POST /api/projects
 * Create a new project
 * @access Private - JWT required
 */
const createProject = async (req, res) => {
  const { title, canvas_width, canvas_height, top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng } = req.body;
  const parsedCanvasWidth = parseNumber(canvas_width);
  const parsedCanvasHeight = parseNumber(canvas_height);

  // Validate required fields
  if (!title || canvas_width === undefined || canvas_height === undefined) {
    return res.status(400).json(
      formatResponse(false, 'Title, canvas_width, and canvas_height are required')
    );
  }

  // Validate canvas dimensions
  if (parsedCanvasWidth === null || parsedCanvasHeight === null || parsedCanvasWidth <= 0 || parsedCanvasHeight <= 0) {
    return res.status(400).json(
      formatResponse(false, 'Canvas dimensions must be positive numbers')
    );
  }

  try {
    const projectId = await ProjectModel.create({
      owner_id: req.user.userId,
      title,
      canvas_width: parsedCanvasWidth,
      canvas_height: parsedCanvasHeight,
      top_left_lat: top_left_lat || null,
      top_left_lng: top_left_lng || null,
      bottom_right_lat: bottom_right_lat || null,
      bottom_right_lng: bottom_right_lng || null,
    });

    const project = await ProjectModel.getById(projectId);
    res.status(201).json(
      formatResponse(true, 'Project created successfully', {
        id: project.id,
        title: project.title,
        owner_id: project.owner_id,
        canvas_width: project.canvas_width,
        canvas_height: project.canvas_height,
        bounds: {
          top_left: { lat: project.top_left_lat, lng: project.top_left_lng },
          bottom_right: { lat: project.bottom_right_lat, lng: project.bottom_right_lng },
        },
        created_at: project.created_at,
      })
    );
  } catch (error) {
    console.error('Create project error:', error);
    return respondWithError(res, error, 'Failed to create project');
  }
};

/**
 * GET /api/projects
 * Get all projects for authenticated user
 * @access Private - JWT required
 */
const listProjects = async (req, res) => {
  try {
    console.log('📂 [PROJECTS] Listing projects...')
    console.log('📂 [PROJECTS] Authenticated user:', req.user)
    
    if (!req.user || !req.user.userId) {
      console.error('📂 [PROJECTS] ❌ User not authenticated in request')
      return res.status(401).json(formatResponse(false, 'Authentication required'));
    }

    console.log('📂 [PROJECTS] Fetching from database for user:', req.user.userId)
    const projects = await ProjectModel.list({ owner_id: req.user.userId });
    
    console.log('📂 [PROJECTS] ✅ Found', projects.length, 'projects')

    const formattedProjects = projects.map((p) => ({
      id: p.id,
      title: p.title,
      owner_id: p.owner_id,
      canvas_width: p.canvas_width,
      canvas_height: p.canvas_height,
      bounds: {
        top_left: { lat: p.top_left_lat, lng: p.top_left_lng },
        bottom_right: { lat: p.bottom_right_lat, lng: p.bottom_right_lng },
      },
      created_at: p.created_at,
    }));

    console.log('📂 [PROJECTS] ✅ Returning formatted projects')
    res.status(200).json(
      formatResponse(true, 'Projects retrieved successfully', formattedProjects)
    );
  } catch (error) {
    console.error('📂 [PROJECTS] ❌ Error:', error);
    return respondWithError(res, error, 'Failed to list projects');
  }
};

/**
 * GET /api/projects/:id
 * Get project by ID
 * @access Private - JWT required
 */
const getProject = async (req, res) => {
  const { id } = req.params;

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid project ID'));
  }

  try {
    const project = await ProjectModel.getById(id);

    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    // Verify user owns the project
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to access this project'));
    }

    res.status(200).json(
      formatResponse(true, 'Project retrieved successfully', {
        id: project.id,
        title: project.title,
        owner_id: project.owner_id,
        canvas_width: project.canvas_width,
        canvas_height: project.canvas_height,
        bounds: {
          top_left: { lat: project.top_left_lat, lng: project.top_left_lng },
          bottom_right: { lat: project.bottom_right_lat, lng: project.bottom_right_lng },
        },
        created_at: project.created_at,
      })
    );
  } catch (error) {
    console.error('Get project error:', error);
    return respondWithError(res, error, 'Failed to retrieve project');
  }
};

/**
 * PUT /api/projects/:id/bounds
 * Update project map bounds (geographic boundaries)
 * @access Private - JWT required, owner only
 */
const updateProjectBounds = async (req, res) => {
  const { id } = req.params;
  const { top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng } = req.body;
  const parsedTopLeftLat = parseNumber(top_left_lat);
  const parsedTopLeftLng = parseNumber(top_left_lng);
  const parsedBottomRightLat = parseNumber(bottom_right_lat);
  const parsedBottomRightLng = parseNumber(bottom_right_lng);

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid project ID'));
  }

  // Validate bounds provided
  if (
    top_left_lat === undefined ||
    top_left_lng === undefined ||
    bottom_right_lat === undefined ||
    bottom_right_lng === undefined
  ) {
    return res.status(400).json(
      formatResponse(false, 'All boundary coordinates (top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng) are required')
    );
  }

  // Validate coordinates are numbers within valid ranges
  const coords = [parsedTopLeftLat, parsedTopLeftLng, parsedBottomRightLat, parsedBottomRightLng];
  if (coords.includes(null)) {
    return res.status(400).json(formatResponse(false, 'Coordinates must be valid numbers'));
  }

  if (Math.abs(parsedTopLeftLat) > 90 || Math.abs(parsedBottomRightLat) > 90) {
    return res.status(400).json(formatResponse(false, 'Latitude must be between -90 and 90'));
  }

  if (Math.abs(parsedTopLeftLng) > 180 || Math.abs(parsedBottomRightLng) > 180) {
    return res.status(400).json(formatResponse(false, 'Longitude must be between -180 and 180'));
  }

  try {
    const project = await ProjectModel.getById(id);

    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    // Verify user owns the project
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to modify this project'));
    }

    const updated = await ProjectModel.update(id, {
      top_left_lat: parsedTopLeftLat,
      top_left_lng: parsedTopLeftLng,
      bottom_right_lat: parsedBottomRightLat,
      bottom_right_lng: parsedBottomRightLng,
    });

    if (!updated) {
      return res.status(500).json(formatResponse(false, 'Failed to update project bounds'));
    }

    const updatedProject = await ProjectModel.getById(id);

    res.status(200).json(
      formatResponse(true, 'Project bounds updated successfully', {
        id: updatedProject.id,
        title: updatedProject.title,
        bounds: {
          top_left: { lat: updatedProject.top_left_lat, lng: updatedProject.top_left_lng },
          bottom_right: { lat: updatedProject.bottom_right_lat, lng: updatedProject.bottom_right_lng },
          top_left_lat: updatedProject.top_left_lat,
          top_left_lng: updatedProject.top_left_lng,
          bottom_right_lat: updatedProject.bottom_right_lat,
          bottom_right_lng: updatedProject.bottom_right_lng,
        },
      })
    );
  } catch (error) {
    console.error('Update project bounds error:', error);
    return respondWithError(res, error, 'Failed to update project bounds');
  }
};

/**
 * POST /api/projects/:id/publish
 * Generate public share link for project
 * @access Private - JWT required, owner only
 */
const generatePublicLink = async (req, res) => {
  const { id } = req.params;

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid project ID'));
  }

  try {
    const project = await ProjectModel.getById(id);

    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    // Verify user owns the project
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to publish this project'));
    }

    // Generate or retrieve existing public link
    // First check if link already exists
    const existingLinks = await ProjectLinkModel.list({ project_id: id });
    let publicLink;

    if (existingLinks && existingLinks.length > 0) {
      publicLink = existingLinks[0];
    } else {
      // Generate new token (UUID v4)
      const crypto = require('crypto');
      const token = crypto.randomUUID();

      const linkId = await ProjectLinkModel.create({
        project_id: id,
        token,
      });

      publicLink = await ProjectLinkModel.getById(linkId);
    }

    // Construct public URL
    const baseUrl = config.API_BASE_URL || `http://localhost:${config.PORT}`;
    const publicUrl = `${baseUrl}/api/public/${publicLink.token}`;

    res.status(200).json(
      formatResponse(true, 'Public link generated successfully', {
        project_id: id,
        token: publicLink.token,
        public_url: publicUrl,
        created_at: publicLink.created_at,
      })
    );
  } catch (error) {
    console.error('Generate public link error:', error);
    return respondWithError(res, error, 'Failed to generate public link');
  }
};

/**
 * DELETE /api/projects/:id
 * Delete a project
 * @access Private - JWT required, owner only
 */
const deleteProject = async (req, res) => {
  const { id } = req.params;

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid project ID'));
  }

  try {
    const project = await ProjectModel.getById(id);

    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    // Verify user owns the project
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to delete this project'));
    }

    // Delete project (cascade deletes blocks, floors, rooms, project_links)
    await ProjectModel.delete(id);

    res.status(200).json(
      formatResponse(true, 'Project deleted successfully', { id })
    );
  } catch (error) {
    console.error('Delete project error:', error);
    return respondWithError(res, error, 'Failed to delete project');
  }
};

/**
 * GET /api/projects/:id/blocks
 * Get all blocks for a project
 * @access Private - JWT required, owner only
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

module.exports = {
  createProject,
  listProjects,
  getProject,
  deleteProject,
  updateProjectBounds,
  generatePublicLink,
  getProjectBlocks,
};
