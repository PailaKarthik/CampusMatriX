/**
 * Campus Top View Editor Page
 * 
 * Full-featured editor for campus map building with:
 * - React Konva canvas for top-view editing
 * - Component library sidebar
 * - Properties panel for editing selected blocks
 * - Top toolbar with tools, search, undo/redo
 * 
 * Layout:
 * ┌─ Top Bar ─────────────────────────────────────┐
 * │ Back | Title | Tools | Search | Undo/Redo | Save │
 * ├─────────────────────────────────────────────────┤
 * │ Left Panel │     Canvas Area      │ Right Panel │
 * │ Components │   (React Konva)      │ Properties  │
 * │            │                      │             │
 * └────────────┴──────────────────────┴─────────────┘
 */

import React, { useEffect, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import {
  setCurrentProject,
  setCanvasDimensions,
} from '@/features/project/projectSlice'
import { setBlocks, selectBlock, updateBlock, deleteBlock } from '@/features/blocks/blocksSlice'
import { setQuery } from '@/features/search/searchSlice'
import { setScale } from '@/features/map/mapSlice'
import { projectApi, blockApi } from '@/api'
import { PrimaryButton, GhostButton, Input } from '@/components/ui'
import EditorTopBar from '@/components/editor/EditorTopBar'
import EditorComponentPanel from '@/components/editor/EditorComponentPanel'
import EditorPropertiesPanel from '@/components/editor/EditorPropertiesPanel'
import EditorCanvas from '@/components/editor/EditorCanvas'
import FloorDesignModal from '@/components/editor/FloorDesignModal'

function EditorPage() {
  const navigate = useNavigate()
  const { projectId } = useParams()
  const dispatch = useDispatch()

  // Redux state
  const { currentProject, canvasWidth, canvasHeight } = useSelector(state => state.project)
  const { blocks, selectedBlock } = useSelector(state => state.blocks)
  const { scale } = useSelector(state => state.map)
  const { query } = useSelector(state => state.search)
  const { token } = useSelector(state => state.auth)

  // Local state
  const [loadingProject, setLoadingProject] = useState(true)
  const [selectedTool, setSelectedTool] = useState('select') // select, draw, text
  const [history, setHistory] = useState([]) // Undo/redo
  const [historyStep, setHistoryStep] = useState(0)
  const [isDirty, setIsDirty] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showComponentPanel, setShowComponentPanel] = useState(true)
  const [showPropertiesPanel, setShowPropertiesPanel] = useState(true)
  const [floorDesignBlock, setFloorDesignBlock] = useState(null) // Block for floor design modal

  // Load project on mount
  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }

    if (!projectId) {
      navigate('/admin/dashboard')
      return
    }

    loadProject()
  }, [projectId, token, navigate])

  const loadProject = async () => {
    setLoadingProject(true)
    try {
      const response = await projectApi.getProjectById(projectId)
      if (response.success) {
        const project = response.data?.data || response.data
        dispatch(setCurrentProject(project))
        // Backend returns canvas_width and canvas_height (snake_case)
        dispatch(setCanvasDimensions({
          width: project.canvas_width || 800,
          height: project.canvas_height || 600,
        }))
        // Always load project blocks from dedicated endpoint
        const blocksResponse = await projectApi.getProjectBlocks(projectId)
        const projectBlocks = blocksResponse.success ? (blocksResponse.data || []) : []
        dispatch(setBlocks(projectBlocks))
        setHistory([projectBlocks])
        setHistoryStep(0)
      } else {
        alert('Failed to load project: ' + response.error)
        navigate('/admin/dashboard')
      }
    } catch (error) {
      console.error('Load project error:', error)
      navigate('/admin/dashboard')
    } finally {
      setLoadingProject(false)
    }
  }

  const handleSaveProject = async () => {
    // Note: Blocks are saved individually through drag/drop handlers
    // This saves the project itself (not blocks)
    if (!currentProject) return

    setIsSaving(true)
    try {
      // Project metadata is saved, but blocks are handled separately
      // For now, just mark as saved (blocks are saved on each update via blockApi)
      setIsDirty(false)
      alert('All changes have been saved!')
    } catch (error) {
      console.error('Save project error:', error)
      alert('Error saving project')
    } finally {
      setIsSaving(false)
    }
  }

  const handlePublish = () => {
    if (!currentProject) return
    const shareUrl = `${window.location.origin}/view/${currentProject.id}`
    navigator.clipboard.writeText(shareUrl)
    alert('Project link copied to clipboard!')
  }

  const handleUndo = () => {
    if (historyStep > 0) {
      const newStep = historyStep - 1
      setHistoryStep(newStep)
      dispatch(setBlocks(history[newStep]))
    }
  }

  const handleRedo = () => {
    if (historyStep < history.length - 1) {
      const newStep = historyStep + 1
      setHistoryStep(newStep)
      dispatch(setBlocks(history[newStep]))
    }
  }

  const addBlockToHistory = (newBlocks) => {
    // Remove any history after current step (for new actions)
    const newHistory = history.slice(0, historyStep + 1)
    newHistory.push(newBlocks)
    setHistory(newHistory)
    setHistoryStep(newHistory.length - 1)
    dispatch(setBlocks(newBlocks))
    setIsDirty(true)
  }

  const handleBlockCreate = (block) => {
    // Save block to backend
    blockApi.createBlock({
      project_id: parseInt(projectId),
      name: block.name,
      type: block.type,
      shape: block.shape,
      x: block.x,
      y: block.y,
      width: block.width,
      height: block.height,
    }).then(response => {
      if (response.success) {
        // Use the server-assigned ID
        const serverBlock = {
          ...block,
          id: response.data?.id,
          shape: block.shape || 'rectangle',
        }
        const newBlocks = [...blocks, serverBlock]
        addBlockToHistory(newBlocks)
        console.log('✅ Block created on server:', serverBlock)
      } else {
        console.error('❌ Failed to create block on server:', response.error)
        alert('Failed to create block: ' + response.error)
      }
    })
  }

  const handleBlockUpdate = (updatedBlock) => {
    const normalizedBlock = {
      ...updatedBlock,
      width: Math.max(10, Number(updatedBlock.width) || 10),
      height: Math.max(10, Number(updatedBlock.height) || 10),
      shape: updatedBlock.shape || 'rectangle',
    }

    // Optimistic update so size/position changes are visible immediately in top view.
    const newBlocks = blocks.map(b => b.id === normalizedBlock.id ? normalizedBlock : b)
    addBlockToHistory(newBlocks)
    dispatch(selectBlock(normalizedBlock))

    // Persist in background.
    return blockApi.updateBlock(normalizedBlock.id, {
      x: normalizedBlock.x,
      y: normalizedBlock.y,
      width: normalizedBlock.width,
      height: normalizedBlock.height,
      name: normalizedBlock.name,
      type: normalizedBlock.type,
      shape: normalizedBlock.shape,
    }).then(response => {
      if (response.success) {
        console.log('✅ Block updated on server:', normalizedBlock.id)
        return true
      }
      console.error('❌ Failed to update block on server:', response.error)
      return false
    }).catch((error) => {
      console.error('❌ Failed to update block on server:', error)
      return false
    })
  }

  const handleBlockDelete = (blockId) => {
    // Delete from backend first
    blockApi.deleteBlock(blockId).then(response => {
      if (response.success) {
        const newBlocks = blocks.filter(b => b.id !== blockId)
        addBlockToHistory(newBlocks)
        dispatch(selectBlock(null))
        console.log('✅ Block deleted on server:', blockId)
      } else {
        console.error('❌ Failed to delete block on server:', response.error)
        alert('Failed to delete block: ' + response.error)
      }
    })
  }

  const handleSearchChange = (value) => {
    dispatch(setQuery(value))
  }

  const handleOpenInnerView = (block) => {
    setFloorDesignBlock(block)
  }

  const handleCloseFloorDesign = () => {
    setFloorDesignBlock(null)
  }

  const handleSaveFloorDesign = (floors) => {
    // TODO: Save floors to backend via blockApi.updateBlockFloors()
    console.log('Saved floors for block:', floorDesignBlock.id, floors)
  }

  if (loadingProject) {
    return (
      <div className="flex items-center justify-center h-screen bg-page">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-primary mx-auto mb-4"></div>
          <p className="text-text-muted">Loading project...</p>
        </div>
      </div>
    )
  }

  if (!currentProject) {
    return (
      <div className="flex items-center justify-center h-screen bg-page">
        <div className="text-center">
          <p className="text-red-400 mb-4">Failed to load project</p>
          <PrimaryButton onClick={() => navigate('/admin/dashboard')}>
            Back to Dashboard
          </PrimaryButton>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-page overflow-hidden">
      {/* Top Bar */}
      <EditorTopBar
        projectTitle={currentProject.title}
        selectedTool={selectedTool}
        onToolChange={setSelectedTool}
        onSearch={handleSearchChange}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyStep > 0}
        canRedo={historyStep < history.length - 1}
        onSave={handleSaveProject}
        onPublish={handlePublish}
        isSaving={isSaving}
        isDirty={isDirty}
        onBack={() => navigate('/admin/dashboard')}
        onToggleComponentPanel={() => setShowComponentPanel(!showComponentPanel)}
        onTogglePropertiesPanel={() => setShowPropertiesPanel(!showPropertiesPanel)}
      />

      {/* Main Editor Area */}
      <div className="flex flex-1 overflow-hidden gap-4 p-4">
        {/* Left Component Panel */}
        {showComponentPanel && (
          <EditorComponentPanel
            onBlockCreate={handleBlockCreate}
            query={query}
          />
        )}

        {/* Canvas Area */}
        <EditorCanvas
          canvasWidth={canvasWidth}
          canvasHeight={canvasHeight}
          blocks={blocks}
          selectedBlock={selectedBlock}
          selectedTool={selectedTool}
          scale={scale}
          onBlockCreate={handleBlockCreate}
          onBlockUpdate={handleBlockUpdate}
          onBlockDelete={handleBlockDelete}
          onBlockSelect={(block) => dispatch(selectBlock(block))}
          onBlockOpenInnerView={handleOpenInnerView}
          onScaleChange={(newScale) => dispatch(setScale(newScale))}
        />

        {/* Right Properties Panel */}
        {showPropertiesPanel && (
          <EditorPropertiesPanel
            block={selectedBlock}
            blocks={blocks}
            onUpdate={handleBlockUpdate}
            onDelete={() => selectedBlock && handleBlockDelete(selectedBlock.id)}
            onSelectBlock={(block) => dispatch(selectBlock(block))}
            onOpenInnerView={handleOpenInnerView}
          />
        )}
      </div>

      {/* Floor Design Modal */}
      {floorDesignBlock && (
        <FloorDesignModal
          block={floorDesignBlock}
          onClose={handleCloseFloorDesign}
          onSave={handleSaveFloorDesign}
        />
      )}
    </div>
  )
}

export default EditorPage
