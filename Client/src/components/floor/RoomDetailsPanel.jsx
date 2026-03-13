/**
 * RoomDetailsPanel Component
 * 
 * Right sidebar showing selected room properties and edit capabilities
 */

import React, { useState, useEffect } from 'react'
import { Input } from '@/components/ui'

function RoomDetailsPanel({ room, onUpdate, onDelete }) {
  // Local state for editing
  const [properties, setProperties] = useState({
    name: '',
    type: 'Classroom',
    branch: '',
    timeTable: '',
    capacity: 0,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  })

  const [isDirty, setIsDirty] = useState(false)

  // Update properties when room changes
  useEffect(() => {
    if (room) {
      setProperties({
        name: room.name || '',
        type: room.type || 'Classroom',
        branch: room.branch || '',
        timeTable: room.timeTable || '',
        capacity: room.capacity || 0,
        x: room.x || 0,
        y: room.y || 0,
        width: room.width || 100,
        height: room.height || 100,
      })
      setIsDirty(false)
    }
  }, [room])

  // Handle property change
  const handlePropertyChange = (key, value) => {
    const newProperties = { ...properties }

    if (['capacity', 'x', 'y', 'width', 'height'].includes(key)) {
      newProperties[key] = Math.max(0, parseFloat(value) || 0)
    } else {
      newProperties[key] = value
    }

    setProperties(newProperties)
    setIsDirty(true)
  }

  // Handle save
  const handleSave = async () => {
    const updatedRoom = {
      ...room,
      ...properties,
    }
    const saved = await onUpdate(updatedRoom)
    if (saved !== false) {
      setIsDirty(false)
    }
  }

  // Handle delete
  const handleDelete = async () => {
    if (window.confirm(`Delete "${room.name}"? This cannot be undone.`)) {
      await onDelete(room.id)
    }
  }

  if (!room) {
    return (
      <div className="w-64 bg-gray-900 border-l border-gray-700 p-4 flex items-center justify-center text-gray-400 text-sm">
        No room selected
      </div>
    )
  }

  return (
    <div className="w-64 bg-gray-900 border-l border-gray-700 overflow-y-auto flex flex-col">
      {/* Header */}
      <div className="sticky top-0 bg-gray-800 border-b border-gray-700 p-4 z-10">
        <h2 className="text-sm font-bold text-gray-100">Room Details</h2>
        <p className="text-xs text-gray-400 mt-1 truncate">{room.id}</p>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 space-y-4">
        {/* Room Info Box */}
        <div className="bg-gray-800 rounded p-3 border border-gray-700">
          <div>
            <span className="text-xs font-semibold text-gray-400">Type:</span>
            <span className="text-sm text-gray-200 ml-2">{room.type}</span>
          </div>
          <div className="mt-2">
            <span className="text-xs font-semibold text-gray-400">Capacity:</span>
            <span className="text-sm text-gray-200 ml-2">{room.capacity || 'N/A'}</span>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-gray-700" />

        {/* Name Field */}
        <div>
          <label htmlFor="room-name" className="block text-xs font-semibold text-gray-300 mb-1">
            Name
          </label>
          <Input
            id="room-name"
            type="text"
            value={properties.name}
            onChange={(e) => handlePropertyChange('name', e.target.value)}
            placeholder="Room name"
            className="w-full"
          />
        </div>

        {/* Type Field */}
        <div>
          <label htmlFor="room-type" className="block text-xs font-semibold text-gray-300 mb-1">
            Type
          </label>
          <select
            id="room-type"
            value={properties.type}
            onChange={(e) => handlePropertyChange('type', e.target.value)}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          >
            <option value="Classroom">Classroom</option>
            <option value="Lab">Lab</option>
            <option value="Staff">Staff Room</option>
            <option value="Office">Office</option>
            <option value="Utility">Utility</option>
            <option value="Corridor">Corridor</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {/* Branch Field */}
        <div>
          <label htmlFor="room-branch" className="block text-xs font-semibold text-gray-300 mb-1">
            Branch
          </label>
          <Input
            id="room-branch"
            type="text"
            value={properties.branch}
            onChange={(e) => handlePropertyChange('branch', e.target.value)}
            placeholder="e.g. CSE"
            className="w-full"
          />
        </div>

        {/* Time Table Field */}
        <div>
          <label htmlFor="room-timetable" className="block text-xs font-semibold text-gray-300 mb-1">
            Time Table
          </label>
          <textarea
            id="room-timetable"
            value={properties.timeTable}
            onChange={(e) => handlePropertyChange('timeTable', e.target.value)}
            placeholder="Add class schedule details"
            className="w-full min-h-[96px] px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-gray-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Capacity Field */}
        <div>
          <label htmlFor="room-capacity" className="block text-xs font-semibold text-gray-300 mb-1">
            Capacity <span className="text-gray-500">(people)</span>
          </label>
          <Input
            id="room-capacity"
            type="number"
            value={properties.capacity}
            onChange={(e) => handlePropertyChange('capacity', e.target.value)}
            min="0"
            step="1"
            className="w-full"
          />
        </div>

        {/* Divider */}
        <div className="h-px bg-gray-700" />

        {/* Position Section */}
        <div>
          <h3 className="text-xs font-semibold text-gray-400 mb-3">Position</h3>
          <div className="space-y-3">
            <div>
              <label htmlFor="room-x" className="block text-xs text-gray-400 mb-1">
                X <span className="text-gray-500">(px)</span>
              </label>
              <Input
                id="room-x"
                type="number"
                value={properties.x}
                onChange={(e) => handlePropertyChange('x', e.target.value)}
                step="10"
                className="w-full"
              />
            </div>

            <div>
              <label htmlFor="room-y" className="block text-xs text-gray-400 mb-1">
                Y <span className="text-gray-500">(px)</span>
              </label>
              <Input
                id="room-y"
                type="number"
                value={properties.y}
                onChange={(e) => handlePropertyChange('y', e.target.value)}
                step="10"
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-gray-700" />

        {/* Dimensions Section */}
        <div>
          <h3 className="text-xs font-semibold text-gray-400 mb-3">Dimensions</h3>
          <div className="space-y-3">
            <div>
              <label htmlFor="room-width" className="block text-xs text-gray-400 mb-1">
                Width <span className="text-gray-500">(px)</span>
              </label>
              <Input
                id="room-width"
                type="number"
                value={properties.width}
                onChange={(e) => handlePropertyChange('width', e.target.value)}
                min="20"
                step="10"
                className="w-full"
              />
            </div>

            <div>
              <label htmlFor="room-height" className="block text-xs text-gray-400 mb-1">
                Height <span className="text-gray-500">(px)</span>
              </label>
              <Input
                id="room-height"
                type="number"
                value={properties.height}
                onChange={(e) => handlePropertyChange('height', e.target.value)}
                min="20"
                step="10"
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer Buttons */}
      <div className="sticky bottom-0 bg-gray-800 border-t border-gray-700 p-4 space-y-2">
        {isDirty ? (
          <>
            <button
              onClick={handleSave}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded transition-colors"
            >
              Save Changes
            </button>
            <button
              onClick={() => {
                setProperties({
                  name: room.name || '',
                  type: room.type || 'Classroom',
                  branch: room.branch || '',
                  timeTable: room.timeTable || '',
                  capacity: room.capacity || 0,
                  x: room.x || 0,
                  y: room.y || 0,
                  width: room.width || 100,
                  height: room.height || 100,
                })
                setIsDirty(false)
              }}
              className="w-full px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm font-semibold rounded transition-colors"
            >
              Discard
            </button>
          </>
        ) : (
          <button
            onClick={handleDelete}
            className="w-full px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded transition-colors"
          >
            Delete Room
          </button>
        )}
      </div>
    </div>
  )
}

export default RoomDetailsPanel
