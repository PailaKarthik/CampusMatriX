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
        rotation: blockData.rotation ?? 0,
        curve: blockData.curve ?? 0,
        // Omit when unset so older servers/databases ignore it instead of choking.
        ...(blockData.color ? { color: blockData.color } : {}),
      }

      try {
        const response = await axiosClient.post('/blocks', payload)
        console.log('✅ Block created:', response.data)
        return {
          success: response.data.success !== false,
          data: response.data.data || response.data,
          message: response.data.message || 'Block created successfully',
        }
      } catch (firstError) {
        const missingColumn = firstError?.response?.data?.message || firstError.message || ''
        const isColumnError = /column .* does not exist/i.test(missingColumn) || firstError?.response?.status === 500
        // Database missing a migration (rotation/curve/color columns):
        // retry without the newer columns so creating never hard-breaks.
        // The place still saves; angles/colors just won't persist until
        // `npm run db:init` is run in Server.
        if (!isColumnError) throw firstError
        const dropped = {}
        if (/rotation|curve/i.test(missingColumn) || firstError?.response?.status === 500) {
          dropped.rotation = payload.rotation
          dropped.curve = payload.curve
          delete payload.rotation
          delete payload.curve
        }
        if (/color/i.test(missingColumn) || firstError?.response?.status === 500) {
          dropped.color = payload.color
          delete payload.color
        }
        if (!Object.keys(dropped).length) {
          dropped.color = payload.color
          delete payload.color
        }
        console.warn('⚠️ Create with newer columns failed, retrying legacy:', missingColumn)
        const response = await axiosClient.post('/blocks', payload)
        return {
          success: response.data.success !== false,
          data: response.data.data || response.data,
          message: response.data.message || 'Block created successfully',
          colorDropped: dropped.color !== undefined,
          rotationDropped: dropped.rotation !== undefined,
        }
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
      const normAngle = (value) => {
        if (value === undefined) return undefined
        const n = Number(value)
        if (!Number.isFinite(n)) return value
        const r = Math.round(n) % 360
        return r < 0 ? r + 360 : r
      }
      const normCurve = (value) => {
        if (value === undefined) return undefined
        const n = Number(value)
        if (!Number.isFinite(n)) return value
        return Math.max(-2000, Math.min(2000, Math.round(n)))
      }

      if (updateData.name !== undefined) payload.name = updateData.name
      if (updateData.type !== undefined) payload.type = updateData.type
      if (updateData.shape !== undefined) payload.shape = updateData.shape
      if (updateData.x !== undefined) payload.x = updateData.x
      if (updateData.y !== undefined) payload.y = updateData.y
      if (updateData.width !== undefined) payload.width = updateData.width
      if (updateData.height !== undefined) payload.height = updateData.height
      if (updateData.rotation !== undefined) payload.rotation = normAngle(updateData.rotation)
      if (updateData.curve !== undefined) payload.curve = normCurve(updateData.curve)
      if (updateData.color !== undefined) payload.color = updateData.color

      try {
        const response = await axiosClient.put(`/blocks/${blockId}`, payload)
        console.log('✅ Block updated:', response.data)
        return {
          success: response.data.success !== false,
          data: response.data.data || response.data,
          message: response.data.message || 'Block updated successfully',
        }
      } catch (firstError) {
        // Same migration fallback as create: never let a missing
        // rotation/curve/color column block a move/resize/rename.
        const message = firstError?.response?.data?.message || firstError.message || ''
        const isColumnError = /column .* does not exist/i.test(message) || firstError?.response?.status === 500
        if (!isColumnError) throw firstError
        const legacy = { ...payload }
        if (/rotation|curve/i.test(message) || firstError?.response?.status === 500) {
          delete legacy.rotation
          delete legacy.curve
        }
        if (/color/i.test(message) || firstError?.response?.status === 500) delete legacy.color
        if (Object.keys(legacy).length === Object.keys(payload).length) delete legacy.color
        console.warn('⚠️ Update with newer columns failed, retrying legacy:', message)
        const response = await axiosClient.put(`/blocks/${blockId}`, legacy)
        return {
          success: response.data.success !== false,
          data: response.data.data || response.data,
          message: response.data.message || 'Block updated successfully',
          colorDropped: legacy.color === undefined && payload.color !== undefined,
          rotationDropped: legacy.rotation === undefined && payload.rotation !== undefined,
        }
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
   * Deep-copy a block with all of its floors and rooms in ONE request.
   * The server copies everything inside a single transaction, so big
   * buildings duplicate in a fraction of the old per-room time.
   * @param {number} blockId - Block ID to copy
   * @param {Object} overrides - { name?, x?, y? } explicit values (history redo)
   */
  duplicateBlock: async (blockId, overrides = {}) => {
    try {
      const payload = {}
      if (overrides.name !== undefined) payload.name = overrides.name
      if (overrides.x !== undefined) payload.x = overrides.x
      if (overrides.y !== undefined) payload.y = overrides.y
      const response = await axiosClient.post(`/blocks/${blockId}/duplicate`, payload)
      return {
        success: response.data.success !== false,
        data: response.data.data || response.data,
        message: response.data.message || 'Block duplicated successfully',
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
        building: response.data.building,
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
          rotation: block.rotation,
          curve: block.curve,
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
