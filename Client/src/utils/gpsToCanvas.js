/**
 * GPS to Canvas Coordinate Conversion
 * 
 * Converts latitude/longitude coordinates to canvas x,y coordinates
 * using campus boundary mapping.
 */

/**
 * Default campus boundary coordinates (Delhi area example)
 * Adjust these to match your actual campus bounds
 */
const DEFAULT_CAMPUS_BOUNDS = {
  north: 28.5370,      // Max latitude (top)
  south: 28.5340,      // Min latitude (bottom)
  east: 77.3930,       // Max longitude (right)
  west: 77.3890,       // Min longitude (left)
}

/**
 * Convert GPS (latitude, longitude) to canvas (x, y) coordinates
 * 
 * @param {number} latitude - GPS latitude coordinate
 * @param {number} longitude - GPS longitude coordinate
 * @param {number} canvasWidth - Canvas width in pixels (default: 1024)
 * @param {number} canvasHeight - Canvas height in pixels (default: 768)
 * @param {Object} campusBounds - Campus boundary coordinates
 *   @param {number} campusBounds.north - Max latitude (top)
 *   @param {number} campusBounds.south - Min latitude (bottom)
 *   @param {number} campusBounds.east - Max longitude (right)
 *   @param {number} campusBounds.west - Min longitude (left)
 * 
 * @returns {Object} { x, y } - Canvas coordinates
 * 
 * @example
 * const canvasCoord = gpsToCanvas(
 *   28.5355,           // latitude
 *   77.3910,           // longitude
 *   1024,              // canvas width
 *   768,               // canvas height
 * )
 * console.log(canvasCoord) // { x: 512, y: 384 }
 */
export function gpsToCanvas(
  latitude,
  longitude,
  canvasWidth = 1024,
  canvasHeight = 768,
  campusBounds = DEFAULT_CAMPUS_BOUNDS
) {
  // Validate inputs
  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    console.error('Invalid GPS coordinates:', { latitude, longitude })
    return { x: 0, y: 0 }
  }

  // Calculate relative position within campus bounds (0 to 1)
  const latRange = campusBounds.north - campusBounds.south
  const lonRange = campusBounds.east - campusBounds.west

  // Normalized position (0 = south/west, 1 = north/east)
  const relativeX = (longitude - campusBounds.west) / lonRange
  const relativeY = (campusBounds.north - latitude) / latRange // Inverted for canvas (top=0)

  // Convert to canvas coordinates
  const canvasX = Math.max(0, Math.min(canvasWidth, relativeX * canvasWidth))
  const canvasY = Math.max(0, Math.min(canvasHeight, relativeY * canvasHeight))

  return {
    x: Math.round(canvasX),
    y: Math.round(canvasY),
  }
}

/**
 * Convert canvas (x, y) coordinates back to GPS (latitude, longitude)
 * Useful for reverse mapping when user clicks on canvas
 * 
 * @param {number} canvasX - X coordinate on canvas
 * @param {number} canvasY - Y coordinate on canvas
 * @param {number} canvasWidth - Canvas width in pixels (default: 1024)
 * @param {number} canvasHeight - Canvas height in pixels (default: 768)
 * @param {Object} campusBounds - Campus boundary coordinates
 * 
 * @returns {Object} { latitude, longitude } - GPS coordinates
 */
export function canvasToGps(
  canvasX,
  canvasY,
  canvasWidth = 1024,
  canvasHeight = 768,
  campusBounds = DEFAULT_CAMPUS_BOUNDS
) {
  // Validate inputs
  if (typeof canvasX !== 'number' || typeof canvasY !== 'number') {
    console.error('Invalid canvas coordinates:', { canvasX, canvasY })
    return { latitude: 0, longitude: 0 }
  }

  // Calculate relative position (0 to 1)
  const relativeX = canvasX / canvasWidth
  const relativeY = canvasY / canvasHeight

  // Calculate GPS coordinates
  const latRange = campusBounds.north - campusBounds.south
  const lonRange = campusBounds.east - campusBounds.west

  const latitude = campusBounds.north - relativeY * latRange
  const longitude = campusBounds.west + relativeX * lonRange

  return {
    latitude: Math.round(latitude * 100000) / 100000, // 5 decimal places
    longitude: Math.round(longitude * 100000) / 100000,
  }
}

/**
 * Set custom campus boundaries
 * Call this once during app initialization if using different coordinates
 * 
 * @param {Object} bounds - New campus boundary coordinates
 * 
 * @example
 * setCampusBounds({
 *   north: 40.8080,
 *   south: 40.7980,
 *   east: -73.9500,
 *   west: -73.9600,
 * })
 */
let customBounds = null

export function setCampusBounds(bounds) {
  if (bounds && bounds.north && bounds.south && bounds.east && bounds.west) {
    customBounds = bounds
  }
}

/**
 * Get current campus bounds (custom or default)
 */
export function getCampusBounds() {
  return customBounds || DEFAULT_CAMPUS_BOUNDS
}

/**
 * Get default campus bounds (always returns original defaults)
 */
export function getDefaultCampusBounds() {
  return { ...DEFAULT_CAMPUS_BOUNDS }
}

/**
 * Calculate distance in pixels on canvas between two GPS points
 * Useful for determining if blocks are within a certain distance
 * 
 * @param {number} lat1 - First latitude
 * @param {number} lon1 - First longitude
 * @param {number} lat2 - Second latitude
 * @param {number} lon2 - Second longitude
 * @param {number} canvasWidth - Canvas width in pixels
 * @param {number} canvasHeight - Canvas height in pixels
 * 
 * @returns {number} - Distance in pixels
 */
export function getCanvasDistance(
  lat1,
  lon1,
  lat2,
  lon2,
  canvasWidth = 1024,
  canvasHeight = 768
) {
  const coord1 = gpsToCanvas(lat1, lon1, canvasWidth, canvasHeight)
  const coord2 = gpsToCanvas(lat2, lon2, canvasWidth, canvasHeight)

  const dx = coord2.x - coord1.x
  const dy = coord2.y - coord1.y

  return Math.sqrt(dx * dx + dy * dy)
}

export default gpsToCanvas
