import axiosClient from './axiosClient'

/**
 * Search API
 * Handles searching for rooms, blocks, floors within projects
 * POST /search endpoint
 */
const searchApi = {
  /**
   * Search for rooms, blocks, or floors
   * @param {Object} searchParams - { query, projectId, type?, resultCount? }
   * @returns {Promise} { success, data: [ results ], message }
   */
  search: async (searchParams) => {
    try {
      const response = await axiosClient.post('/search', searchParams)
      return {
        success: true,
        data: response.data,
        message: 'Search completed successfully',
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
   * Search by text query
   * @param {string} query - Search query string
   * @param {string} projectId - Project ID (optional)
   * @returns {Promise} { success, data: [ results ], message }
   */
  searchByQuery: async (query, projectId = null) => {
    try {
      const params = { query }
      if (projectId) {
        params.projectId = projectId
      }
      const response = await axiosClient.post('/search', params)
      return {
        success: true,
        data: response.data,
        message: 'Search results retrieved',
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
   * Search by location (GPS coordinates)
   * @param {Object} locationParams - { latitude, longitude, radius, projectId? }
   * @returns {Promise} { success, data: [ results ], message }
   */
  searchByLocation: async (locationParams) => {
    try {
      const response = await axiosClient.post('/search/location', locationParams)
      return {
        success: true,
        data: response.data,
        message: 'Location search completed',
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
   * Search for rooms by name or number
   * @param {string} searchTerm - Room name or number
   * @param {string} projectId - Project ID
   * @returns {Promise} { success, data: [ rooms ], message }
   */
  searchRooms: async (searchTerm, projectId) => {
    try {
      const response = await axiosClient.post('/search', {
        query: searchTerm,
        projectId,
        type: 'room',
      })
      return {
        success: true,
        data: response.data,
        message: 'Room search completed',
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
   * Search for floors
   * @param {string} searchTerm - Floor name or number
   * @param {string} projectId - Project ID
   * @returns {Promise} { success, data: [ floors ], message }
   */
  searchFloors: async (searchTerm, projectId) => {
    try {
      const response = await axiosClient.post('/search', {
        query: searchTerm,
        projectId,
        type: 'floor',
      })
      return {
        success: true,
        data: response.data,
        message: 'Floor search completed',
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

export default searchApi
