import axiosClient from './axiosClient'

/**
 * Room API
 * Handles room CRUD operations and floor room retrieval.
 */
const roomApi = {
  getFloorRooms: async (floorId) => {
    try {
      const response = await axiosClient.get(`/floors/${floorId}/rooms`)
      const payload = response.data?.data || []
      return {
        success: response.data?.success !== false,
        data: payload.map((r) => ({
          id: r.id,
          floorId: r.floor_id,
          name: r.name,
          type: r.room_type || 'Classroom',
          branch: r.branch || '',
          timeTable: r.time_table || '',
          x: r.position?.x ?? 0,
          y: r.position?.y ?? 0,
          width: r.dimensions?.width ?? 100,
          height: r.dimensions?.height ?? 100,
          capacity: r.capacity ?? 0,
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

  createRoom: async (roomData) => {
    try {
      const response = await axiosClient.post('/rooms', {
        floor_id: roomData.floorId,
        name: roomData.name,
        room_type: roomData.type,
        branch: roomData.branch,
        time_table: roomData.timeTable,
        x: roomData.x,
        y: roomData.y,
        width: roomData.width,
        height: roomData.height,
        capacity: roomData.capacity,
      })

      const room = response.data?.data
      return {
        success: response.data?.success !== false,
        data: room
          ? {
              id: room.id,
              floorId: room.floor_id,
              name: room.name,
              type: room.room_type || 'Classroom',
              branch: room.branch || '',
              timeTable: room.time_table || '',
              x: room.position?.x ?? 0,
              y: room.position?.y ?? 0,
              width: room.dimensions?.width ?? 100,
              height: room.dimensions?.height ?? 100,
              capacity: room.capacity ?? 0,
            }
          : null,
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  updateRoom: async (roomId, roomData) => {
    try {
      const response = await axiosClient.put(`/rooms/${roomId}`, {
        name: roomData.name,
        room_type: roomData.type,
        branch: roomData.branch,
        time_table: roomData.timeTable,
        x: roomData.x,
        y: roomData.y,
        width: roomData.width,
        height: roomData.height,
        capacity: roomData.capacity,
      })

      const room = response.data?.data
      return {
        success: response.data?.success !== false,
        data: room
          ? {
              id: room.id,
              floorId: room.floor_id,
              name: room.name,
              type: room.room_type || 'Classroom',
              branch: room.branch || '',
              timeTable: room.time_table || '',
              x: room.position?.x ?? 0,
              y: room.position?.y ?? 0,
              width: room.dimensions?.width ?? 100,
              height: room.dimensions?.height ?? 100,
              capacity: room.capacity ?? 0,
            }
          : null,
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  deleteRoom: async (roomId) => {
    try {
      const response = await axiosClient.delete(`/rooms/${roomId}`)
      return {
        success: response.data?.success !== false,
        message: response.data?.message || 'Room deleted successfully',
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

export default roomApi
