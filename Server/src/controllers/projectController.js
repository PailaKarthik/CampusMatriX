/**
 * Project Controller
 * Handles project management and campus layout operations
 */

const ProjectModel = require('../models/projectModel');
const ProjectLinkModel = require('../models/projectLinkModel');
const BlockModel = require('../models/blockModel');
const { config } = require('../config/env');
const { formatResponse } = require('../utils/responseFormatter');
const { parseCampusBounds, parseOrientationDeg } = require('../utils/campusBounds');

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
  const { title, university, canvas_width, canvas_height } = req.body;
  const parsedCanvasWidth = parseNumber(canvas_width);
  const parsedCanvasHeight = parseNumber(canvas_height);

  // Validate required fields
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 255 ||
      (university !== undefined && (typeof university !== 'string' || university.trim().length > 255))) {
    return res.status(400).json(
      formatResponse(false, 'Enter a campus name and a valid university name')
    );
  }

  // Validate canvas dimensions
  if (!Number.isInteger(parsedCanvasWidth) || !Number.isInteger(parsedCanvasHeight) ||
      parsedCanvasWidth <= 0 || parsedCanvasHeight <= 0 || parsedCanvasWidth > 4000 || parsedCanvasHeight > 3000) {
    return res.status(400).json(
      formatResponse(false, 'Canvas dimensions must be whole numbers up to 4000 × 3000')
    );
  }

  try {
    const bounds = parseCampusBounds(req.body);
    const orientation_deg = parseOrientationDeg(req.body);
    const projectId = await ProjectModel.create({
      owner_id: req.user.userId,
      title: title.trim(),
      university: university?.trim() || req.account.college || null,
      canvas_width: parsedCanvasWidth,
      canvas_height: parsedCanvasHeight,
      top_left_lat: bounds?.top_left_lat ?? null,
      top_left_lng: bounds?.top_left_lng ?? null,
      bottom_right_lat: bounds?.bottom_right_lat ?? null,
      bottom_right_lng: bounds?.bottom_right_lng ?? null,
      orientation_deg,
    });

    const project = await ProjectModel.getById(projectId);
    res.status(201).json(
      formatResponse(true, 'Project created successfully', {
        id: project.id,
        title: project.title,
        owner_id: project.owner_id,
        canvas_width: project.canvas_width,
        canvas_height: project.canvas_height,
        orientation_deg: Number(project.orientation_deg ?? 0),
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
    if (!req.user || !req.user.userId) {
      return res.status(401).json(formatResponse(false, 'Authentication required'));
    }

    const projects = await ProjectModel.list({ owner_id: req.user.userId });

    const formattedProjects = projects.map((p) => ({
      id: p.id,
      title: p.title,
      university: p.university,
      public_token: p.public_token,
      owner_id: p.owner_id,
      canvas_width: p.canvas_width,
      canvas_height: p.canvas_height,
      orientation_deg: Number(p.orientation_deg ?? 0),
      bounds: {
        top_left: { lat: p.top_left_lat, lng: p.top_left_lng },
        bottom_right: { lat: p.bottom_right_lat, lng: p.bottom_right_lng },
      },
      created_at: p.created_at,
    }));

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
        university: project.university,
        public_token: project.public_token,
        owner_id: project.owner_id,
        canvas_width: project.canvas_width,
        canvas_height: project.canvas_height,
        orientation_deg: Number(project.orientation_deg ?? 0),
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

  // Validate ID is numeric
  if (!Number.isInteger(Number(id))) {
    return res.status(400).json(formatResponse(false, 'Invalid project ID'));
  }

  try {
    const bounds = parseCampusBounds(req.body);
    if (!bounds) return res.status(400).json(formatResponse(false, 'All four GPS coordinates are required'));
    const orientation_deg = parseOrientationDeg(req.body);
    const project = await ProjectModel.getById(id);

    if (!project) {
      return res.status(404).json(formatResponse(false, 'Project not found'));
    }

    // Verify user owns the project
    if (project.owner_id !== req.user.userId) {
      return res.status(403).json(formatResponse(false, 'Unauthorized to modify this project'));
    }

    const updated = await ProjectModel.update(id, { ...bounds, orientation_deg });

    if (!updated) {
      return res.status(500).json(formatResponse(false, 'Failed to update project bounds'));
    }

    const updatedProject = await ProjectModel.getById(id);

    res.status(200).json(
      formatResponse(true, 'Project bounds updated successfully', {
        id: updatedProject.id,
        title: updatedProject.title,
        orientation_deg: Number(updatedProject.orientation_deg ?? 0),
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

    let bounds;
    try {
      bounds = parseCampusBounds(project);
    } catch (error) {
      if (error.status !== 400) throw error;
    }
    if (!bounds) return res.status(400).json(formatResponse(false, 'Set valid campus GPS bounds before publishing'));
    const publicLink = await ProjectLinkModel.publish(id);
    if (!publicLink) return res.status(404).json(formatResponse(false, 'Project not found'));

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

module.exports = {
  createProject,
  listProjects,
  getProject,
  deleteProject,
  updateProjectBounds,
  generatePublicLink,
  getProjectBlocks,
};
