import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  blocks: [],
  selectedBlock: null,
}

const blocksSlice = createSlice({
  name: 'blocks',
  initialState,
  reducers: {
    setBlocks: (state, action) => {
      state.blocks = action.payload
    },
    addBlocks: (state, action) => {
      state.blocks = action.payload
    },
    addBlock: (state, action) => {
      state.blocks.push(action.payload)
    },
    updateBlock: (state, action) => {
      const index = state.blocks.findIndex((b) => b.id === action.payload.id)
      if (index !== -1) {
        state.blocks[index] = action.payload
      }
    },
    deleteBlock: (state, action) => {
      state.blocks = state.blocks.filter((b) => b.id !== action.payload)
    },
    selectBlock: (state, action) => {
      state.selectedBlock = action.payload
    },
    deselectBlock: (state) => {
      state.selectedBlock = null
    },
  },
})

export const {
  setBlocks,
  addBlocks,
  addBlock,
  updateBlock,
  deleteBlock,
  selectBlock,
  deselectBlock,
} = blocksSlice.actions
export default blocksSlice.reducer
