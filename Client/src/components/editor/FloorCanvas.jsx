/**
 * Floor Canvas Component
 * 
 * Canvas for designing room layouts on a floor
 * Features:
 * - Drag-drop to add rooms
 * - Resize rooms
 * - Edit room names
 * - Delete rooms
 * - Grid-based layout
 */

import React, { useRef, useState } from 'react'
import { Stage, Layer, Rect, Text, Group, Line } from 'react-konva'

const GRID_SIZE = 20

function FloorCanvas({ floor, rooms, onRoomsUpdate }) {
  const stageRef = useRef(null)
  const layerRef = useRef(null)
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [selectedRoom, setSelectedRoom] = useState(null)
  const [isAddingRoom, setIsAddingRoom] = useState(false)
  const [roomNameInput, setRoomNameInput] = useState('')
  const [draggedRoom, setDraggedRoom] = useState(null)

  const canvasWidth = 1200
  const canvasHeight = 800
  const roomTypes = ['Classroom', 'Lab', 'Office', 'Staff', 'Corridor', 'Washroom', 'Stairs', 'Elevator', 'Entrance', 'Lobby', 'Storage', 'Other']
  const roomColors = {
    'Classroom': '#60a5fa',
    'Lab': '#93c5fd',
    'Office': '#dbeafe',
    'Staff': '#fca5a5',
    'Corridor': '#9ca3af',
    'Washroom': '#7dd3fc',
    'Stairs': '#fdba74',
    'Elevator': '#c4b5fd',
    'Entrance': '#6ee7b7',
    'Lobby': '#5eead4',
    'Storage': '#9ca3af',
    'Other': '#d1d5db',
  }

  // Generate unique ID
  const generateId = () => {
    return `room-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  // Handle canvas zoom
  const handleWheel = (e) => {
    e.evt.preventDefault()
    const stage = stageRef.current
    if (!stage) return

    const oldScale = scale
    const pointer = stage.getPointerPosition()

    const newScale = e.evt.deltaY > 0 ? scale * 0.95 : scale * 1.05
    const clampedScale = Math.max(0.1, Math.min(5, newScale))

    setScale(clampedScale)

    const newPos = {
      x: pointer.x - (pointer.x - offset.x) * (clampedScale / oldScale),
      y: pointer.y - (pointer.y - offset.y) * (clampedScale / oldScale),
    }

    setOffset(newPos)
  }

  // Add new room
  const handleAddRoom = (e) => {
    if (!isAddingRoom) return

    const stage = stageRef.current
    if (!stage) return

    const pos = stage.getPointerPosition()
    const x = (pos.x - offset.x) / scale
    const y = (pos.y - offset.y) / scale

    const newRoom = {
      id: generateId(),
      name: roomNameInput || 'Unnamed Room',
      type: 'room',
      x: Math.max(0, x - 50),
      y: Math.max(0, y - 50),
      width: 100,
      height: 100,
      color: roomColors[roomNameInput] || '#60a5fa',
      floorId: floor.id,
    }

    onRoomsUpdate([...rooms, newRoom])
    setIsAddingRoom(false)
    setRoomNameInput('')
  }

  // Update room position
  const handleRoomDragEnd = (room, e) => {
    const updated = rooms.map(r =>
      r.id === room.id
        ? { ...r, x: e.target.x(), y: e.target.y() }
        : r
    )
    onRoomsUpdate(updated)
  }

  // Update room size
  const handleRoomResizeEnd = (room) => {
    const stage = stageRef.current
    if (!stage) return

    const pointer = stage.getPointerPosition()
    const x = (pointer.x - offset.x) / scale
    const y = (pointer.y - offset.y) / scale

    const newWidth = Math.max(30, x - room.x)
    const newHeight = Math.max(30, y - room.y)

    const updated = rooms.map(r =>
      r.id === room.id
        ? { ...r, width: newWidth, height: newHeight }
        : r
    )
    onRoomsUpdate(updated)
  }

  // Delete room
  const handleDeleteRoom = (roomId) => {
    onRoomsUpdate(rooms.filter(r => r.id !== roomId))
    setSelectedRoom(null)
  }

  // Update room name
  const handleRoomNameChange = (roomId, newName) => {
    const updated = rooms.map(r =>
      r.id === roomId ? { ...r, name: newName } : r
    )
    onRoomsUpdate(updated)
  }

  return (
    <div className="flex h-full">
      {/* Main Canvas */}
      <div className="flex-1 bg-page rounded relative group overflow-hidden">
        {/* Controls */}
        <div className="absolute top-4 right-4 z-10 bg-surface border border-border rounded-lg p-2 opacity-0 group-hover:opacity-100 transition flex gap-1">
          <button
            onClick={() => setScale(Math.max(0.1, scale - 0.2))}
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
            onClick={() => setScale(Math.min(5, scale + 0.2))}
            className="p-1.5 hover:bg-panel rounded text-text-muted hover:text-primary transition"
            title="Zoom In"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
            </svg>
          </button>
        </div>

        {/* Status Bar */}
        <div className="absolute bottom-4 left-4 z-10 text-xs text-text-muted pointer-events-none">
          <p>{rooms.length} room{rooms.length !== 1 ? 's' : ''} • {canvasWidth}×{canvasHeight}px</p>
          {isAddingRoom ? (
            <p className="mt-1">Click to place room</p>
          ) : (
            <p className="mt-1">Click room to select, use panel to edit</p>
          )}
        </div>

        {/* Stage/Canvas */}
        <Stage
          ref={stageRef}
          width={window.innerWidth - 240 - 300}
          height={window.innerHeight - 240}
          onWheel={handleWheel}
          onClick={handleAddRoom}
          style={{
            cursor: isAddingRoom ? 'crosshair' : 'default',
          }}
        >
          <Layer scale={{ x: scale, y: scale }} offset={offset}>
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

            {/* Rooms */}
            {rooms.map(room => (
              <Group key={room.id} draggable>
                {/* Room Rectangle */}
                <Rect
                  x={room.x}
                  y={room.y}
                  width={room.width}
                  height={room.height}
                  fill={room.color}
                  opacity={0.8}
                  strokeWidth={selectedRoom?.id === room.id ? 2 : 1}
                  stroke={selectedRoom?.id === room.id ? '#00d4ff' : '#ffffff'}
                  onClick={() => setSelectedRoom(room)}
                  onDragEnd={(e) => handleRoomDragEnd(room, e)}
                  cornerRadius={4}
                />

                {/* Room Label */}
                <Text
                  x={room.x + 4}
                  y={room.y + Math.max(10, room.height / 2 - 20)}
                  text={room.name}
                  fontSize={11}
                  fontFamily="Outfit"
                  fill="#ffffff"
                  fontStyle="bold"
                  width={room.width - 8}
                  align="center"
                  pointerEvents="none"
                />

                {/* Resize Handle */}
                {selectedRoom?.id === room.id && (
                  <Rect
                    x={room.x + room.width - 6}
                    y={room.y + room.height - 6}
                    width={12}
                    height={12}
                    fill="#00d4ff"
                    stroke="#ffffff"
                    strokeWidth={1}
                    cursor="nwse-resize"
                    draggable
                    onDragEnd={() => handleRoomResizeEnd(room)}
                  />
                )}
              </Group>
            ))}
          </Layer>
        </Stage>
      </div>

      {/* Right Sidebar - Room Management */}
      <div className="w-80 border-l border-border bg-panel/20 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-3 border-b border-border bg-panel">
          <h3 className="text-sm font-bold text-primary">Rooms</h3>
          <p className="text-xs text-text-muted mt-1">{rooms.length} room{rooms.length !== 1 ? 's' : ''}</p>
        </div>

        {/* Room List */}
        <div className="flex-1 overflow-y-auto border-b border-border/30">
          {rooms.length === 0 ? (
            <div className="p-4 text-center text-xs text-text-muted">
              No rooms yet. Click "Add Room" to create one.
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {rooms.map(room => (
                <div
                  key={room.id}
                  onClick={() => setSelectedRoom(room)}
                  className={`p-3 cursor-pointer transition ${ 
                    selectedRoom?.id === room.id 
                      ? 'bg-blue-primary/20 border-l-2 border-l-blue-primary' 
                      : 'hover:bg-panel/50'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div
                      className="w-4 h-4 rounded flex-shrink-0 mt-1"
                      style={{ backgroundColor: room.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-primary truncate">{room.name}</p>
                      <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                        {Math.round(room.width)}×{Math.round(room.height)}px
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Room Editor */}
        {selectedRoom && (
          <div className="p-3 border-t border-border space-y-2 bg-panel/50">
            <div>
              <label className="block text-xs font-medium text-primary mb-1">Name</label>
              <input
                type="text"
                value={selectedRoom.name}
                onChange={(e) => handleRoomNameChange(selectedRoom.id, e.target.value)}
                className="w-full px-2 py-1.5 bg-surface border border-border rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-primary mb-1">Width</label>
                <input
                  type="number"
                  value={Math.round(selectedRoom.width)}
                  onChange={(e) => {
                    const updated = rooms.map(r =>
                      r.id === selectedRoom.id ? { ...r, width: parseInt(e.target.value) } : r
                    )
                    onRoomsUpdate(updated)
                    setSelectedRoom({ ...selectedRoom, width: parseInt(e.target.value) })
                  }}
                  className="w-full px-2 py-1.5 bg-surface border border-border rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-primary mb-1">Height</label>
                <input
                  type="number"
                  value={Math.round(selectedRoom.height)}
                  onChange={(e) => {
                    const updated = rooms.map(r =>
                      r.id === selectedRoom.id ? { ...r, height: parseInt(e.target.value) } : r
                    )
                    onRoomsUpdate(updated)
                    setSelectedRoom({ ...selectedRoom, height: parseInt(e.target.value) })
                  }}
                  className="w-full px-2 py-1.5 bg-surface border border-border rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
                />
              </div>
            </div>

            <button
              onClick={() => handleDeleteRoom(selectedRoom.id)}
              className="w-full px-3 py-2 bg-red-primary/20 hover:bg-red-primary/30 text-red-primary rounded text-xs font-medium transition"
            >
              Delete Room
            </button>
          </div>
        )}

        {/* Add Room Button */}
        <div className="p-3 border-t border-border bg-panel/50">
          {isAddingRoom ? (
            <div className="space-y-2">
              <select
                value={roomNameInput}
                onChange={(e) => setRoomNameInput(e.target.value)}
                autoFocus
                className="w-full px-2 py-1.5 bg-surface border border-border rounded text-xs text-primary focus:outline-none focus:ring-1 focus:ring-blue-primary"
              >
                <option value="">Select room type...</option>
                {roomTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsAddingRoom(false)}
                  className="flex-1 px-2 py-1.5 bg-panel/50 hover:bg-panel text-text-muted rounded text-xs font-medium transition"
                >
                  Cancel
                </button>
                <button
                  disabled={!roomNameInput.trim()}
                  className="flex-1 px-2 py-1.5 bg-blue-primary/50 text-blue-primary rounded text-xs font-medium transition disabled:opacity-50"
                >
                  Ready (click canvas)
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setIsAddingRoom(true)}
              className="w-full px-3 py-2 bg-blue-primary/20 hover:bg-blue-primary/30 text-blue-primary rounded text-xs font-medium transition flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Room
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default FloorCanvas
