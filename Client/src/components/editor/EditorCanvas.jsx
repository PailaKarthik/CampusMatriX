/**
 * Editor Canvas Component
 * 
 * React Konva based canvas for editing blocks with:
 * - Draggable and resizable blocks
 * - Selection highlighting
 * - Tool modes (select, draw, text)
 * - Zoom/pan controls
 * - Grid background
 */

import React, { useRef, useState, useEffect } from 'react'
import { Stage, Layer, Rect, Text, Group, Line, Ellipse, RegularPolygon } from 'react-konva'
import Konva from 'konva'

const GRID_SIZE = 20

function EditorCanvas({
  canvasWidth,
  canvasHeight,
  blocks,
  selectedBlock,
  selectedTool,
  scale,
  onBlockCreate,
  onBlockUpdate,
  onBlockDelete,
  onBlockSelect,
  onBlockOpenInnerView,
  onScaleChange,
}) {
  const stageRef = useRef(null)
  const layerRef = useRef(null)
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 })
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawStart, setDrawStart] = useState(null)
  const [draggedBlock, setDraggedBlock] = useState(null)

  // Handle canvas zoom with mouse wheel
  const handleWheel = (e) => {
    e.evt.preventDefault()
    const stage = stageRef.current
    if (!stage) return

    const oldScale = scale
    const pointer = stage.getPointerPosition()

    const newScale = e.evt.deltaY > 0 ? scale * 0.95 : scale * 1.05
    const clampedScale = Math.max(0.1, Math.min(5, newScale))

    onScaleChange(clampedScale)

    const newPos = {
      x: pointer.x - (pointer.x - canvasOffset.x) * (clampedScale / oldScale),
      y: pointer.y - (pointer.y - canvasOffset.y) * (clampedScale / oldScale),
    }

    setCanvasOffset(newPos)
  }

  // Handle canvas panning
  const handleMouseDown = (e) => {
    if (e.evt.button !== 2 && selectedTool !== 'draw') return // Right click for pan
    e.evt.preventDefault()
    setCanvasOffset({ x: canvasOffset.x, y: canvasOffset.y })
  }

  const handleMouseMove = (e) => {
    if (e.evt.button !== 2 && selectedTool !== 'draw') return
    if (!stageRef.current) return

    const stage = stageRef.current
    const pointer = stage.getPointerPosition()

    if (selectedTool === 'draw' && isDrawing && drawStart) {
      // Update visual feedback for drawing
      // This would be handled by previewRect
    }
  }

  // Handle draw tool - canvas click to create block
  const handleCanvasClick = (e) => {
    if (selectedTool !== 'draw') {
      onBlockSelect(null)
      return
    }

    const stage = stageRef.current
    if (!stage) return

    const pos = stage.getPointerPosition()
    const x = (pos.x - canvasOffset.x) / scale
    const y = (pos.y - canvasOffset.y) / scale

    // Create a default-sized block at click position
    const newBlock = {
      id: `block-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: `Block ${blocks.length + 1}`,
      type: 'block',
      shape: 'rectangle',
      x: Math.max(0, x - 50), // Center on click
      y: Math.max(0, y - 50),
      width: 100,
      height: 100,
      rotation: 0,
      color: '#3b82f6',
      opacity: 1,
      zIndex: blocks.length,
      properties: {},
    }

    onBlockCreate(newBlock)
  }

  // Handle block drag
  const handleBlockDragEnd = (block, e) => {
    const clone = {
      ...block,
      x: e.target.x(),
      y: e.target.y(),
    }
    onBlockUpdate(clone)
  }

  // Handle block resize (simulated with corner drag)
  const handleBlockResizeEnd = (block) => {
    if (stageRef.current) {
      const stage = stageRef.current
      const pointer = stage.getPointerPosition()
      const x = (pointer.x - canvasOffset.x) / scale
      const y = (pointer.y - canvasOffset.y) / scale

      const newWidth = Math.max(20, x - block.x)
      const newHeight = Math.max(20, y - block.y)

      onBlockUpdate({
        ...block,
        width: newWidth,
        height: newHeight,
      })
    }
  }

  const handleBlockRename = (block) => {
    const nextName = window.prompt('Enter block name', block.name || '')
    if (nextName === null) return

    const trimmedName = nextName.trim()
    if (!trimmedName || trimmedName === block.name) return

    onBlockUpdate({
      ...block,
      name: trimmedName,
    })
  }

  const renderBlockShape = (block) => {
    const commonProps = {
      fill: block.color,
      opacity: block.opacity,
      rotation: block.rotation,
      strokeWidth: selectedBlock?.id === block.id ? 2.5 : 1,
      stroke: selectedBlock?.id === block.id ? '#00d4ff' : 'rgba(255,255,255,0.24)',
      shadowColor: '#000000',
      shadowBlur: 8,
      shadowOpacity: 0.28,
      shadowOffset: { x: 0, y: 4 },
      onClick: () => onBlockSelect(block),
      onDblClick: () => onBlockOpenInnerView && onBlockOpenInnerView(block),
      onDragEnd: (e) => handleBlockDragEnd(block, e),
    }

    const shape = block.shape || 'rectangle'
    const centerX = block.x + block.width / 2
    const centerY = block.y + block.height / 2

    if (shape === 'circle') {
      return (
        <Ellipse
          x={centerX}
          y={centerY}
          radiusX={Math.max(10, block.width / 2)}
          radiusY={Math.max(10, block.height / 2)}
          {...commonProps}
        />
      )
    }

    if (shape === 'diamond') {
      return (
        <Line
          points={[
            centerX, block.y,
            block.x + block.width, centerY,
            centerX, block.y + block.height,
            block.x, centerY,
          ]}
          closed
          {...commonProps}
        />
      )
    }

    if (shape === 'triangle') {
      return (
        <Line
          points={[
            centerX, block.y,
            block.x + block.width, block.y + block.height,
            block.x, block.y + block.height,
          ]}
          closed
          {...commonProps}
        />
      )
    }

    if (shape === 'hexagon') {
      return (
        <RegularPolygon
          x={centerX}
          y={centerY}
          sides={6}
          radius={Math.max(10, Math.min(block.width, block.height) / 2)}
          scaleX={block.width > block.height ? block.width / Math.max(20, Math.min(block.width, block.height)) : 1}
          scaleY={block.height > block.width ? block.height / Math.max(20, Math.min(block.width, block.height)) : 1}
          {...commonProps}
        />
      )
    }

    return (
      <Rect
        x={block.x}
        y={block.y}
        width={block.width}
        height={block.height}
        cornerRadius={8}
        {...commonProps}
      />
    )
  }

  // Draw background grid
  const GridBackground = () => {
    const lines = []

    // Vertical lines
    for (let x = 0; x < canvasWidth; x += GRID_SIZE) {
      lines.push(
        <Line
          key={`v-${x}`}
          points={[x, 0, x, canvasHeight]}
          stroke="#333344"
          strokeWidth={0.5}
        />
      )
    }

    // Horizontal lines
    for (let y = 0; y < canvasHeight; y += GRID_SIZE) {
      lines.push(
        <Line
          key={`h-${y}`}
          points={[0, y, canvasWidth, y]}
          stroke="#333344"
          strokeWidth={0.5}
        />
      )
    }

    return <>{lines}</>
  }

  return (
    <div className="flex-1 bg-page rounded-lg border border-border overflow-hidden relative group">
      {/* Canvas Controls */}
      <div className="absolute top-4 right-4 z-10 bg-surface border border-border rounded-lg p-2 opacity-0 group-hover:opacity-100 transition flex gap-1">
        <button
          onClick={() => onScaleChange(Math.max(0.1, scale - 0.2))}
          className="p-1.5 hover:bg-panel rounded text-text-muted hover:text-primary transition"
          title="Zoom Out"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
          </svg>
        </button>
        <div className="px-2 py-1 text-xs text-text-muted tabular-nums">
          {Math.round(scale * 100)}%
        </div>
        <button
          onClick={() => onScaleChange(Math.min(5, scale + 0.2))}
          className="p-1.5 hover:bg-panel rounded text-text-muted hover:text-primary transition"
          title="Zoom In"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
          </svg>
        </button>
      </div>

      {/* Info Text */}
      <div className="absolute bottom-4 left-4 z-10 text-xs text-text-muted pointer-events-none">
        <p>{blocks.length} blocks • {canvasWidth}×{canvasHeight}px</p>
        <p className="mt-1">
          {selectedTool === 'draw' && 'Click canvas to add blocks'}
          {selectedTool === 'select' && 'Click blocks to select'}
          {selectedTool === 'text' && 'Click to add text labels'}
        </p>
      </div>

      {/* Konva Canvas */}
      <Stage
        ref={stageRef}
        width={window.innerWidth - 280} // Account for panels
        height={window.innerHeight - 120} // Account for top bar
        onWheel={handleWheel}
        onClick={handleCanvasClick}
        style={{
          cursor: selectedTool === 'draw' ? 'crosshair' : 'default',
        }}
      >
        <Layer scale={{ x: scale, y: scale }} offset={canvasOffset}>
          {/* Canvas Background - Light grid */}
          <Rect
            x={0}
            y={0}
            width={canvasWidth}
            height={canvasHeight}
            fill="#050d1a"
            stroke="#1e293b"
            strokeWidth={1}
          />

          {/* Grid Background */}
          {Array.from({ length: Math.ceil(canvasWidth / GRID_SIZE) }).map((_, col) =>
            Array.from({ length: Math.ceil(canvasHeight / GRID_SIZE) }).map((_, row) => (
              <Rect
                key={`grid-${col}-${row}`}
                x={col * GRID_SIZE}
                y={row * GRID_SIZE}
                width={GRID_SIZE}
                height={GRID_SIZE}
                stroke="#1a2332"
                strokeWidth={0.5}
                fill="transparent"
              />
            ))
          )}

          {/* Blocks */}
          {blocks.map(block => (
            <Group key={block.id} draggable={selectedTool === 'select'}>
              {renderBlockShape(block)}

              {/* Block Label - Name and Type */}
              <Text
                x={block.x + 4}
                y={block.y + 4}
                text={block.name}
                fontSize={11}
                fontFamily="Outfit"
                fontStyle="bold"
                fill="#ffffff"
                width={block.width - 8}
                align="center"
                shadowColor="#000"
                shadowBlur={4}
                shadowOpacity={0.3}
                onDblClick={() => handleBlockRename(block)}
                onDblTap={() => handleBlockRename(block)}
              />
              <Text
                x={block.x + 4}
                y={block.y + 18}
                text={`[${block.type}]`}
                fontSize={9}
                fontFamily="Outfit"
                fill="#a0aec0"
                width={block.width - 8}
                align="center"
                pointerEvents="none"
              />

              {/* Selection Handle - Bottom Right */}
              {selectedBlock?.id === block.id && selectedTool === 'select' && (
                <Rect
                  x={block.x + block.width - 6}
                  y={block.y + block.height - 6}
                  width={12}
                  height={12}
                  fill="#00d4ff"
                  stroke="#ffffff"
                  strokeWidth={1}
                  cursor="nwse-resize"
                  draggable
                  onDragEnd={() => handleBlockResizeEnd(block)}
                />
              )}
            </Group>
          ))}
        </Layer>
      </Stage>
    </div>
  )
}

export default EditorCanvas
