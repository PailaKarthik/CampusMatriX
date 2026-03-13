import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
}

const mapSlice = createSlice({
  name: 'map',
  initialState,
  reducers: {
    setScale: (state, action) => {
      state.scale = action.payload
    },
    setOffsetX: (state, action) => {
      state.offsetX = action.payload
    },
    setOffsetY: (state, action) => {
      state.offsetY = action.payload
    },
    setOffset: (state, action) => {
      state.offsetX = action.payload.x
      state.offsetY = action.payload.y
    },
    resetMap: (state) => {
      state.scale = 1
      state.offsetX = 0
      state.offsetY = 0
    },
  },
})

export const { setScale, setOffsetX, setOffsetY, setOffset, resetMap } =
  mapSlice.actions
export default mapSlice.reducer
