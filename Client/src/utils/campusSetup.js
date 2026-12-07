export function readBounds(input) {
  const names = ['top_left_lat', 'top_left_lng', 'bottom_right_lat', 'bottom_right_lng']
  const values = names.map((name) => String(input[name] ?? '').trim())
  if (values.some((value) => !value)) return null
  const [north, west, south, east] = values.map(Number)
  if (![north, west, south, east].every(Number.isFinite) || north > 90 || south < -90 ||
      west < -180 || east > 180 || north - south < 0.00000001 || east - west < 0.00000001) return null
  return Object.fromEntries(names.map((name, index) => [name, Number(values[index])]))
}

export function canvasFromBounds(bounds) {
  const height = bounds.top_left_lat - bounds.bottom_right_lat
  const width = (bounds.bottom_right_lng - bounds.top_left_lng) *
    Math.cos((bounds.top_left_lat + bounds.bottom_right_lat) * Math.PI / 360)
  const scale = 1200 / Math.max(width, height)
  return { canvas_width: Math.max(1, Math.round(width * scale)), canvas_height: Math.max(1, Math.round(height * scale)) }
}
