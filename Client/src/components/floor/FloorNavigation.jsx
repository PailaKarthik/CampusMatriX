/**
 * FloorNavigation Component
 * 
 * Left sidebar showing floor list with selection
 */

import React from 'react'

function FloorNavigation({ floors, selectedFloor, onFloorSelect }) {
  if (!floors || floors.length === 0) {
    return (
      <div className="w-64 bg-gray-800 border-r border-gray-700 p-4 text-gray-400 text-sm">
        No floors available
      </div>
    )
  }

  // Sort floors by level
  const sortedFloors = [...floors].sort((a, b) => (a.level || 0) - (b.level || 0))

  return (
    <div className="w-64 bg-gray-800 border-r border-gray-700 overflow-y-auto">
      {/* Header */}
      <div className="sticky top-0 bg-gray-900 border-b border-gray-700 p-4 z-10">
        <h2 className="text-sm font-bold text-gray-100">Floors</h2>
      </div>

      {/* Floor List */}
      <div className="p-3 space-y-2">
        {sortedFloors.map(floor => (
          <button
            key={floor.id}
            onClick={() => onFloorSelect(floor)}
            className={`w-full text-left px-4 py-3 rounded transition-colors ${
              selectedFloor?.id === floor.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            <div className="font-semibold text-sm">{floor.name}</div>
            <div className="text-xs text-gray-400 mt-1">
              Level {floor.level || 0}
            </div>
          </button>
        ))}
      </div>

      {/* Divider */}
      <div className="h-px bg-gray-700 mx-4" />

      {/* Floor Info */}
      {selectedFloor && (
        <div className="p-4 text-xs text-gray-400 space-y-2">
          <div>
            <span className="text-gray-500">Floor ID:</span> {selectedFloor.id}
          </div>
          <div>
            <span className="text-gray-500">Rooms:</span>{' '}
            {selectedFloor.rooms?.length || 0}
          </div>
        </div>
      )}
    </div>
  )
}

export default FloorNavigation
