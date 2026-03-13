import axiosClient from './axiosClient'

/**
 * Map/Spatial Data API
 * Handles floors, blocks, and rooms operations
 */
const mapApi = {
  /**
   * Get map data for a project
   * @param {string} projectId - Project ID
   * @returns {Promise} { success, data: { map }, message }
   */
  getMap: async (projectId) => {
    try {
      const response = await axiosClient.get(`/maps/${projectId}`)
      return {
        success: true,
        data: response.data,
        message: 'Map retrieved successfully',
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
   * Get all floors for a project
   * @param {string} projectId - Project ID
   * @returns {Promise} { success, data: [ floors ], message }
   */
  getFloors: async (projectId) => {
    try {
      const response = await axiosClient.get(`/maps/${projectId}/floors`)
      return {
        success: true,
        data: response.data,
        message: 'Floors retrieved successfully',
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
   * Get all blocks for a floor
   * @param {string} floorId - Floor ID
   * @returns {Promise} { success, data: [ blocks ], message }
   */
  getBlocks: async (floorId) => {
    try {
      const response = await axiosClient.get(`/maps/floors/${floorId}/blocks`)
      return {
        success: true,
        data: response.data,
        message: 'Blocks retrieved successfully',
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
   * Get all rooms for a block
   * @param {string} blockId - Block ID
   * @returns {Promise} { success, data: [ rooms ], message }
   */
  getRooms: async (blockId) => {
    try {
      const response = await axiosClient.get(`/maps/blocks/${blockId}/rooms`)
      return {
        success: true,
        data: response.data,
        message: 'Rooms retrieved successfully',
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
   * Create new floor
   * @param {string} projectId - Project ID
   * @param {Object} floorData - { name, number, canvasWidth, canvasHeight }
   * @returns {Promise} { success, data: { floor }, message }
   */
  createFloor: async (projectId, floorData) => {
    try {
      const response = await axiosClient.post(`/maps/${projectId}/floors`, floorData)
      return {
        success: true,
        data: response.data,
        message: 'Floor created successfully',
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
   * Create new block
   * @param {string} floorId - Floor ID
   * @param {Object} blockData - { name, x, y, width, height }
   * @returns {Promise} { success, data: { block }, message }
   */
  createBlock: async (floorId, blockData) => {
    try {
      const response = await axiosClient.post(`/maps/floors/${floorId}/blocks`, blockData)
      return {
        success: true,
        data: response.data,
        message: 'Block created successfully',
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
   * Create new room
   * @param {string} blockId - Block ID
   * @param {Object} roomData - { name, number, x, y, width, height }
   * @returns {Promise} { success, data: { room }, message }
   */
  createRoom: async (blockId, roomData) => {
    try {
      const response = await axiosClient.post(`/maps/blocks/${blockId}/rooms`, roomData)
      return {
        success: true,
        data: response.data,
        message: 'Room created successfully',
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
   * Update map
   * @param {string} projectId - Project ID
   * @param {Object} mapData - Map data to update
   * @returns {Promise} { success, data: { map }, message }
   */
  updateMap: async (projectId, mapData) => {
    try {
      const response = await axiosClient.put(`/maps/${projectId}`, mapData)
      return {
        success: true,
        data: response.data,
        message: 'Map updated successfully',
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

export default mapApi
