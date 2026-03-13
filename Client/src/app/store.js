import { configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import projectReducer from '../features/project/projectSlice'
import blocksReducer from '../features/blocks/blocksSlice'
import floorsReducer from '../features/floors/floorsSlice'
import roomsReducer from '../features/rooms/roomsSlice'
import mapReducer from '../features/map/mapSlice'
import gpsReducer from '../features/gps/gpsSlice'
import searchReducer from '../features/search/searchSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    project: projectReducer,
    blocks: blocksReducer,
    floors: floorsReducer,
    rooms: roomsReducer,
    map: mapReducer,
    gps: gpsReducer,
    search: searchReducer,
  },
})

export default store
