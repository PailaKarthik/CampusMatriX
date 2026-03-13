import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  rooms: [],
  selectedRoom: null,
}

const roomsSlice = createSlice({
  name: 'rooms',
  initialState,
  reducers: {
    setRooms: (state, action) => {
      state.rooms = action.payload
    },
    addRoom: (state, action) => {
      state.rooms.push(action.payload)
    },
    updateRoom: (state, action) => {
      const index = state.rooms.findIndex((r) => r.id === action.payload.id)
      if (index !== -1) {
        state.rooms[index] = action.payload
      }
    },
    deleteRoom: (state, action) => {
      state.rooms = state.rooms.filter((r) => r.id !== action.payload)
    },
    selectRoom: (state, action) => {
      state.selectedRoom = action.payload
    },
    deselectRoom: (state) => {
      state.selectedRoom = null
    },
  },
})

export const {
  setRooms,
  addRoom,
  updateRoom,
  deleteRoom,
  selectRoom,
  deselectRoom,
} = roomsSlice.actions
export default roomsSlice.reducer
