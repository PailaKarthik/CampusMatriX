import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  query: '',
  result: [],
  loading: false,
}

const searchSlice = createSlice({
  name: 'search',
  initialState,
  reducers: {
    setQuery: (state, action) => {
      state.query = action.payload
    },
    setResult: (state, action) => {
      state.result = action.payload
    },
    setLoading: (state, action) => {
      state.loading = action.payload
    },
    clearSearch: (state) => {
      state.query = ''
      state.result = []
      state.loading = false
    },
  },
})

export const { setQuery, setResult, setLoading, clearSearch } =
  searchSlice.actions
export default searchSlice.reducer
