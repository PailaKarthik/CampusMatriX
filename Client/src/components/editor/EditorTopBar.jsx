/**
 * Editor Top Bar Component
 * 
 * Controls for tools, search, undo/redo, save, publish
 * - Back button
 * - Project title
 * - Tool toggle (Select / Draw / Text)
 * - Search bar
 * - Undo / Redo buttons
 * - Save Project button
 * - Publish button
 * - Panel toggle buttons
 */

import React from 'react'
import { PrimaryButton, GhostButton } from '@/components/ui'

function EditorTopBar({
  projectTitle,
  selectedTool,
  onToolChange,
  onSearch,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onSave,
  onPublish,
  isSaving,
  isDirty,
  onBack,
  onToggleComponentPanel,
  onTogglePropertiesPanel,
}) {
  const tools = [
    { id: 'select', icon: '↖️', label: 'Select' },
    { id: 'draw', icon: '✏️', label: 'Draw' },
    { id: 'text', icon: '𝐀', label: 'Text' },
  ]

  return (
    <div className="bg-surface border-b border-border px-4 py-3 flex items-center justify-between gap-4">
      {/* Left Section - Back & Title */}
      <div className="flex items-center gap-4 min-w-0">
        <button
          onClick={onBack}
          className="p-2 hover:bg-panel rounded transition flex-shrink-0"
          title="Back to Dashboard"
        >
          <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-primary truncate">{projectTitle}</h1>
          <p className="text-xs text-text-muted">Top View Editor</p>
        </div>
      </div>

      {/* Middle Section - Tools */}
      <div className="flex items-center gap-1 bg-panel rounded-lg p-1 flex-shrink-0">
        {tools.map(tool => (
          <button
            key={tool.id}
            onClick={() => onToolChange(tool.id)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition ${
              selectedTool === tool.id
                ? 'bg-blue-primary text-white'
                : 'text-text-muted hover:text-primary hover:bg-surface'
            }`}
            title={tool.label}
          >
            {tool.icon}
          </button>
        ))}
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 flex-1 min-w-0 max-w-xs">
        <div className="relative w-full">
          <input
            type="text"
            placeholder="Search blocks..."
            onChange={(e) => onSearch(e.target.value)}
            className="w-full px-3 py-1.5 bg-panel border border-border rounded text-sm text-primary placeholder-text-muted focus:outline-none focus:ring-1 focus:ring-blue-primary transition"
          />
          <svg className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Undo / Redo */}
      <div className="flex items-center gap-1 bg-panel rounded-lg p-1 flex-shrink-0">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={`p-1.5 rounded transition ${
            canUndo
              ? 'hover:bg-surface text-text-muted hover:text-primary'
              : 'text-text-dim opacity-50 cursor-not-allowed'
          }`}
          title="Undo (Ctrl+Z)"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={`p-1.5 rounded transition ${
            canRedo
              ? 'hover:bg-surface text-text-muted hover:text-primary'
              : 'text-text-dim opacity-50 cursor-not-allowed'
          }`}
          title="Redo (Ctrl+Y)"
        >
          <svg className="w-4 h-4 transform -scale-x-100" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        </button>
      </div>

      {/* Save & Publish Buttons */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <PrimaryButton
          onClick={onSave}
          loading={isSaving}
          size="sm"
        >
          {isDirty && <span className="text-red-400 mr-1">●</span>}
          Save
        </PrimaryButton>
        <GhostButton
          onClick={onPublish}
          size="sm"
        >
          Share
        </GhostButton>
      </div>

      {/* Panel Toggles */}
      <div className="flex items-center gap-1 bg-panel rounded-lg p-1 flex-shrink-0">
        <button
          onClick={onToggleComponentPanel}
          className="p-1.5 hover:bg-surface rounded transition text-text-muted hover:text-primary"
          title="Toggle component panel"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" />
          </svg>
        </button>
        <button
          onClick={onTogglePropertiesPanel}
          className="p-1.5 hover:bg-surface rounded transition text-text-muted hover:text-primary"
          title="Toggle properties panel"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
          </svg>
        </button>
      </div>
    </div>
  )
}

export default EditorTopBar
