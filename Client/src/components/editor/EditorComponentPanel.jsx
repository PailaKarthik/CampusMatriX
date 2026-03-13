/**
 * Editor Component Panel
 * 
 * Left sidebar showing available components to add to the canvas:
 * - Building blocks
 * - Rooms
 * - Furniture
 * - Utilities
 * - Search functionality
 */

import React, { useMemo, useState } from 'react'

function EditorComponentPanel({ onBlockCreate, query }) {
  const [expandedCategory, setExpandedCategory] = useState(null)
  const [customDimensions, setCustomDimensions] = useState({})

  const shapeIcons = {
    rectangle: '▭',
    circle: '◯',
    diamond: '◇',
    triangle: '△',
    hexagon: '⬢',
  }

  const componentLibrary = [
    {
      category: 'Buildings',
      items: [
        { id: 'building-a', name: 'Building A', type: 'building', shape: 'rectangle', width: 400, height: 300, color: '#3b82f6' },
        { id: 'building-b', name: 'Building B', type: 'building', shape: 'rectangle', width: 350, height: 250, color: '#1d4ed8' },
        { id: 'building-c', name: 'Building C', type: 'building', shape: 'rectangle', width: 300, height: 300, color: '#1e40af' },
      ]
    },
    {
      category: 'Shapes',
      items: [
        { id: 'shape-rectangle', name: 'Rectangle Zone', type: 'zone', shape: 'rectangle', width: 220, height: 140, color: '#0ea5e9' },
        { id: 'shape-circle', name: 'Circle Plaza', type: 'zone', shape: 'circle', width: 160, height: 160, color: '#14b8a6' },
        { id: 'shape-diamond', name: 'Diamond Block', type: 'zone', shape: 'diamond', width: 170, height: 170, color: '#f59e0b' },
        { id: 'shape-triangle', name: 'Triangle Hall', type: 'zone', shape: 'triangle', width: 180, height: 160, color: '#ef4444' },
        { id: 'shape-hexagon', name: 'Hexagon Arena', type: 'zone', shape: 'hexagon', width: 180, height: 170, color: '#8b5cf6' },
      ]
    },
    {
      category: 'Rooms',
      items: [
        { id: 'room-classroom', name: 'Classroom', type: 'room', shape: 'rectangle', width: 100, height: 80, color: '#60a5fa' },
        { id: 'room-lab', name: 'Lab Room', type: 'room', shape: 'rectangle', width: 120, height: 100, color: '#93c5fd' },
        { id: 'room-office', name: 'Office', type: 'room', shape: 'rectangle', width: 80, height: 80, color: '#dbeafe' },
        { id: 'room-toilet', name: 'Restroom', type: 'room', shape: 'rectangle', width: 50, height: 50, color: '#f87171' },
      ]
    },
    {
      category: 'Utilities',
      items: [
        { id: 'stair-main', name: 'Main Staircase', type: 'utility', shape: 'diamond', width: 60, height: 60, color: '#fbbf24' },
        { id: 'stair-sec', name: 'Side Staircase', type: 'utility', shape: 'diamond', width: 40, height: 40, color: '#f59e0b' },
        { id: 'elevator', name: 'Elevator', type: 'utility', shape: 'circle', width: 50, height: 50, color: '#ec4899' },
        { id: 'lobby', name: 'Lobby/Lounge', type: 'utility', shape: 'hexagon', width: 150, height: 100, color: '#8b5cf6' },
      ]
    },
    {
      category: 'Furniture',
      items: [
        { id: 'desk', name: 'Desk', type: 'furniture', shape: 'rectangle', width: 40, height: 30, color: '#6b7280' },
        { id: 'table', name: 'Table', type: 'furniture', shape: 'circle', width: 50, height: 50, color: '#4b5563' },
        { id: 'chair', name: 'Chair', type: 'furniture', shape: 'circle', width: 25, height: 25, color: '#9ca3af' },
      ]
    },
  ]

  // Generate unique ID
  const generateId = () => {
    return `block-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  // Filter library based on search query
  const filteredLibrary = useMemo(() => {
    if (!query) return componentLibrary

    return componentLibrary.map(category => ({
      ...category,
      items: category.items.filter(item =>
        item.name.toLowerCase().includes(query.toLowerCase())
      )
    })).filter(category => category.items.length > 0)
  }, [query])

  const handleDragStart = (e, component) => {
    const dimensions = customDimensions[component.id] || { width: component.width, height: component.height }
    e.dataTransfer.effectAllowed = 'copy'
    e.dataTransfer.setData('application/json', JSON.stringify({
      type: 'component',
      data: { ...component, ...dimensions },
    }))
  }

  const handleComponentClick = (component) => {
    // Create block at center of canvas with custom dimensions
    const dimensions = customDimensions[component.id] || { width: component.width, height: component.height }
    
    const newBlock = {
      id: generateId(),
      name: component.name,
      type: component.type,
      x: 100,
      y: 100,
      width: dimensions.width,
      height: dimensions.height,
      rotation: 0,
      color: component.color,
      opacity: 1,
      zIndex: 0,
      properties: {
        template: component.id,
      },
      shape: component.shape || 'rectangle',
    }
    onBlockCreate(newBlock)
  }

  const handleDimensionChange = (componentId, dimension, value) => {
    const numValue = Math.max(10, parseInt(value) || 0)
    setCustomDimensions(prev => ({
      ...prev,
      [componentId]: {
        ...(prev[componentId] || {}),
        [dimension]: numValue,
      },
    }))
  }

  const getDimensions = (component) => {
    return customDimensions[component.id] || { width: component.width, height: component.height }
  }

  return (
    <div className="w-80 bg-surface border border-border rounded-lg flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-border bg-panel">
        <h3 className="text-sm font-bold text-primary">Components</h3>
        <p className="text-xs text-text-muted mt-1">
          {filteredLibrary.reduce((sum, cat) => sum + cat.items.length, 0)} item
          {filteredLibrary.reduce((sum, cat) => sum + cat.items.length, 0) !== 1 ? 's' : ''}
        </p>
        <p className="text-xs text-text-muted mt-2">Adjust W/H or drag to canvas</p>
      </div>

      {/* Components List */}
      <div className="flex-1 overflow-y-auto">
        {filteredLibrary.length === 0 ? (
          <div className="p-4 text-center">
            <p className="text-sm text-text-muted">No components found</p>
          </div>
        ) : (
          filteredLibrary.map(category => (
            <div key={category.category} className="border-b border-border last:border-b-0">
              {/* Category Header - Collapsible */}
              <button
                onClick={() => setExpandedCategory(expandedCategory === category.category ? null : category.category)}
                className="w-full px-3 py-2 bg-panel/50 hover:bg-panel transition text-left flex justify-between items-center"
              >
                <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                  {category.category} ({category.items.length})
                </p>
                <svg 
                  className={`w-4 h-4 text-text-muted transition-transform ${
                    expandedCategory === category.category ? 'rotate-180' : ''
                  }`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </button>

              {/* Category Items - Expandable */}
              {expandedCategory === category.category && (
                <div className="divide-y divide-border/30">
                  {category.items.map(component => {
                    const dims = getDimensions(component)
                    return (
                      <div
                        key={component.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, component)}
                        className="bg-panel/20 hover:bg-panel/40 transition p-3 space-y-2 cursor-move group"
                      >
                        {/* Component Header */}
                        <div 
                          onClick={() => handleComponentClick(component)}
                          className="flex items-start gap-2 hover:opacity-80 transition cursor-pointer"
                        >
                          {/* Color Indicator */}
                          <div
                            className="w-6 h-6 rounded border border-border flex-shrink-0 mt-0.5"
                            style={{ backgroundColor: component.color }}
                          />

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-primary">
                              {component.name}
                            </p>
                            <p className="text-xs text-text-muted flex items-center gap-1">
                              <span>{component.type}</span>
                              <span className="text-blue-primary">{shapeIcons[component.shape || 'rectangle']}</span>
                            </p>
                          </div>

                          {/* Add Icon */}
                          <span className="text-sm text-blue-primary font-bold group-hover:scale-110 transition">➕</span>
                        </div>

                        {/* Dimension Controls */}
                        <div className="grid grid-cols-2 gap-2 bg-surface/50 p-2 rounded">
                          <div>
                            <label className="block text-xs text-text-muted font-medium mb-1">Width</label>
                            <input
                              type="number"
                              min="10"
                              max="2000"
                              value={dims.width}
                              onChange={(e) => handleDimensionChange(component.id, 'width', e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-2 py-1 bg-surface border border-border/50 rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-text-muted font-medium mb-1">Height</label>
                            <input
                              type="number"
                              min="10"
                              max="2000"
                              value={dims.height}
                              onChange={(e) => handleDimensionChange(component.id, 'height', e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-2 py-1 bg-surface border border-border/50 rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
                            />
                          </div>
                        </div>

                        {/* Size Display */}
                        <p className="text-xs text-text-muted text-center font-mono bg-surface/30 py-1 rounded">
                          {dims.width}×{dims.height}px
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border bg-panel/50 text-xs text-text-muted space-y-1">
        <p>🖱️ Click ➕ to add block</p>
        <p>🖱️💾 Drag to canvas</p>
        <p>📐 Customize width/height</p>
      </div>
    </div>
  )
}

export default EditorComponentPanel
