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

import { useState } from 'react'
import { Icon } from '@/components/layout/Brand'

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
        { id: 'road-straight', name: 'Straight Road', type: 'line', shape: 'line', width: 220, height: 24, color: '#64748b' },
        { id: 'road-wide', name: 'Wide Road', type: 'line', shape: 'line', width: 300, height: 36, color: '#64748b' },
        { id: 'shape-circle', name: 'Circle Plaza', type: 'zone', shape: 'circle', width: 160, height: 160, color: '#14b8a6' },
        { id: 'playing-field', name: 'Playing field', type: 'ground', shape: 'rectangle', width: 250, height: 150, color: '#16a34a' },
        { id: 'footpath', name: 'Footpath', type: 'path', shape: 'rectangle', width: 180, height: 20, color: '#64748b' },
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

  const search = query.trim().toLowerCase()
  const filteredLibrary = search
    ? componentLibrary.map(category => ({
      ...category,
      items: category.items.filter(item => item.name.toLowerCase().includes(search)),
    })).filter(category => category.items.length > 0)
    : componentLibrary

  const handleDragStart = (e, component) => {
    const dimensions = getDimensions(component)
    e.dataTransfer.effectAllowed = 'copy'
    e.dataTransfer.setData('application/json', JSON.stringify({
      type: 'component',
      data: { ...component, ...dimensions },
    }))
  }

  const handleComponentClick = (component) => {
    // Create block at center of canvas with custom dimensions
    const dimensions = getDimensions(component)
    
    const newBlock = {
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
    setCustomDimensions(prev => ({
      ...prev,
      [componentId]: {
        ...(prev[componentId] || {}),
        [dimension]: value,
      },
    }))
  }

  const getDimensions = (component) => {
    const size = customDimensions[component.id] || {}
    const clamp = (value, fallback) => Math.max(10, Math.min(4000, Number.parseInt(value, 10) || fallback))
    return { width: clamp(size.width, component.width), height: clamp(size.height, component.height) }
  }

  return (
    <div className="min-w-0 bg-surface border border-border rounded-lg flex flex-col overflow-hidden max-h-[65dvh]">
      {/* Header */}
      <div className="p-3 border-b border-border bg-panel">
        <h3 className="text-sm font-bold text-primary">Components</h3>
      </div>

      {/* Components List */}
      <div className="flex-1 overflow-y-auto">
        {filteredLibrary.length === 0 ? (
          <div className="p-4 text-center">
            <p className="text-sm text-text-muted">No components found</p>
          </div>
        ) : (
          filteredLibrary.map(category => {
            const expanded = Boolean(search) || expandedCategory === category.category
            return (
            <div key={category.category} className="border-b border-border last:border-b-0">
              {/* Category Header - Collapsible */}
              <button
                onClick={() => setExpandedCategory(expandedCategory === category.category ? null : category.category)}
                aria-expanded={expanded}
                disabled={Boolean(search)}
                className="w-full px-3 py-2 bg-panel/50 hover:bg-panel transition text-left flex justify-between items-center"
              >
                <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                  {category.category} ({category.items.length})
                </p>
                <svg 
                  className={`w-4 h-4 text-text-muted transition-transform ${
                    expanded ? 'rotate-180' : ''
                  }`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </button>

              {/* Category Items - Expandable */}
              {expanded && (
                <div className="divide-y divide-border/30">
                  {category.items.map(component => {
                    const size = customDimensions[component.id] || {}
                    return (
                      <div
                        key={component.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, component)}
                        className="bg-panel/20 hover:bg-panel/40 transition p-3 space-y-2 cursor-move group"
                      >
                        {/* Component Header */}
                        <button type="button"
                          onClick={() => handleComponentClick(component)}
                          aria-label={`Add ${component.name}`}
                          className="flex w-full items-start gap-2 text-left hover:opacity-80 transition"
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
                          <Icon name="plus" size={17} />
                        </button>

                        {/* Dimension Controls */}
                        <div className="grid grid-cols-2 gap-2 bg-surface/50 p-2 rounded">
                          <div>
                            <label className="block text-xs text-text-muted font-medium mb-1" htmlFor={`${component.id}-width`}>Width</label>
                            <input
                              id={`${component.id}-width`}
                              type="number"
                              min="10"
                              max="4000"
                              value={size.width ?? component.width}
                              onChange={(e) => handleDimensionChange(component.id, 'width', e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-2 py-1 bg-surface border border-border/50 rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-text-muted font-medium mb-1" htmlFor={`${component.id}-height`}>Height</label>
                            <input
                              id={`${component.id}-height`}
                              type="number"
                              min="10"
                              max="3000"
                              value={size.height ?? component.height}
                              onChange={(e) => handleDimensionChange(component.id, 'height', e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full px-2 py-1 bg-surface border border-border/50 rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
                            />
                          </div>
                        </div>

                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            )
          })
        )}
      </div>

    </div>
  )
}

export default EditorComponentPanel
