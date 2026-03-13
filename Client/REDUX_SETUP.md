# Campus Matrix - Redux Toolkit Setup

## Overview
Redux Toolkit is configured with 8 feature slices managing different aspects of the Campus Matrix application.

## Store Configuration

**Location**: `src/app/store.js`

```javascript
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
```

## Redux Provider Setup

**Location**: `src/App.jsx`

The Redux store is connected using the Provider component:

```jsx
import { Provider } from 'react-redux'
import store from './app/store'

function App() {
  return (
    <Provider store={store}>
      {/* Your app content */}
    </Provider>
  )
}
```

## Feature Slices

### 1. Auth Slice
**Location**: `src/features/auth/authSlice.js`

**State:**
```javascript
{
  user: null,           // Current user object
  token: null,          // Authentication token
  loading: false,       // Loading state
}
```

**Actions:**
- `setUser(user)` - Set current user
- `setToken(token)` - Set authentication token
- `setLoading(loading)` - Set loading state
- `logout()` - Clear user and token

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { setUser, setToken, logout } from '@/features/auth'

function LoginComponent() {
  const dispatch = useDispatch()
  const { user, token, loading } = useSelector(state => state.auth)

  const handleLogin = (credentials) => {
    // API call
    dispatch(setToken(response.token))
    dispatch(setUser(response.user))
  }

  const handleLogout = () => {
    dispatch(logout())
  }
}
```

---

### 2. Project Slice
**Location**: `src/features/project/projectSlice.js`

**State:**
```javascript
{
  currentProject: null,           // Current project being edited
  projectList: [],                // List of all projects
  canvasWidth: 800,               // Canvas width (pixels)
  canvasHeight: 600,              // Canvas height (pixels)
  bounds: {
    minX: 0,
    minY: 0,
    maxX: 800,
    maxY: 600,
  },                              // Canvas boundaries
}
```

**Actions:**
- `setCurrentProject(project)` - Set active project
- `setProjectList(projects)` - Set all projects
- `addProject(project)` - Add new project
- `updateProject(project)` - Update existing project
- `deleteProject(projectId)` - Delete project
- `setCanvasDimensions({width, height})` - Set canvas size
- `setBounds(bounds)` - Set canvas boundaries

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { setCurrentProject, setCanvasDimensions } from '@/features/project'

function ProjectEditor() {
  const dispatch = useDispatch()
  const { currentProject, canvasWidth, canvasHeight } = useSelector(
    state => state.project
  )

  useEffect(() => {
    dispatch(setCanvasDimensions({ width: 1024, height: 768 }))
  }, [])
}
```

---

### 3. Blocks Slice
**Location**: `src/features/blocks/blocksSlice.js`

**State:**
```javascript
{
  blocks: [],           // Array of blocks
  selectedBlock: null,  // Currently selected block
}
```

**Actions:**
- `setBlocks(blocks)` - Set all blocks
- `addBlock(block)` - Add new block
- `updateBlock(block)` - Update block
- `deleteBlock(blockId)` - Delete block
- `selectBlock(block)` - Select a block
- `deselectBlock()` - Deselect current block

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { selectBlock, deselectBlock } from '@/features/blocks'

function BlockComponent({ block }) {
  const dispatch = useDispatch()
  const { selectedBlock } = useSelector(state => state.blocks)

  const handleBlockClick = () => {
    dispatch(selectBlock(block))
  }
}
```

---

### 4. Floors Slice
**Location**: `src/features/floors/floorsSlice.js`

**State:**
```javascript
{
  floors: [],           // Array of floors
  selectedFloor: null,  // Currently selected floor
}
```

**Actions:**
- `setFloors(floors)` - Set all floors
- `addFloor(floor)` - Add new floor
- `updateFloor(floor)` - Update floor
- `deleteFloor(floorId)` - Delete floor
- `selectFloor(floor)` - Select a floor
- `deselectFloor()` - Deselect current floor

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { selectFloor } from '@/features/floors'

function FloorSelector({ floors }) {
  const dispatch = useDispatch()
  const { selectedFloor } = useSelector(state => state.floors)

  return floors.map(floor => (
    <button
      key={floor.id}
      onClick={() => dispatch(selectFloor(floor))}
      className={selectedFloor?.id === floor.id ? 'active' : ''}
    >
      {floor.name}
    </button>
  ))
}
```

---

### 5. Rooms Slice
**Location**: `src/features/rooms/roomsSlice.js`

**State:**
```javascript
{
  rooms: [],           // Array of rooms
  selectedRoom: null,  // Currently selected room
}
```

**Actions:**
- `setRooms(rooms)` - Set all rooms
- `addRoom(room)` - Add new room
- `updateRoom(room)` - Update room
- `deleteRoom(roomId)` - Delete room
- `selectRoom(room)` - Select a room
- `deselectRoom()` - Deselect current room

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { selectRoom, updateRoom } from '@/features/rooms'

function RoomProperties() {
  const dispatch = useDispatch()
  const { selectedRoom } = useSelector(state => state.rooms)

  const handleRoomUpdate = (updatedRoom) => {
    dispatch(updateRoom(updatedRoom))
  }
}
```

---

### 6. Map Slice
**Location**: `src/features/map/mapSlice.js`

**State:**
```javascript
{
  scale: 1,        // Zoom level (1 = 100%)
  offsetX: 0,      // Pan offset on X axis
  offsetY: 0,      // Pan offset on Y axis
}
```

**Actions:**
- `setScale(scale)` - Set zoom level
- `setOffsetX(x)` - Set X offset
- `setOffsetY(y)` - Set Y offset
- `setOffset({x, y})` - Set both offsets
- `resetMap()` - Reset to default zoom and pan

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { setScale, setOffset, resetMap } from '@/features/map'

function MapViewer() {
  const dispatch = useDispatch()
  const { scale, offsetX, offsetY } = useSelector(state => state.map)

  const handleZoomIn = () => {
    dispatch(setScale(scale * 1.2))
  }

  const handlePan = (deltaX, deltaY) => {
    dispatch(setOffset({ 
      x: offsetX + deltaX, 
      y: offsetY + deltaY 
    }))
  }

  const handleReset = () => {
    dispatch(resetMap())
  }
}
```

---

### 7. GPS Slice
**Location**: `src/features/gps/gpsSlice.js`

**State:**
```javascript
{
  latitude: null,    // User's latitude
  longitude: null,   // User's longitude
  canvasX: null,     // Canvas X position (converted from GPS)
  canvasY: null,     // Canvas Y position (converted from GPS)
}
```

**Actions:**
- `setCoordinates({latitude, longitude})` - Set GPS coordinates
- `setCanvasPosition({x, y})` - Set canvas position
- `setGpsData({latitude, longitude, canvasX, canvasY})` - Set all GPS data
- `clearGps()` - Clear all GPS data

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { setGpsData, clearGps } from '@/features/gps'

function LocationTracker() {
  const dispatch = useDispatch()
  const { latitude, longitude, canvasX, canvasY } = useSelector(
    state => state.gps
  )

  useEffect(() => {
    const watchId = navigator.geolocation.watchPosition(position => {
      const { latitude, longitude } = position.coords
      // Convert GPS to canvas coordinates
      const canvasPosition = convertToCanvas(latitude, longitude)
      dispatch(setGpsData({
        latitude,
        longitude,
        canvasX: canvasPosition.x,
        canvasY: canvasPosition.y,
      }))
    })

    return () => navigator.geolocation.clearWatch(watchId)
  }, [dispatch])
}
```

---

### 8. Search Slice
**Location**: `src/features/search/searchSlice.js`

**State:**
```javascript
{
  query: '',        // Search query string
  result: [],       // Search results array
  loading: false,   // Search loading state
}
```

**Actions:**
- `setQuery(query)` - Set search query
- `setResult(results)` - Set search results
- `setLoading(loading)` - Set loading state
- `clearSearch()` - Clear query, results, and loading state

**Usage:**
```javascript
import { useDispatch, useSelector } from 'react-redux'
import { setQuery, setResult, setLoading, clearSearch } from '@/features/search'
import { searchApi } from '@/api'

function SearchBox() {
  const dispatch = useDispatch()
  const { query, result, loading } = useSelector(state => state.search)

  const handleSearch = async (searchQuery) => {
    dispatch(setQuery(searchQuery))
    dispatch(setLoading(true))
    
    try {
      const response = await searchApi.search(searchQuery)
      dispatch(setResult(response.data))
    } finally {
      dispatch(setLoading(false))
    }
  }

  const handleClear = () => {
    dispatch(clearSearch())
  }
}
```

---

## Common Redux Patterns

### Using Multiple Slices

```javascript
import { useDispatch, useSelector } from 'react-redux'
import { setCurrentProject } from '@/features/project'
import { selectFloor, setFloors } from '@/features/floors'
import { selectBlock, setBlocks } from '@/features/blocks'

function AdminDashboard() {
  const dispatch = useDispatch()
  const { currentProject } = useSelector(state => state.project)
  const { selectedFloor } = useSelector(state => state.floors)
  const { selectedBlock } = useSelector(state => state.blocks)

  useEffect(() => {
    if (currentProject && selectedFloor) {
      // Load blocks for selected floor
      fetchAndSetBlocks()
    }
  }, [currentProject, selectedFloor])

  return (
    <div>
      <ProjectSelector onSelect={(p) => dispatch(setCurrentProject(p))} />
      <FloorSelector onSelect={(f) => dispatch(selectFloor(f))} />
      <BlockSelector onSelect={(b) => dispatch(selectBlock(b))} />
    </div>
  )
}
```

### Async Actions (Thunks)

For API calls, consider using Redux Thunk (already included with Redux Toolkit):

```javascript
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { projectApi } from '@/api'

export const fetchProjects = createAsyncThunk(
  'project/fetchProjects',
  async (_, { rejectWithValue }) => {
    try {
      const response = await projectApi.getAllProjects()
      return response.data
    } catch (error) {
      return rejectWithValue(error.response.data)
    }
  }
)

const projectSlice = createSlice({
  name: 'project',
  initialState,
  reducers: { /* ... */ },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.loading = true
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.projectList = action.payload
        state.loading = false
      })
      .addCase(fetchProjects.rejected, (state) => {
        state.loading = false
      })
  },
})
```

## DevTools

Redux DevTools Browser Extension is automatically supported. To see your state actions:
1. Install [Redux DevTools Extension](https://github.com/reduxjs/redux-devtools-extension)
2. Open DevTools and navigate to the "Redux" tab
3. See real-time state changes and action history

## Best Practices

✅ **Keep slices focused** - Each slice handles one feature area
✅ **Use descriptive action names** - Makes debugging easier
✅ **Keep state normalized** - Avoid deeply nested structures
✅ **Use selectors** - Create reusable state selectors (can add to utils)
✅ **Async operations** - Use thunks or async middleware for API calls
✅ **Performance** - Use `useSelector` carefully to avoid unnecessary re-renders

## File Organization

```
src/
├── app/
│   ├── index.js       (exports store)
│   └── store.js       (Redux store configuration)
├── features/
│   ├── auth/
│   │   ├── index.js   (action exports)
│   │   └── authSlice.js
│   ├── project/
│   │   ├── index.js
│   │   └── projectSlice.js
│   └── ... (other slices)
```

## Troubleshooting

**Issue**: Reducers are not working
- Check that the slice name in `createSlice` matches the key in `configureStore`
- Ensure actions are being dispatched correctly

**Issue**: State is mutating
- Redux Toolkit uses Immer internally, so direct mutations are safe in reducers

**Issue**: DevTools not showing actions
- Install Redux DevTools Extension browser plugin
- Check that store is properly configured

---

**Build Status**: ✅ Successfully builds with all Redux slices integrated
