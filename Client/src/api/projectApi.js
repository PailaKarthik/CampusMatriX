import axiosClient from './axiosClient'

/**
 * Project Management API
 * Handles CRUD operations for projects and public project access
 */
const projectApi = {
  /**
   * Get all projects for authenticated user
   * @returns {Promise} { success, data: [ projects ], message }
   */
  getAllProjects: async (signal) => {
    try {
      const { data } = await axiosClient.get('/projects', { signal })
      if (!Array.isArray(data?.data)) throw new Error('The campus service returned an unexpected projects response.')
      
      return {
        success: data.success,
        data: data.data,
        message: data.message,
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Get single project by ID
   * @param {string} id - Project ID
   * @returns {Promise} { success, data: { project }, message }
   */
  getProjectById: async (id) => {
    try {
      const response = await axiosClient.get(`/projects/${id}`)
      return {
        success: true,
        data: response.data,
        message: 'Project retrieved successfully',
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Get blocks for a project
   * GET /projects/:id/blocks
   * @param {string|number} id - Project ID
   * @returns {Promise<{success:boolean,data:Array}>}
   */
  getProjectBlocks: async (id) => {
    try {
      const response = await axiosClient.get(`/projects/${id}/blocks`)
      const payload = response.data?.data || []
      return {
        success: response.data?.success !== false,
        data: payload.map((b) => ({
          id: b.id,
          project_id: b.project_id,
          name: b.name,
          type: b.type || 'block',
          shape: b.shape || 'rectangle',
          x: b.position?.x ?? b.x ?? 0,
          y: b.position?.y ?? b.y ?? 0,
          width: b.dimensions?.width ?? b.width ?? 100,
          height: b.dimensions?.height ?? b.height ?? 100,
          rotation: b.rotation ?? 0,
          curve: b.curve ?? 0,
          color: b.color || null,
          opacity: b.opacity ?? 1,
          zIndex: b.zIndex ?? 0,
          properties: b.properties || {},
        })),
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
        data: [],
      }
    }
  },

  /**
   * Create new project
   * POST /projects
   * @param {Object} projectData - { title, canvas_width, canvas_height }
   * @returns {Promise} { success, data: { project }, message }
   */
  createProject: async (projectData) => {
    try {
      const normalized = {
        ...projectData,
        canvas_width: projectData.canvas_width || projectData.canvasWidth,
        canvas_height: projectData.canvas_height || projectData.canvasHeight,
      }
      
      const response = await axiosClient.post('/projects', normalized)
      return {
        success: true,
        data: response.data.data || response.data,
        message: 'Project created successfully',
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Update project bounds (geographic boundaries)
   * PUT /projects/:id/bounds
   * @param {string} id - Project ID
   * @param {Object} boundsData - { top_left_lat, top_left_lng, bottom_right_lat, bottom_right_lng }
   * @returns {Promise} { success, data: { project }, message }
   */
  updateProjectBounds: async (id, boundsData) => {
    try {
      const response = await axiosClient.put(`/projects/${id}/bounds`, boundsData)
      return {
        success: true,
        data: response.data.data || response.data,
        message: 'Project bounds updated successfully',
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Delete project
   * @param {string} id - Project ID
   * @returns {Promise} { success, message }
   */
  deleteProject: async (id) => {
    try {
      await axiosClient.delete(`/projects/${id}`)
      return {
        success: true,
        message: 'Project deleted successfully',
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Get project by public token (no auth required)
   * GET /public/:token
   * @param {string} token - Public project token
   * @returns {Promise} { success, data: { project }, message }
   */
  getPublicProject: async (token) => {
    try {
      const response = await axiosClient.get(`/public/${token}`)
      const payload = response.data?.data || {}
      const normalizedBlocks = (payload.blocks || []).map((b) => ({
        id: b.id,
        project_id: b.project_id,
        name: b.name,
        type: b.type || 'block',
        x: b.position?.x ?? b.x ?? 0,
        y: b.position?.y ?? b.y ?? 0,
        width: b.dimensions?.width ?? b.width ?? 100,
        height: b.dimensions?.height ?? b.height ?? 100,
        rotation: b.rotation ?? 0,
        curve: b.curve ?? 0,
        color: b.color || null,
      }))

      return {
        success: response.data?.success !== false,
        data: {
          id: payload.id,
          title: payload.title,
          canvas_width: payload.canvas_width,
          canvas_height: payload.canvas_height,
          orientation_deg: Number(payload.orientation_deg ?? 0),
          bounds: payload.bounds,
          blocks: normalizedBlocks,
        },
        message: response.data?.message || 'Public project retrieved successfully',
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Publish project and generate public token/link
   * POST /projects/:id/publish
   * @param {string} id - Project ID
   * @returns {Promise} { success, data: { token, public_url }, message }
   */
  publishProject: async (id) => {
    try {
      const response = await axiosClient.post(`/projects/${id}/publish`)
      return {
        success: true,
        data: response.data.data || response.data,
        message: 'Project published successfully',
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },
}

export default projectApi
