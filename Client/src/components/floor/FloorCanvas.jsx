/**
 * FloorCanvas Component
 * 
 * React Konva canvas showing floor layout with rooms
 * - Renders courtyard/common areas
 * - Renders rooms with color coding
 * - Supports room selection
 * - Supports zoom and pan
 */

import React, { useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { Stage, Layer, Rect, Text, Group } from 'react-konva'
import { selectRoom } from '@/features/rooms/roomsSlice'

// Room type to color mapping
const ROOM_COLOR_MAP = {
  Classroom: '#3b82f6',
  Lab: '#10b981',
  Staff: '#ef4444',
  Office: '#fbbf24',
  Corridor: '#6b7280',
  Washroom: '#38bdf8',
  Stairs: '#fb923c',
  Elevator: '#a78bfa',
  Entrance: '#34d399',
  Lobby: '#2dd4bf',
  Storage: '#9ca3af',
  Other: '#9ca3af',
  // Kept for rooms saved before Utility was retired.
  Utility: '#8b5cf6',
}

function FloorCanvas({ floor, rooms, selectedRoom, onRoomSelect }) {
  const dispatch = useDispatch()
  const stageRef = useRef(null)
  const [scale, setScale] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })

  const canvasWidth = 1200
  const canvasHeight = 800

  // Handle zoom with mouse wheel
  const handleWheel = (e) => {
    e.evt.preventDefault()

    const stage = stageRef.current
    if (!stage) return

    const oldScale = scale
    const zoomDirection = e.evt.deltaY > 0 ? -1 : 1
    const zoomFactor = 1.1
    const newScale = Math.max(0.5, Math.min(3, oldScale * Math.pow(zoomFactor, zoomDirection)))

    setScale(newScale)
  }

  // Handle pan/drag
  const handleMouseDown = (e) => {
    setIsDragging(true)
    const pos = e.currentTarget.getRelativePointerPosition()
    setDragStart({
      x: pos.x - offsetX,
      y: pos.y - offsetY,
    })
  }

  const handleMouseMove = (e) => {
    if (!isDragging) return

    const pos = e.currentTarget.getRelativePointerPosition()
    const newOffsetX = pos.x - dragStart.x
    const newOffsetY = pos.y - dragStart.y

    setOffsetX(newOffsetX)
    setOffsetY(newOffsetY)
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  // Handle room click
  const handleRoomClick = (room) => {
    if (onRoomSelect) {
      onRoomSelect(room)
      return
    }
    dispatch(selectRoom(room))
  }

  return (
    <div className="flex-1 bg-gray-950 flex flex-col overflow-hidden">
      {/* Canvas Info Bar */}
      <div className="bg-gray-800 px-4 py-2 flex justify-between items-center text-sm text-gray-300 border-b border-gray-700">
        <div className="flex gap-4">
          <span>Zoom: {(scale * 100).toFixed(0)}%</span>
          <span>Pan: ({offsetX.toFixed(0)}, {offsetY.toFixed(0)})</span>
          <span>Rooms: {rooms?.length || 0}</span>
        </div>
        <div className="text-xs text-gray-500">Scroll to zoom • Drag to pan</div>
      </div>

      {/* Canvas */}
      <div className="flex-1 flex items-center justify-center overflow-hidden">
        <Stage
          ref={stageRef}
          width={canvasWidth}
          height={canvasHeight}
          scaleX={scale}
          scaleY={scale}
          x={offsetX}
          y={offsetY}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          style={{
            cursor: isDragging ? 'grabbing' : 'grab',
            backgroundColor: '#030712',
          }}
        >
          <Layer>
            {/* Canvas Background */}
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
            {Array.from({ length: Math.ceil(canvasWidth / 100) + 1 }).map((_, i) => (
              <Rect
                key={`vgrid-${i}`}
                x={i * 100}
                y={0}
                width={0}
                height={canvasHeight}
                stroke="#374151"
                strokeWidth={0.5}
                opacity={0.2}
              />
            ))}
            {Array.from({ length: Math.ceil(canvasHeight / 100) + 1 }).map((_, i) => (
              <Rect
                key={`hgrid-${i}`}
                x={0}
                y={i * 100}
                width={canvasWidth}
                height={0}
                stroke="#374151"
                strokeWidth={0.5}
                opacity={0.2}
              />
            ))}

            {/* Courtyard/Center Area (light background) */}
            <Rect
              x={350}
              y={200}
              width={500}
              height={400}
              fill="#1f2937"
              stroke="#4b5563"
              strokeWidth={2}
              opacity={0.3}
            />
            <Text
              x={350}
              y={380}
              width={500}
              text="Courtyard"
              fontSize={20}
              fill="#6b7280"
              align="center"
              opacity={0.5}
            />

            {/* Rooms */}
            {rooms &&
              rooms.map(room => {
                const isSelected = selectedRoom?.id === room.id
                const roomColor = ROOM_COLOR_MAP[room.type] || ROOM_COLOR_MAP.Other

                return (
                  <Group key={room.id}>
                    {/* Room Rectangle */}
                    <Rect
                      x={room.x}
                      y={room.y}
                      width={room.width}
                      height={room.height}
                      fill={roomColor}
                      stroke={isSelected ? '#00d4ff' : '#1e40af'}
                      strokeWidth={isSelected ? 3 : 2}
                      opacity={0.8}
                      cornerRadius={4}
                      onClick={() => handleRoomClick(room)}
                      onMouseEnter={() => {
                        document.body.style.cursor = 'pointer'
                      }}
                      onMouseLeave={() => {
                        document.body.style.cursor = 'default'
                      }}
                    />

                    {/* Room Label */}
                    <Text
                      x={room.x + 4}
                      y={room.y + 4}
                      width={room.width - 8}
                      text={room.name}
                      fontSize={11}
                      fill="#ffffff"
                      wrap="word"
                      pointerEvents="none"
                    />

                    {/* Room Type Badge */}
                    <Rect
                      x={room.x + 4}
                      y={room.y + room.height - 20}
                      width={Math.max(room.width - 8, 60)}
                      height={16}
                      fill="#000000"
                      opacity={0.6}
                      cornerRadius={2}
                      pointerEvents="none"
                    />
                    <Text
                      x={room.x + 4}
                      y={room.y + room.height - 20}
                      width={Math.max(room.width - 8, 60)}
                      text={room.type}
                      fontSize={9}
                      fill="#ffffff"
                      align="center"
                      verticalAlign="middle"
                      height={16}
                      pointerEvents="none"
                    />

                    {/* Capacity info on hover */}
                    {isSelected && (
                      <Text
                        x={room.x}
                        y={room.y - 24}
                        text={`Capacity: ${room.capacity || 'N/A'}`}
                        fontSize={10}
                        fill="#00d4ff"
                        background="#000000"
                        backgroundCornerRadius={2}
                        padding={4}
                        pointerEvents="none"
                      />
                    )}
                  </Group>
                )
              })}

            {/* Canvas Border */}
            <Rect
              x={0}
              y={0}
              width={canvasWidth}
              height={canvasHeight}
              stroke="#6b7280"
              strokeWidth={1}
              opacity={0.3}
              pointerEvents="none"
            />
          </Layer>
        </Stage>
      </div>

      {/* Legend */}
      <div className="bg-gray-800 px-4 py-2 border-t border-gray-700 text-xs text-gray-400 flex gap-6">
        {Object.entries(ROOM_COLOR_MAP).map(([type, color]) => (
          <div key={type} className="flex items-center gap-2">
            <div
              className="w-4 h-4 rounded"
              style={{ backgroundColor: color }}
            />
            <span>{type}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default FloorCanvas
