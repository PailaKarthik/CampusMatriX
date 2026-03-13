/**
 * MapCanvas Component
 * 
 * Interactive canvas for displaying and editing campus map:
 * - Renders blocks from Redux state
 * - Supports zoom (updates scale in Redux)
 * - Supports drag/pan (updates offset in Redux)
 * - Shows GPS marker
 * - Controlled via Redux mapSlice
 */

import React, { useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Stage, Layer, Rect, Circle, Text, Group, Line } from 'react-konva'
import { gpsToCanvas } from '@/utils/gpsToCanvas'
import { setScale, setOffset } from '@/features/map/mapSlice'

/**
 * MapCanvas Component
 * 
 * @param {Object} props
 * @param {number} props.width - Canvas width (default: 1024)
 * @param {number} props.height - Canvas height (default: 768)
 * @param {Object} props.campusBounds - Campus boundary coordinates
 * @param {Function} props.onBlockClick - Callback when block is clicked
 * @param {Function} props.onCanvasClick - Callback when canvas is clicked
 * @param {boolean} props.showGrid - Show grid overlay (default: false)
 * @param {boolean} props.showGpsMarker - Show GPS marker (default: true)
 * @param {boolean} props.readonly - Disable interactions (default: false)
 */
function MapCanvas({
  width = 1024,
  height = 768,
  campusBounds = {
    north: 28.5370,
    south: 28.5340,
    east: 77.3930,
    west: 77.3890,
  },
  onBlockClick = null,
  onCanvasClick = null,
  showGrid = false,
  showGpsMarker = true,
  readonly = false,
}) {
  // Redux connections
  const dispatch = useDispatch()
  const { blocks } = useSelector(state => state.blocks)
  const { scale, offsetX, offsetY } = useSelector(state => state.map)
  const { latitude, longitude } = useSelector(state => state.gps)
  const { canvasWidth, canvasHeight } = useSelector(state => state.project)

  // Local state for drag
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const stageRef = useRef(null)
  const canvasWidth_ = canvasWidth || width
  const canvasHeight_ = canvasHeight || height

  // Handle zoom with mouse wheel
  const handleWheel = (e) => {
    if (readonly) return

    e.evt.preventDefault()

    const stage = stageRef.current
    if (!stage) return

    const oldScale = scale || 1
    const zoomDirection = e.evt.deltaY > 0 ? -1 : 1
    const zoomFactor = 1.1
    const newScale = Math.max(0.5, Math.min(5, oldScale * Math.pow(zoomFactor, zoomDirection)))

    dispatch(setScale(newScale))
  }

  // Handle drag/pan
  const handleMouseDown = (e) => {
    if (readonly) return

    setIsDragging(true)
    const pos = e.currentTarget.getRelativePointerPosition()
    setDragStart({
      x: pos.x - (offsetX || 0),
      y: pos.y - (offsetY || 0),
    })
  }

  const handleMouseMove = (e) => {
    if (!isDragging) return

    const pos = e.currentTarget.getRelativePointerPosition()
    const newOffsetX = pos.x - dragStart.x
    const newOffsetY = pos.y - dragStart.y

    dispatch(setOffset({ x: newOffsetX, y: newOffsetY }))
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  // Handle canvas click
  const handleStageClick = (e) => {
    // Only trigger if clicking on the stage itself, not on a block
    if (e.target === stageRef.current) {
      const pos = e.currentTarget.getRelativePointerPosition()
      onCanvasClick?.({ x: pos.x, y: pos.y })
    }
  }

  // Handle block click
  const handleBlockClick = (blockId, e) => {
    e.cancelBubble = true // Prevent stage click
    onBlockClick?.(blockId)
  }

  // Convert GPS coordinates to canvas coordinates
  const gpsMarkerCoords = latitude && longitude
    ? gpsToCanvas(latitude, longitude, canvasWidth_, canvasHeight_, campusBounds)
    : null

  const currentScale = scale || 1
  const currentOffsetX = offsetX || 0
  const currentOffsetY = offsetY || 0

  return (
    <div className="flex flex-col bg-gray-900 rounded-lg border border-gray-700 overflow-hidden">
      {/* Canvas Info Bar */}
      <div className="bg-gray-800 px-4 py-2 flex justify-between items-center text-sm text-gray-300">
        <div className="flex gap-4">
          <span>Zoom: {(currentScale * 100).toFixed(0)}%</span>
          <span>Pan: ({currentOffsetX.toFixed(0)}, {currentOffsetY.toFixed(0)})</span>
          {gpsMarkerCoords && (
            <span>GPS: ({latitude.toFixed(4)}, {longitude.toFixed(4)})</span>
          )}
        </div>
        <div className="text-xs text-gray-500">
          {!readonly && 'Scroll to zoom • Drag to pan'}
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 bg-gray-950 flex items-center justify-center overflow-hidden">
        <Stage
          ref={stageRef}
          width={canvasWidth_}
          height={canvasHeight_}
          scaleX={currentScale}
          scaleY={currentScale}
          x={currentOffsetX}
          y={currentOffsetY}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onClick={handleStageClick}
          style={{
            cursor: isDragging ? 'grabbing' : readonly ? 'default' : 'grab',
            backgroundColor: '#030712',
          }}
        >
          <Layer>
            {/* Grid Background */}
            {showGrid && (
              <Group>
                {/* Vertical lines */}
                {Array.from({ length: Math.ceil(canvasWidth_ / 100) + 1 }).map((_, i) => (
                  <Line
                    key={`vline-${i}`}
                    points={[i * 100, 0, i * 100, canvasHeight_]}
                    stroke="#374151"
                    strokeWidth={0.5}
                    opacity={0.3}
                  />
                ))}
                {/* Horizontal lines */}
                {Array.from({ length: Math.ceil(canvasHeight_ / 100) + 1 }).map((_, i) => (
                  <Line
                    key={`hline-${i}`}
                    points={[0, i * 100, canvasWidth_, i * 100]}
                    stroke="#374151"
                    strokeWidth={0.5}
                    opacity={0.3}
                  />
                ))}
              </Group>
            )}

            {/* Blocks */}
            {blocks &&
              blocks.map(block => (
                <Rect
                  key={block.id}
                  x={block.x || 0}
                  y={block.y || 0}
                  width={block.width || 100}
                  height={block.height || 100}
                  fill={block.fill || '#3b82f6'}
                  stroke="#1e40af"
                  strokeWidth={2}
                  opacity={0.8}
                  onClick={(e) => handleBlockClick(block.id, e)}
                  onMouseEnter={() => {
                    if (!readonly) {
                      document.body.style.cursor = 'pointer'
                    }
                  }}
                  onMouseLeave={() => {
                    document.body.style.cursor = 'default'
                  }}
                  cornerRadius={4}
                />
              ))}

            {/* Block Labels */}
            {blocks &&
              blocks.map(block => (
                <Text
                  key={`label-${block.id}`}
                  x={(block.x || 0) + (block.width || 100) / 2}
                  y={(block.y || 0) + (block.height || 100) / 2}
                  text={block.name || block.id}
                  fontSize={12}
                  fill="#ffffff"
                  align="center"
                  verticalAlign="middle"
                  width={Math.max(block.width - 10 || 90, 50)}
                  wrap="word"
                  pointerEvents="none"
                  opacity={0.9}
                />
              ))}

            {/* GPS Marker */}
            {showGpsMarker && gpsMarkerCoords && (
              <Group>
                {/* Outer circle (pulse effect) */}
                <Circle
                  x={gpsMarkerCoords.x}
                  y={gpsMarkerCoords.y}
                  radius={15}
                  fill="#ef4444"
                  opacity={0.2}
                />
                {/* Main marker circle */}
                <Circle
                  x={gpsMarkerCoords.x}
                  y={gpsMarkerCoords.y}
                  radius={8}
                  fill="#dc2626"
                  stroke="#991b1b"
                  strokeWidth={2}
                  opacity={0.95}
                />
                {/* Center dot */}
                <Circle
                  x={gpsMarkerCoords.x}
                  y={gpsMarkerCoords.y}
                  radius={3}
                  fill="#fecaca"
                  opacity={1}
                />
                {/* GPS Coordinates Label */}
                <Text
                  x={gpsMarkerCoords.x + 15}
                  y={gpsMarkerCoords.y - 15}
                  text={`GPS\n${latitude.toFixed(4)}\n${longitude.toFixed(4)}`}
                  fontSize={10}
                  fill="#fecaca"
                  align="left"
                  padding={4}
                  background="#7f1d1d"
                  backgroundCornerRadius={4}
                />
              </Group>
            )}

            {/* Canvas Bounds Border */}
            <Rect
              x={0}
              y={0}
              width={canvasWidth_}
              height={canvasHeight_}
              stroke="#6b7280"
              strokeWidth={1}
              opacity={0.3}
              pointerEvents="none"
            />

            {/* Center Crosshair */}
            <Group opacity={0.2} pointerEvents="none">
              <Line
                points={[canvasWidth_ / 2 - 20, canvasHeight_ / 2, canvasWidth_ / 2 + 20, canvasHeight_ / 2]}
                stroke="#9ca3af"
                strokeWidth={1}
              />
              <Line
                points={[canvasWidth_ / 2, canvasHeight_ / 2 - 20, canvasWidth_ / 2, canvasHeight_ / 2 + 20]}
                stroke="#9ca3af"
                strokeWidth={1}
              />
            </Group>
          </Layer>
        </Stage>
      </div>

      {/* Controls Info */}
      <div className="bg-gray-800 px-4 py-2 text-xs text-gray-400 border-t border-gray-700">
        Canvas: {canvasWidth_}×{canvasHeight_} | Blocks: {blocks?.length || 0} | Campus Bounds: N{campusBounds.north.toFixed(4)}
        {' '}S{campusBounds.south.toFixed(4)} E{campusBounds.east.toFixed(4)} W{campusBounds.west.toFixed(4)}
      </div>
    </div>
  )
}

export default MapCanvas
