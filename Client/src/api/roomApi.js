import axiosClient from './axiosClient'

function normalize(room) {
  const rotation = Number(room.rotation ?? room.rotate ?? 0)
  return {
    id: room.id,
    floorId: room.floor_id,
    name: room.name,
    type: room.room_type || 'Classroom',
    branch: room.branch || '',
    timeTable: room.time_table || '',
    photoUrl: room.photo_url || room.photoUrl || null,
    x: room.position?.x ?? 0,
    y: room.position?.y ?? 0,
    width: room.dimensions?.width ?? 100,
    height: room.dimensions?.height ?? 100,
    rotation: Number.isFinite(rotation) ? ((Math.round(rotation) % 360) + 360) % 360 : 0,
    color: room.color || null,
    capacity: room.capacity ?? 0,
    latitude: room.coordinates?.latitude ?? null,
    longitude: room.coordinates?.longitude ?? null,
  }
}

function payload(room) {
  // Send only the fields the caller provided — never default rotation to 0,
  // otherwise every move/resize/details save would wipe a room's rotation.
  const out = {}
  const normAngle = (value) => {
    const n = Number(value)
    if (!Number.isFinite(n)) return value
    const r = Math.round(n) % 360
    return r < 0 ? r + 360 : r
  }
  if (room.floorId !== undefined) out.floor_id = room.floorId
  if (room.floor_id !== undefined) out.floor_id = room.floor_id
  if (room.name !== undefined) out.name = room.name
  const roomType = room.room_type !== undefined ? room.room_type : room.type
  if (roomType !== undefined) out.room_type = roomType
  if (room.branch !== undefined) out.branch = room.branch
  const timeTable = room.time_table !== undefined ? room.time_table : room.timeTable
  if (timeTable !== undefined) out.time_table = timeTable
  if (room.x !== undefined) out.x = room.x
  if (room.y !== undefined) out.y = room.y
  if (room.width !== undefined) out.width = room.width
  if (room.height !== undefined) out.height = room.height
  if (room.rotation !== undefined) out.rotation = normAngle(room.rotation)
  if (room.color !== undefined) out.color = room.color
  const photoUrl = room.photo_url !== undefined ? room.photo_url : room.photoUrl
  if (photoUrl !== undefined) out.photo_url = photoUrl
  if (room.capacity !== undefined) out.capacity = room.capacity
  if (room.latitude !== undefined) out.latitude = room.latitude
  if (room.longitude !== undefined) out.longitude = room.longitude
  return out
}

async function request(method, url, data, transform = (value) => value) {
  try {
    const { data: response } = await axiosClient.request({ method, url, data })
    return { success: response.success, data: transform(response.data), message: response.message }
  } catch (error) {
    return { success: false, error: error.response?.data?.message || error.message, status: error.response?.status }
  }
}

const isMissingColumn = (error) => {
  const message = error.response?.data?.message || error.message || ''
  return /column .* does not exist/i.test(message) || error.response?.status === 500
}

// Databases predating migration 008 lack rooms.color — retry without it so
// room saves never hard-fail, and echo the sent color back so the sheet
// keeps showing it until `npm run db:init` is run in Server.
async function writeRoom(method, url, room) {
  const body = payload(room)
  const sentColor = body.color
  const sentPhoto = body.photo_url
  const withDrops = (data, extra = {}) => {
    // rooms.photo_url (migration 009) missing server-side: the API strips the
    // column and answers success with photo_url null — surface it so the
    // editor can tell the user to run `npm run db:init` + restart instead of
    // silently "saving" a photo that never persisted.
    const photoDropped = typeof sentPhoto === 'string' && sentPhoto.trim() !== '' && !data?.photoUrl
    return { ...extra, ...(photoDropped ? { photoDropped: true } : {}) }
  }
  try {
    const { data: response } = await axiosClient.request({ method, url, data: body })
    const data = normalize(response.data)
    if (data.color == null && sentColor) data.color = sentColor
    return { success: response.success, data, message: response.message, ...withDrops(data) }
  } catch (firstError) {
    const message = firstError.response?.data?.message || firstError.message || ''
    if (sentColor === undefined || !isMissingColumn(firstError) || !(/color/i.test(message) || firstError.response?.status === 500)) {
      return { success: false, error: firstError.response?.data?.message || firstError.message, status: firstError.response?.status }
    }
    const legacy = { ...body }
    delete legacy.color
    try {
      const { data: response } = await axiosClient.request({ method, url, data: legacy })
      const data = normalize(response.data)
      if (data.color == null && sentColor) data.color = sentColor
      return { success: response.success, data, message: response.message, colorDropped: true, ...withDrops(data) }
    } catch (secondError) {
      return { success: false, error: secondError.response?.data?.message || secondError.message, status: secondError.response?.status }
    }
  }
}

export default {
  getFloorRooms: (id) => request('get', `/floors/${id}/rooms`, undefined, (rooms) => rooms.map(normalize)),
  createRoom: (room) => writeRoom('post', '/rooms', room),
  updateRoom: (id, room) => writeRoom('put', `/rooms/${id}`, room),
  deleteRoom: (id) => request('delete', `/rooms/${id}`),
}

export const normalizeRoom = normalize
