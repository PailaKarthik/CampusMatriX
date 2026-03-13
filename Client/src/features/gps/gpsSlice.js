import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  latitude: null,
  longitude: null,
  canvasX: null,
  canvasY: null,
}

const gpsSlice = createSlice({
  name: 'gps',
  initialState,
  reducers: {
    setCoordinates: (state, action) => {
      state.latitude = action.payload.latitude
      state.longitude = action.payload.longitude
    },
    setCanvasPosition: (state, action) => {
      state.canvasX = action.payload.x
      state.canvasY = action.payload.y
    },
    setGpsData: (state, action) => {
      state.latitude = action.payload.latitude
      state.longitude = action.payload.longitude
      state.canvasX = action.payload.canvasX
      state.canvasY = action.payload.canvasY
    },
    clearGps: (state) => {
      state.latitude = null
      state.longitude = null
      state.canvasX = null
      state.canvasY = null
    },
  },
})

export const { setCoordinates, setCanvasPosition, setGpsData, clearGps } =
  gpsSlice.actions
export default gpsSlice.reducer
