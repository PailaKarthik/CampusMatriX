import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  user: null,
  token: null,
  loading: false,
}

function readSession() {
  const token = localStorage.getItem('token')
  if (!token) return initialState
  let user = null
  try {
    user = JSON.parse(localStorage.getItem('user'))
  } catch {
    localStorage.removeItem('user')
  }
  return { ...initialState, token, user }
}

const authSlice = createSlice({
  name: 'auth',
  initialState: readSession,
  reducers: {
    setSession: (state, action) => {
      state.user = action.payload.user
      state.token = action.payload.token
    },
    setUser: (state, action) => {
      state.user = action.payload
    },
    setToken: (state, action) => {
      state.token = action.payload
    },
    setLoading: (state, action) => {
      state.loading = action.payload
    },
    logout: (state) => {
      state.user = null
      state.token = null
      state.loading = false
    },
  },
})

export const { setSession, setUser, setToken, setLoading, logout } = authSlice.actions
export default authSlice.reducer
