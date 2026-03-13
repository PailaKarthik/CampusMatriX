import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  floors: [],
  selectedFloor: null,
}

const floorsSlice = createSlice({
  name: 'floors',
  initialState,
  reducers: {
    setFloors: (state, action) => {
      state.floors = action.payload
    },
    addFloor: (state, action) => {
      state.floors.push(action.payload)
    },
    updateFloor: (state, action) => {
      const index = state.floors.findIndex((f) => f.id === action.payload.id)
      if (index !== -1) {
        state.floors[index] = action.payload
      }
    },
    deleteFloor: (state, action) => {
      state.floors = state.floors.filter((f) => f.id !== action.payload)
    },
    selectFloor: (state, action) => {
      state.selectedFloor = action.payload
    },
    deselectFloor: (state) => {
      state.selectedFloor = null
    },
  },
})

export const {
  setFloors,
  addFloor,
  updateFloor,
  deleteFloor,
  selectFloor,
  deselectFloor,
} = floorsSlice.actions
export default floorsSlice.reducer
