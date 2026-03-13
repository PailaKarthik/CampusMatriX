/**
 * Floor Design Modal
 * 
 * Modal for selecting a floor and designing room layouts
 * Features:
 * - Floor selection dropdown
 * - Floor creation
 * - Room design canvas
 * - Room management (add, edit, delete rooms)
 */

import React, { useState, useEffect } from 'react'
import { Input, PrimaryButton, GhostButton } from '@/components/ui'
import FloorCanvas from './FloorCanvas'

function FloorDesignModal({ block, onClose, onSave }) {
  const [floors, setFloors] = useState([])
  const [selectedFloor, setSelectedFloor] = useState(null)
  const [isCreatingFloor, setIsCreatingFloor] = useState(false)
  const [newFloorName, setNewFloorName] = useState('')
  const [rooms, setRooms] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  // Load floors on mount
  useEffect(() => {
    loadFloors()
  }, [])

  const loadFloors = async () => {
    try {
      setIsLoading(true)
      // TODO: Call API to fetch floors for this block
      // const response = await blockApi.getBlockFloors(block.id)
      // setFloors(response)
      
      // For now, initialize with empty floors
      setFloors([])
      setSelectedFloor(null)
    } catch (error) {
      console.error('Failed to load floors:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateFloor = () => {
    if (!newFloorName.trim()) return

    const newFloor = {
      id: `floor-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: newFloorName,
      blockId: block.id,
      rooms: [],
    }

    setFloors([...floors, newFloor])
    setSelectedFloor(newFloor)
    setIsCreatingFloor(false)
    setNewFloorName('')
    setRooms([])
  }

  const handleFloorSelect = (floor) => {
    setSelectedFloor(floor)
    setRooms(floor.rooms || [])
  }

  const handleRoomsUpdate = (updatedRooms) => {
    setRooms(updatedRooms)
    if (selectedFloor) {
      const updated = {
        ...selectedFloor,
        rooms: updatedRooms,
      }
      setSelectedFloor(updated)
      setFloors(floors.map(f => f.id === updated.id ? updated : f))
    }
  }

  const handleSave = async () => {
    try {
      // TODO: Save floors and rooms to backend
      // await blockApi.updateBlockFloors(block.id, floors)
      
      console.log('Saving floors:', floors)
      onSave(floors)
      onClose()
    } catch (error) {
      console.error('Failed to save floors:', error)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-border bg-panel">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-primary">{block.name} - Floor Design</h2>
              <p className="text-sm text-text-muted mt-1">{block.type} • Design room layouts for each floor</p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-panel rounded text-text-muted hover:text-primary transition"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex">
          {/* Left Sidebar - Floor List */}
          <div className="w-60 border-r border-border bg-panel/20 flex flex-col overflow-hidden">
            {/* Floor List Header */}
            <div className="p-3 border-b border-border">
              <h3 className="text-xs font-bold text-primary uppercase tracking-wide">Floors</h3>
              <p className="text-xs text-text-muted mt-1">{floors.length} floor{floors.length !== 1 ? 's' : ''}</p>
            </div>

            {/* Floor List */}
            <div className="flex-1 overflow-y-auto">
              {floors.length === 0 ? (
                <div className="p-4 text-center text-xs text-text-muted">
                  No floors yet. Create one to start designing rooms.
                </div>
              ) : (
                <div className="divide-y divide-border/30">
                  {floors.map(floor => (
                    <button
                      key={floor.id}
                      onClick={() => handleFloorSelect(floor)}
                      className={`w-full text-left p-3 transition ${ 
                        selectedFloor?.id === floor.id 
                          ? 'bg-blue-primary/20 border-l-2 border-l-blue-primary' 
                          : 'hover:bg-panel/50'
                      }`}
                    >
                      <p className="text-sm font-medium text-primary">{floor.name}</p>
                      <p className="text-xs text-text-muted mt-1">{floor.rooms?.length || 0} room{floor.rooms?.length !== 1 ? 's' : ''}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Create Floor Controls */}
            {isCreatingFloor ? (
              <div className="p-3 border-t border-border space-y-2 bg-panel/50">
                <Input
                  placeholder="Floor name (e.g., Ground Floor)"
                  value={newFloorName}
                  onChange={(e) => setNewFloorName(e.target.value)}
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleCreateFloor}
                    className="flex-1 px-2 py-1.5 bg-blue-primary hover:bg-blue-primary/90 text-white rounded text-xs font-medium transition disabled:opacity-50"
                    disabled={!newFloorName.trim()}
                  >
                    Create
                  </button>
                  <button
                    onClick={() => {
                      setIsCreatingFloor(false)
                      setNewFloorName('')
                    }}
                    className="flex-1 px-2 py-1.5 bg-panel/50 hover:bg-panel text-text-muted rounded text-xs font-medium transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 border-t border-border bg-panel/50">
                <button
                  onClick={() => setIsCreatingFloor(true)}
                  className="w-full px-3 py-2 bg-blue-primary/20 hover:bg-blue-primary/30 text-blue-primary rounded text-xs font-medium transition flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  New Floor
                </button>
              </div>
            )}
          </div>

          {/* Right Side - Floor Design Canvas */}
          {selectedFloor ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Canvas Header */}
              <div className="p-3 border-b border-border bg-panel/50">
                <p className="text-sm font-semibold text-primary">{selectedFloor.name}</p>
                <p className="text-xs text-text-muted mt-1">{rooms.length} room{rooms.length !== 1 ? 's' : ''}</p>
              </div>

              {/* Floor Design Canvas */}
              <div className="flex-1 overflow-hidden">
                <FloorCanvas
                  floor={selectedFloor}
                  rooms={rooms}
                  onRoomsUpdate={handleRoomsUpdate}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-page">
              <div className="text-center">
                <p className="text-lg font-semibold text-text-muted mb-2">No floor selected</p>
                <p className="text-sm text-text-muted mb-4">Create or select a floor to design rooms</p>
                <button
                  onClick={() => setIsCreatingFloor(true)}
                  className="px-4 py-2 bg-blue-primary hover:bg-blue-primary/90 text-white rounded font-medium transition"
                >
                  Create First Floor
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-panel/50 flex gap-2 justify-end">
          <GhostButton onClick={onClose} size="sm">
            Cancel
          </GhostButton>
          <PrimaryButton onClick={handleSave} size="sm" disabled={floors.length === 0}>
            Save Floor Design
          </PrimaryButton>
        </div>
      </div>
    </div>
  )
}

export default FloorDesignModal
