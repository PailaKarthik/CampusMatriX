import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  currentProject: null,
  projectList: [],
  canvasWidth: 800,
  canvasHeight: 600,
  bounds: {
    minX: 0,
    minY: 0,
    maxX: 800,
    maxY: 600,
  },
}

const projectSlice = createSlice({
  name: 'project',
  initialState,
  reducers: {
    setCurrentProject: (state, action) => {
      state.currentProject = action.payload
    },
    setProjectList: (state, action) => {
      state.projectList = action.payload
    },
    addProject: (state, action) => {
      state.projectList.push(action.payload)
    },
    updateProject: (state, action) => {
      const index = state.projectList.findIndex((p) => p.id === action.payload.id)
      if (index !== -1) {
        state.projectList[index] = action.payload
      }
    },
    deleteProject: (state, action) => {
      state.projectList = state.projectList.filter((p) => p.id !== action.payload)
    },
    setCanvasDimensions: (state, action) => {
      state.canvasWidth = action.payload.width
      state.canvasHeight = action.payload.height
    },
    setBounds: (state, action) => {
      state.bounds = action.payload
    },
  },
})

export const {
  setCurrentProject,
  setProjectList,
  addProject,
  updateProject,
  deleteProject,
  setCanvasDimensions,
  setBounds,
} = projectSlice.actions
export default projectSlice.reducer
