/**
 * Editor Properties Panel
 * 
 * Right sidebar for editing selected block properties:
 * - Position (X, Y)
 * - Dimensions (Width, Height)
 * - Appearance (Color, Opacity, Rotation)
 * - Delete button
 */

import React, { useState, useEffect } from 'react'
import { Input, GhostButton, PrimaryButton } from '@/components/ui'

function EditorPropertiesPanel({
  block,
  blocks = [],
  onUpdate,
  onDelete,
  onSelectBlock,
  onOpenInnerView,
}) {
  const [properties, setProperties] = useState(block || {})
  const [isDirty, setIsDirty] = useState(false)

  useEffect(() => {
    setProperties(block)
    setIsDirty(false)
  }, [block])

  const handlePropertyChange = (key, value) => {
    const numericFields = ['x', 'y', 'width', 'height', 'rotation', 'opacity', 'zIndex']
    const parsedValue = parseFloat(value)
    const updated = {
      ...properties,
      [key]: numericFields.includes(key)
        ? key === 'rotation'
        ? ((Number.isFinite(parsedValue) ? parsedValue : 0) % 360)
        : key === 'opacity'
        ? Math.max(0, Math.min(1, Number.isFinite(parsedValue) ? parsedValue : 1))
        : key === 'width' || key === 'height'
        ? Math.max(10, Number.isFinite(parsedValue) ? parsedValue : 10)
        : Number.isFinite(parsedValue) ? parsedValue : 0
        : value
    }
    setProperties(updated)
    setIsDirty(true)
  }

  const handleSave = async () => {
    if (!properties) return
    const sanitized = {
      ...properties,
      width: Math.max(10, Number(properties.width) || 10),
      height: Math.max(10, Number(properties.height) || 10),
    }

    const saved = await onUpdate(sanitized)
    if (saved !== false) {
      setIsDirty(false)
    }
  }

  const handleQuickApply = async () => {
    if (!isDirty) return
    await handleSave()
  }

  const handleCancel = () => {
    setProperties(block)
    setIsDirty(false)
  }

  return (
    <div className="w-80 bg-surface border border-border rounded-lg flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-border bg-panel">
        <h3 className="text-sm font-bold text-primary truncate">Components</h3>
        <p className="text-xs text-text-muted mt-1">{blocks.length} added component{blocks.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Added Components */}
      <div className="max-h-64 overflow-y-auto border-b border-border">
        {blocks.length === 0 ? (
          <div className="p-4 text-center text-xs text-text-muted">
            No components added yet
          </div>
        ) : (
          <div className="divide-y divide-border/30">
            {blocks.map((item) => (
              <div
                key={item.id}
                className={`p-3 transition ${block?.id === item.id ? 'bg-blue-primary/10' : 'hover:bg-panel/40'}`}
              >
                <button
                  onClick={() => {
                    onSelectBlock && onSelectBlock(item)
                    onOpenInnerView && onOpenInnerView(item)
                  }}
                  className="w-full text-left"
                >
                  <p className="text-xs font-semibold text-primary truncate">{item.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] bg-blue-primary/20 text-blue-primary px-1.5 py-0.5 rounded font-mono">
                      {item.type || 'block'}
                    </span>
                    <span className="text-[10px] text-text-muted font-mono">ID: {String(item.id)}</span>
                  </div>
                </button>
                <button
                  onClick={() => onOpenInnerView && onOpenInnerView(item)}
                  className="w-full mt-2 px-2 py-1.5 bg-blue-primary hover:bg-blue-primary/90 text-white rounded text-xs font-medium transition"
                >
                  Inner View
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Properties Form */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!block ? (
          <p className="text-xs text-text-muted">Select a component to edit details</p>
        ) : (
          <>
            <Input
              label="Name"
              type="text"
              value={properties.name || ''}
              onChange={(e) => handlePropertyChange('name', e.target.value)}
            />

            <div className="space-y-1 pb-2 border-b border-border/50">
              <h4 className="text-sm font-semibold text-primary truncate">{block.name}</h4>
              <div className="flex items-center gap-2">
                <span className="text-xs bg-blue-primary/20 text-blue-primary px-2 py-0.5 rounded font-mono">
                  {block.type || 'block'}
                </span>
                <p className="text-xs text-text-muted font-mono">ID: {String(block.id)}</p>
              </div>
            </div>
        {/* Position Section */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-text-muted uppercase tracking-wide">Position</h4>
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="X"
              type="number"
              value={properties.x || 0}
              onChange={(e) => handlePropertyChange('x', e.target.value)}
              onBlur={handleQuickApply}
            />
            <Input
              label="Y"
              type="number"
              value={properties.y || 0}
              onChange={(e) => handlePropertyChange('y', e.target.value)}
              onBlur={handleQuickApply}
            />
          </div>
        </div>

        {/* Dimensions Section */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-text-muted uppercase tracking-wide">Dimensions</h4>
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Width"
              type="number"
              value={properties.width || 100}
              onChange={(e) => handlePropertyChange('width', e.target.value)}
              onBlur={handleQuickApply}
              min="10"
              max="4000"
            />
            <Input
              label="Height"
              type="number"
              value={properties.height || 100}
              onChange={(e) => handlePropertyChange('height', e.target.value)}
              onBlur={handleQuickApply}
              min="10"
              max="3000"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-primary mb-1.5">Shape</label>
            <select
              value={properties.shape || 'rectangle'}
              onChange={(e) => handlePropertyChange('shape', e.target.value)}
              onBlur={handleQuickApply}
              className="w-full px-2 py-1.5 bg-panel border border-border rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
            >
              <option value="rectangle">Rectangle</option>
              <option value="circle">Circle</option>
              <option value="diamond">Diamond</option>
              <option value="triangle">Triangle</option>
              <option value="hexagon">Hexagon</option>
            </select>
          </div>
        </div>

        {/* Appearance Section */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-text-muted uppercase tracking-wide">Appearance</h4>
          
          {/* Color */}
          <div>
            <label className="block text-xs font-medium text-primary mb-1.5">Color</label>
            <div className="flex gap-2 items-center">
              <input
                type="color"
                value={properties.color || '#3b82f6'}
                onChange={(e) => handlePropertyChange('color', e.target.value)}
                className="w-12 h-8 rounded cursor-pointer border border-border"
              />
              <input
                type="text"
                value={properties.color || '#3b82f6'}
                onChange={(e) => handlePropertyChange('color', e.target.value)}
                className="flex-1 px-2 py-1.5 bg-panel border border-border rounded text-xs text-primary font-mono"
              />
            </div>
          </div>

          {/* Opacity */}
          <div>
            <label className="block text-xs font-medium text-primary mb-1.5">
              Opacity: {Math.round((properties.opacity || 1) * 100)}%
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={properties.opacity || 1}
              onChange={(e) => handlePropertyChange('opacity', e.target.value)}
              className="w-full h-1 bg-panel rounded-lg cursor-pointer"
            />
          </div>

          {/* Rotation */}
          <Input
            label="Rotation (°)"
            type="number"
            value={properties.rotation || 0}
            onChange={(e) => handlePropertyChange('rotation', e.target.value)}
            min="0"
            max="359"
          />
        </div>

        {/* Z-Index Section */}
        <div className="space-y-2">
          <Input
            label="Z-Index (Layer)"
            type="number"
            value={properties.zIndex || 0}
            onChange={(e) => handlePropertyChange('zIndex', e.target.value)}
          />
        </div>

        {/* Additional Properties */}
        {properties.properties && (
          <div className="space-y-2 pt-2 border-t border-border">
            <h4 className="text-xs font-semibold text-text-muted uppercase tracking-wide">Template</h4>
            <p className="text-xs text-text-muted font-mono">{properties.properties.template}</p>
          </div>
        )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-border bg-panel/50 space-y-2">
        {!block ? (
          <p className="text-xs text-text-muted text-center">Choose a component to edit or open inner view</p>
        ) : (
          <>
            {block.type !== 'furniture' && (
              <button
                onClick={() => onOpenInnerView && onOpenInnerView(block)}
                className="w-full px-3 py-2 bg-blue-primary hover:bg-blue-primary/90 text-white rounded font-medium text-sm transition flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Inner View
              </button>
            )}
            {isDirty ? (
              <>
                <PrimaryButton onClick={handleSave} full size="sm">
                  Save Changes
                </PrimaryButton>
                <GhostButton onClick={handleCancel} full size="sm">
                  Discard
                </GhostButton>
              </>
            ) : (
              <GhostButton onClick={onDelete} color="red" full size="sm">
                Delete Block
              </GhostButton>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default EditorPropertiesPanel
