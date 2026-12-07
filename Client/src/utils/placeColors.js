// Single source of truth for place colors.
// Every shape gets its own major default (blue buildings, green trees,
// sandal grounds...). Users can override any of them; overrides are what
// get persisted, defaults always resolve the same way everywhere.

export const PLACE_COLORS = [
  '#4f74ff', // blue — buildings
  '#22c55e', // green — trees / parks
  '#d4a373', // sandal — grounds / plazas
  '#ef4444', // red — halls
  '#8b5cf6', // purple — arenas
  '#f59e0b', // amber — blocks
  '#14b8d4', // teal — water / utilities
  '#64748b', // slate — roads / paths
]

export const SHAPE_DEFAULT_COLORS = {
  rectangle: '#4f74ff',
  circle: '#d4a373',
  triangle: '#22c55e',
  diamond: '#f59e0b',
  hexagon: '#8b5cf6',
  line: '#64748b',
}

export function defaultPlaceColor(shape, type) {
  if (shape && SHAPE_DEFAULT_COLORS[shape]) return SHAPE_DEFAULT_COLORS[shape]
  if (type === 'building' || type === 'block') return '#4f74ff'
  if (type === 'line') return '#64748b'
  return '#2fbf9b'
}

// Single source of truth for room colors. Each room type gets its own
// major default; user overrides are persisted and always win.
export const ROOM_DEFAULT_COLORS = {
  Classroom: '#3b82f6',
  Lab: '#10b981',
  Office: '#fbbf24',
  Staff: '#ef4444',
  Corridor: '#6b7280',
  Washroom: '#38bdf8',
  Stairs: '#fb923c',
  Elevator: '#a78bfa',
  Entrance: '#34d399',
  Lobby: '#2dd4bf',
  Storage: '#9ca3af',
  Other: '#9ca3af',
}

export function defaultRoomColor(type) {
  return ROOM_DEFAULT_COLORS[type] || '#3b82f6'
}
