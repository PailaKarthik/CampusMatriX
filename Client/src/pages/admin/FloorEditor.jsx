/**
 * FloorEditor Page
 * 
 * Main page for editing floor layouts with room management
 * - Floor navigation on left
 * - Interactive canvas in center (React Konva)
 * - Room details panel on right
 */

import React, { useState, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router-dom'
import { setFloors, selectFloor } from '@/features/floors/floorsSlice'
import {
  setRooms,
  addRoom,
  updateRoom,
  deleteRoom,
  selectRoom,
  deselectRoom,
} from '@/features/rooms/roomsSlice'
import { blockApi, roomApi } from '@/api'
import FloorNavigation from '@/components/floor/FloorNavigation'
import FloorCanvas from '@/components/floor/FloorCanvas'
import RoomDetailsPanel from '@/components/floor/RoomDetailsPanel'

function FloorEditor() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { blockId } = useParams()

  // Redux state
  const token = useSelector(state => state.auth.token)
  const floors = useSelector(state => state.floors.floors)
  const selectedFloor = useSelector(state => state.floors.selectedFloor)
  const rooms = useSelector(state => state.rooms.rooms)
  const selectedRoom = useSelector(state => state.rooms.selectedRoom)

  // Local state
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Check auth on mount
  useEffect(() => {
    if (!token) {
      navigate('/login')
    }
  }, [token, navigate])

  // Load floors and rooms on mount
  useEffect(() => {
    if (!blockId) return

    const loadFloorData = async () => {
      setLoading(true)
      setError(null)
      try {
        const floorsResponse = await blockApi.getBlockFloors(blockId)
        if (!floorsResponse.success) {
          throw new Error(floorsResponse.error || 'Failed to load floors')
        }

        const fetchedFloors = (floorsResponse.data || []).map((f) => {
          const level = Number(f.floor_number || 0)
          return {
            id: f.id,
            blockId: f.block_id,
            name: level === 0 ? 'Ground Floor' : `Floor ${level}`,
            level,
            rooms: [],
          }
        })

        dispatch(setFloors(fetchedFloors))

        if (fetchedFloors.length > 0) {
          dispatch(selectFloor(fetchedFloors[0]))
          await loadRoomsForFloor(fetchedFloors[0].id)
        } else {
          dispatch(setRooms([]))
        }
      } catch (err) {
        console.error('Error loading floors:', err)
        setError('Failed to load floor data')
      } finally {
        setLoading(false)
      }
    }

    loadFloorData()
  }, [blockId, dispatch])

  // Load rooms for selected floor
  const loadRoomsForFloor = async (floorId) => {
    try {
      const roomsResponse = await roomApi.getFloorRooms(floorId)
      if (roomsResponse.success) {
        dispatch(setRooms(roomsResponse.data || []))
      } else {
        dispatch(setRooms([]))
        setError(roomsResponse.error || 'Failed to load rooms')
      }
      dispatch(deselectRoom())
    } catch (err) {
      console.error('Error loading rooms:', err)
      setError('Failed to load rooms')
    }
  }

  // Handle floor selection
  const handleFloorSelect = async (floor) => {
    dispatch(selectFloor(floor))
    await loadRoomsForFloor(floor.id)
    dispatch(deselectRoom())
  }

  // Handle room selection
  const handleRoomSelect = (room) => {
    dispatch(selectRoom(room))
  }

  // Handle room update
  const handleRoomUpdate = async (updatedRoom) => {
    const response = await roomApi.updateRoom(updatedRoom.id, updatedRoom)
    if (!response.success) {
      setError(response.error || 'Failed to update room')
      return false
    }

    const normalized = response.data || updatedRoom
    dispatch(updateRoom(normalized))
    dispatch(selectRoom(normalized))
    return true
  }

  // Handle room delete
  const handleRoomDelete = async (roomId) => {
    const response = await roomApi.deleteRoom(roomId)
    if (!response.success) {
      setError(response.error || 'Failed to delete room')
      return false
    }

    dispatch(deleteRoom(roomId))
    dispatch(deselectRoom())
    return true
  }

  const handleAddRoom = async () => {
    if (!selectedFloor) return

    const nextNumber = (rooms?.length || 0) + 1
    const response = await roomApi.createRoom({
      floorId: selectedFloor.id,
      name: `Room ${nextNumber}`,
      type: 'Classroom',
      branch: '',
      timeTable: '',
      x: 80 + nextNumber * 10,
      y: 80 + nextNumber * 10,
      width: 140,
      height: 100,
      capacity: 40,
    })

    if (!response.success || !response.data) {
      setError(response.error || 'Failed to create room')
      return false
    }

    dispatch(addRoom(response.data))
    dispatch(selectRoom(response.data))
    return true
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="text-gray-300">Loading floor data...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="text-red-400">Error: {error}</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-gray-100">
      {/* Top Bar */}
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-3 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/admin/dashboard')}
            className="text-gray-400 hover:text-gray-200 text-sm"
          >
            ← Back to Dashboard
          </button>
          <h1 className="text-lg font-bold">Floor Layout Editor</h1>
          {selectedFloor && (
            <span className="text-sm text-gray-400 ml-4">
              {selectedFloor.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleAddRoom}
            disabled={!selectedFloor}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500 text-white text-sm rounded"
          >
            + Add Room
          </button>
          <div className="text-sm text-gray-400">
            {selectedRoom && `Selected: ${selectedRoom.name}`}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Floor Navigation */}
        {floors && floors.length > 0 ? (
          <FloorNavigation
            floors={floors}
            selectedFloor={selectedFloor}
            onFloorSelect={handleFloorSelect}
          />
        ) : (
          <div className="w-64 bg-gray-800 border-r border-gray-700 p-4 text-gray-400 text-sm">
            No floors available
          </div>
        )}

        {/* Center: Canvas */}
        {selectedFloor ? (
          <FloorCanvas
            floor={selectedFloor}
            rooms={rooms}
            selectedRoom={selectedRoom}
            onRoomSelect={handleRoomSelect}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-gray-950 text-gray-500">
            Select a floor to view layout
          </div>
        )}

        {/* Right: Room Details */}
        {selectedRoom ? (
          <RoomDetailsPanel
            room={selectedRoom}
            onUpdate={handleRoomUpdate}
            onDelete={handleRoomDelete}
          />
        ) : (
          <div className="w-64 bg-gray-800 border-l border-gray-700 p-4 flex items-center justify-center text-gray-400 text-sm">
            Select a room to view details
          </div>
        )}
      </div>
    </div>
  )
}

export default FloorEditor
