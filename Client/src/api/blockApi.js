import axiosClient from './axiosClient'

/**
 * Block Management API
 * Handles CRUD operations for blocks in projects
 * Backend endpoints:
 * - POST /api/blocks - Create new block
 * - PUT /api/blocks/:id - Update block
 * - DELETE /api/blocks/:id - Delete block
 * - GET /api/blocks/:id/floors - Get floors for block
 */
const blockApi = {
  /**
   * Create new block
   * @param {Object} blockData - { project_id, name, x, y, width, height }
   * @returns {Promise} { success, data: { block }, message }
   */
  createBlock: async (blockData) => {
    try {
      console.log('🏗️ Creating block:', blockData)
      const payload = {
        project_id: blockData.project_id,
        name: blockData.name,
        type: blockData.type || 'block',
        shape: blockData.shape || 'rectangle',
        x: blockData.x,
        y: blockData.y,
        width: blockData.width,
        height: blockData.height,
      }

      const response = await axiosClient.post('/blocks', payload)
      console.log('✅ Block created:', response.data)

      return {
        success: response.data.success !== false,
        data: response.data.data || response.data,
        message: response.data.message || 'Block created successfully',
      }
    } catch (error) {
      console.error('❌ Create block error:', error)
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Update block position, size, or name
   * @param {number} blockId - Block ID
   * @param {Object} updateData - { name?, x?, y?, width?, height? }
   * @returns {Promise} { success, data: { block }, message }
   */
  updateBlock: async (blockId, updateData) => {
    try {
      console.log('📝 Updating block:', blockId, updateData)
      const payload = {}

      if (updateData.name !== undefined) payload.name = updateData.name
      if (updateData.type !== undefined) payload.type = updateData.type
      if (updateData.shape !== undefined) payload.shape = updateData.shape
      if (updateData.x !== undefined) payload.x = updateData.x
      if (updateData.y !== undefined) payload.y = updateData.y
      if (updateData.width !== undefined) payload.width = updateData.width
      if (updateData.height !== undefined) payload.height = updateData.height

      const response = await axiosClient.put(`/blocks/${blockId}`, payload)
      console.log('✅ Block updated:', response.data)

      return {
        success: response.data.success !== false,
        data: response.data.data || response.data,
        message: response.data.message || 'Block updated successfully',
      }
    } catch (error) {
      console.error('❌ Update block error:', error)
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Delete block (cascades to floors and rooms)
   * @param {number} blockId - Block ID
   * @returns {Promise} { success, message }
   */
  deleteBlock: async (blockId) => {
    try {
      console.log('🗑️ Deleting block:', blockId)
      const response = await axiosClient.delete(`/blocks/${blockId}`)
      console.log('✅ Block deleted:', response.data)

      return {
        success: response.data.success !== false,
        message: response.data.message || 'Block deleted successfully',
      }
    } catch (error) {
      console.error('❌ Delete block error:', error)
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Get all floors for a block
   * @param {number} blockId - Block ID
   * @returns {Promise} { success, data: [ floors ], message }
   */
  getBlockFloors: async (blockId) => {
    try {
      const response = await axiosClient.get(`/blocks/${blockId}/floors`)
      return {
        success: response.data.success !== false,
        data: response.data.data || response.data,
        message: response.data.message || 'Floors retrieved successfully',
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
   * Batch update blocks (for bulk position updates from drag/drop)
   * @param {Array} blocks - Array of { id, x, y, width, height }
   * @returns {Promise} Array of update results
   */
  batchUpdateBlocks: async (blocks) => {
    try {
      const results = await Promise.all(
        blocks.map(block => blockApi.updateBlock(block.id, {
          x: block.x,
          y: block.y,
          width: block.width,
          height: block.height,
        }))
      )
      return results
    } catch (error) {
      console.error('❌ Batch update error:', error)
      return []
    }
  },
}

export default blockApi
