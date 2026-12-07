import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { gpsToCanvas } from '@/utils/gpsToCanvas'
import { defaultPlaceColor, defaultRoomColor } from '@/utils/placeColors'
import { Icon } from '@/components/layout/Brand'
import './viewer.css'

export const FLOOR_WIDTH = 1200
export const FLOOR_HEIGHT = 800

// Live satellite tiles for the tracing sheet — same fresh Google imagery the
// campus square is framed with (the old static Esri export often looked older
// than what was picked on the map).
const TILE_SOURCES = {
  google: { url: 'https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], maxZoom: 20 },
}

function lonToTileX(lng, n) { return ((lng + 180) / 360) * n }
function latToTileY(lat, n) {
  const rad = (lat * Math.PI) / 180
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n
}
function tileXToLon(x, n) { return (x / n) * 360 - 180 }
function tileYToLat(y, n) {
  const t = Math.PI * (1 - (2 * y) / n)
  return (Math.atan((Math.exp(t) - Math.exp(-t)) / 2) * 180) / Math.PI
}

function computeTileImages(rawBounds, width, height, source = 'google') {
  const north = Number(rawBounds?.top_left?.lat)
  const west = Number(rawBounds?.top_left?.lng)
  const south = Number(rawBounds?.bottom_right?.lat)
  const east = Number(rawBounds?.bottom_right?.lng)
  if (![north, west, south, east].every(Number.isFinite)) return []
  if (north - south < 0.00000001 || east - west < 0.00000001) return []
  const template = TILE_SOURCES[source] || TILE_SOURCES.google
  const midLat = (north + south) / 2
  const metersWide = (east - west) * 111320 * Math.cos((midLat * Math.PI) / 180)
  const metersPerPixel = metersWide / Math.max(1, width)
  let zoom = Math.round(Math.log2((156543.03392 * Math.cos((midLat * Math.PI) / 180)) / Math.max(0.01, metersPerPixel)))
  zoom = Math.max(10, Math.min(template.maxZoom, zoom))
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const n = 2 ** zoom
    const x0 = Math.floor(lonToTileX(west, n))
    const x1 = Math.floor(lonToTileX(east, n))
    const y0 = Math.floor(latToTileY(north, n))
    const y1 = Math.floor(latToTileY(south, n))
    if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 48 || zoom <= 10) {
      const images = []
      for (let x = x0; x <= x1; x += 1) {
        for (let y = y0; y <= y1; y += 1) {
          const tileWest = tileXToLon(x, n)
          const tileEast = tileXToLon(x + 1, n)
          const tileNorth = tileYToLat(y, n)
          const tileSouth = tileYToLat(y + 1, n)
          const cx = ((tileWest - west) / (east - west)) * width
          const cw = ((tileEast - tileWest) / (east - west)) * width
          const cy = ((north - tileNorth) / (north - south)) * height
          const ch = ((tileNorth - tileSouth) / (north - south)) * height
          const sub = template.subdomains[(x + y) % template.subdomains.length]
          images.push({
            key: `${zoom}/${x}/${y}`,
            href: template.url.replace('{s}', sub).replace('{x}', x).replace('{y}', y).replace('{z}', zoom),
            x: cx, y: cy, w: cw, h: ch,
          })
        }
      }
      return images
    }
    zoom -= 1
  }
  return []
}

const polygonPoints = {
  diamond: [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]],
  triangle: [[0.5, 0], [1, 1], [0, 1]],
  hexagon: [[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]],
}

function Footprint({ shape, width, height, bend = 0 }) {
  if (shape === 'circle') return <ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} />
  if (shape === 'line') {
    const t = Math.max(4, height)
    const midY = height / 2 + bend
    const bent = Math.abs(bend) > 0.5
    return (<g>
      {bent
        ? <path d={`M0,${height / 2} Q${width / 2},${midY} ${width},${height / 2}`} fill="none" stroke="#4b5563" strokeWidth={t} strokeLinecap="round" />
        : <line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke="#4b5563" strokeWidth={t} strokeLinecap="round" />}
      {t >= 14 && (bent
        ? <path d={`M0,${height / 2} Q${width / 2},${midY} ${width},${height / 2}`} fill="none" stroke="#f8fafc" strokeWidth={2} strokeDasharray="10 8" opacity=".75" />
        : <line x1={8} y1={height / 2} x2={width - 8} y2={height / 2} stroke="#f8fafc" strokeWidth={2} strokeDasharray="10 8" opacity=".75" />)}
    </g>)
  }
  if (polygonPoints[shape]) return <polygon points={polygonPoints[shape].map(([x, y]) => `${x * width},${y * height}`).join(' ')} />
  return <rect width={width} height={height} rx={Math.min(8, width / 5, height / 5)} />
}

export default function CampusMap({ campus, floor, selectedId, location, heading, target, follow, backdropUrl, backdropTiles, backdropOpacity = 0.45, orientation = null, authoring, onSelect, onMove, onResize, onCurve, onRotate, drawKind, onDropComponent, onDraw, onUserPan, onFollowResume, viewKey }) {
  const width = floor ? FLOOR_WIDTH : campus.canvas_width || 800
  const height = floor ? FLOOR_HEIGHT : campus.canvas_height || 600
  const entries = floor ? floor.rooms : campus.blocks
  // Campus sheet orientation: degrees clockwise from north, captured when the
  // square was framed. Data stays north-up; the
  // viewer presentation rotates so live GPS lines up with the framed view.
  const orientationDeg = floor ? 0 : (Number.isFinite(Number(orientation ?? campus?.orientation_deg)) ? Number(orientation ?? campus?.orientation_deg) : 0)
  const oriented = !authoring && ((Math.round(orientationDeg) % 360) + 360) % 360
  const displayRotation = oriented ? -oriented : 0
  const sceneTransform = displayRotation ? `rotate(${displayRotation} ${width / 2} ${height / 2})` : undefined
  function orientPoint(x, y) {
    if (!displayRotation) return { x, y }
    const rad = displayRotation * Math.PI / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const dx = x - width / 2
    const dy = y - height / 2
    return { x: width / 2 + dx * cos - dy * sin, y: height / 2 + dx * sin + dy * cos }
  }
  const [view, setView] = useState(() => {
    const fallback = { x: 0, y: 0, zoom: 1 }
    if (!viewKey) return fallback
    // Reopen the sheet where the user left it instead of zooming back out
    // to the full view on every refresh.
    try {
      const saved = JSON.parse(localStorage.getItem(`cm:mapview:${viewKey}`) || 'null')
      if (!saved) return fallback
      return clampView(Number(saved.zoom) || 1, Number(saved.x) || 0, Number(saved.y) || 0)
    } catch {
      return fallback
    }
  })
  // Persist the zoom/pan (debounced so drags don't hammer storage).
  useEffect(() => {
    if (!viewKey) return
    const timer = setTimeout(() => {
      try { localStorage.setItem(`cm:mapview:${viewKey}`, JSON.stringify(view)) } catch { /* private mode */ }
    }, 250)
    return () => clearTimeout(timer)
  }, [view, viewKey])
  const [dragged, setDragged] = useState(null)
  const [drawing, setDrawing] = useState(null)
  const [backdropFailed, setBackdropFailed] = useState(false)
  useEffect(() => { setBackdropFailed(false) }, [backdropUrl])
  const showBackdrop = Boolean(backdropUrl) && !floor && !backdropFailed
  const svg = useRef(null)
  const wrap = useRef(null)
  const gridId = useId()
  const tilesClipId = useId()
  const tileImages = useMemo(() => {
    if (floor) return []
    // Viewer sheets get the same fresh satellite imagery the square was
    // framed with — either an explicit override or the campus bounds.
    if (backdropTiles) {
      const source = typeof backdropTiles === 'object' && backdropTiles.source ? backdropTiles.source : 'google'
      const bounds = backdropTiles.bounds || backdropTiles
      return computeTileImages(bounds, width, height, source)
    }
    if (!backdropUrl && campus?.bounds) return computeTileImages(campus.bounds, width, height, 'google')
    return []
  }, [backdropTiles, backdropUrl, campus, floor, width, height])
  const pointer = useRef(null)
  const suppressClick = useRef(false)
  // Multi-touch: track active pointers so pinch-zoom works on phones.
  // Single-finger drag pans; two fingers pinch-zoom + pan together.
  const pointersRef = useRef(new Map())
  const pinchRef = useRef(null)
  const lastTapRef = useRef(null)
  // Viewer callbacks via refs so mid-gesture calls never hit a stale closure.
  const userPanRef = useRef(null)
  const followResumeRef = useRef(null)
  userPanRef.current = onUserPan
  followResumeRef.current = onFollowResume
  // Fresh view for gesture continuations (pinch → one-finger pan) without
  // waiting for a re-render to refresh the closure.
  const viewRef = useRef(view)
  useEffect(() => { viewRef.current = view }, [view])
  const bounds = campus?.bounds
  const rawMarker = !floor && location && bounds ? gpsToCanvas(location.latitude, location.longitude, width, height, {
    north: bounds.max_lat, south: bounds.min_lat, west: bounds.min_lng, east: bounds.max_lng,
  }) : null
  const marker = rawMarker ? orientPoint(rawMarker.x, rawMarker.y) : null
  const orientedHeading = Number.isFinite(heading) ? (((Math.round(heading) - oriented) % 360) + 360) % 360 : heading
  // Destination target: canvas point already in sheet space — orient it like
  // the GPS dot so the guide line stays glued while the sheet is rotated.
  const orientedTarget = target && Number.isFinite(target.x) && Number.isFinite(target.y)
    ? { ...target, ...orientPoint(target.x, target.y) }
    : null
  // Accuracy circle: GPS ±meters converted to sheet pixels on the east-west axis.
  const accuracyPx = (() => {
    if (!marker || !Number.isFinite(location?.accuracy) || location.accuracy <= 0 || !bounds) return 0
    const west = Number(bounds.min_lng ?? bounds.top_left?.lng)
    const east = Number(bounds.max_lng ?? bounds.bottom_right?.lng)
    const midLat = ((Number(bounds.max_lat) + Number(bounds.min_lat)) / 2) || 0
    if (![west, east].every(Number.isFinite) || east === west) return 0
    const metersWide = Math.abs(east - west) * 111320 * Math.cos((midLat * Math.PI) / 180)
    if (!(metersWide > 0)) return 0
    return Math.max(6, Math.min(Math.max(width, height) / 2, (location.accuracy / metersWide) * width))
  })()

  // Follow mode: keep the live dot centred (Google-Maps style). Runs on the
  // fix timestamp so every new position recentres without fighting pans —
  // any manual pan is a signal, so the parent turns follow off on demand.
  const followStamp = follow?.timestamp || 0
  useEffect(() => {
    if (!followStamp || !marker) return
    setView((previous) => {
      const zoom = Math.max(previous.zoom, 2)
      return clampView(zoom, marker.x - width / zoom / 2, marker.y - height / zoom / 2)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followStamp])

  function recenterOnUser() {
    if (!marker) return
    setView((previous) => {
      const zoom = Math.max(previous.zoom, 2)
      return clampView(zoom, marker.x - width / zoom / 2, marker.y - height / zoom / 2)
    })
    // Explicit tap on the locate button resumes follow-me; manual pans
    // (onUserPan) turn it back off. This is the Google-Maps contract.
    followResumeRef.current?.()
  }

  const visibleWidth = width / view.zoom
  const visibleHeight = height / view.zoom

  function clampView(zoom, x, y) {
    const clampedZoom = Math.max(1, Math.min(5, zoom))
    return {
      zoom: clampedZoom,
      x: Math.max(0, Math.min(width - width / clampedZoom, x)),
      y: Math.max(0, Math.min(height - height / clampedZoom, y)),
    }
  }

  function zoomAt(clientX, clientY, factor) {
    const svgEl = svg.current
    if (!svgEl) return
    let inverse
    try { inverse = svgEl.getScreenCTM()?.inverse() } catch { return }
    if (!inverse) return
    const cursor = new DOMPoint(clientX, clientY).matrixTransform(inverse)
    setView((previous) => {
      const zoom = Math.max(1, Math.min(5, previous.zoom * factor))
      if (zoom === previous.zoom) return previous
      const fracX = (cursor.x - previous.x) / (width / previous.zoom)
      const fracY = (cursor.y - previous.y) / (height / previous.zoom)
      return clampView(zoom, cursor.x - fracX * (width / zoom), cursor.y - fracY * (height / zoom))
    })
  }

  // Mouse-wheel scroll to zoom (anchored at cursor). Listener is
  // non-passive so the page doesn't scroll while zooming the plan.
  useEffect(() => {
    const node = wrap.current
    if (!node) return
    const onWheel = (event) => {
      event.preventDefault()
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      zoomAt(event.clientX, event.clientY, delta < 0 ? 1.15 : 1 / 1.15)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [width, height])

  function zoomBy(factor) {
    setView((previous) => {
      const zoom = Math.max(1, Math.min(5, previous.zoom * factor))
      const selected = previous.zoom === 1 ? entries.find((entry) => entry.id === selectedId) : undefined
      const centerX = selected?.position?.x != null
        ? selected.position.x + selected.dimensions.width / 2
        : previous.x + width / previous.zoom / 2
      const centerY = selected?.position?.y != null
        ? selected.position.y + selected.dimensions.height / 2
        : previous.y + height / previous.zoom / 2
      const x = centerX - width / zoom / 2
      const y = centerY - height / zoom / 2
      return {
        zoom,
        x: Math.max(0, Math.min(width - width / zoom, x)),
        y: Math.max(0, Math.min(height - height / zoom, y)),
      }
    })
  }

  function start(event) {
    // Mouse: only left-button drags. Touch/pen: any contact counts —
    // the old `button !== 0` check killed finger drags on mobile.
    if (event.pointerType === 'mouse' && event.button !== 0) return
    try { pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY }) } catch { /* noop */ }
    // Second finger down → begin pinch (zoom anchored at the fingers from here).
    if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()]
      pinchRef.current = {
        lastDist: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        lastMidX: (pts[0].x + pts[1].x) / 2, lastMidY: (pts[0].y + pts[1].y) / 2,
      }
      pointer.current = null
      suppressClick.current = true
      try { svg.current?.setPointerCapture(event.pointerId) } catch { /* noop */ }
      return
    }
    if (!event.isPrimary) return
    const matrix = svg.current?.getScreenCTM()
    const scale = matrix?.a
    if (!scale) return
    const id = Number(event.target.closest('[data-place]')?.dataset.place)
    const entry = (onMove || onResize || onRotate || onCurve) && entries.find((item) => item.id === id)
    suppressClick.current = false
    if (onDraw) {
      const inverse = matrix.inverse()
      const origin = mapPoint(event, inverse)
      if (drawKind === 'line') {
        if (origin.x < 0 || origin.x > width || origin.y < 0 || origin.y > height) return
        svg.current.setPointerCapture(event.pointerId)
        pointer.current = { id: event.pointerId, lineDraw: true, origin, inverse, last: origin }
        setDrawing({ line: true, x0: origin.x, y0: origin.y, x1: origin.x, y1: origin.y })
        suppressClick.current = true
        return
      }
      const raw = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse)
      if (raw.x < 0 || raw.x > width || raw.y < 0 || raw.y > height) return
      svg.current.setPointerCapture(event.pointerId)
      pointer.current = { id: event.pointerId, origin, inverse }
      suppressClick.current = true
      return
    }
    const curveTarget = event.target.closest('[data-curve]')
    if (curveTarget && onCurve) {
      const curveId = Number(event.target.closest('[data-place]')?.dataset.place)
      const curveEntry = entries.find((item) => item.id === curveId)
      if (curveEntry) {
        svg.current.setPointerCapture(event.pointerId)
        pointer.current = { id: event.pointerId, curveDrag: true, entry: curveEntry, inverse: matrix.inverse() }
        suppressClick.current = true
        return
      }
    }
    // At zoom 1 the whole sheet is visible — mouse has nothing to pan,
    // but touch must still track the finger so pinch can start from zoom 1.
    if (!entry && view.zoom === 1 && event.pointerType === 'mouse') return
    const rotateTarget = event.target.closest('[data-rotate]')
    if (rotateTarget && (onRotate || onResize) && entry) {
      svg.current.setPointerCapture(event.pointerId)
      const pos = entry.position
      const dims = entry.dimensions
      pointer.current = {
        id: event.pointerId, rotateDrag: true, entry,
        inverse: matrix.inverse(),
        cx: pos.x + dims.width / 2, cy: pos.y + dims.height / 2,
        rotation: normAngle(entry.rotation),
      }
      suppressClick.current = true
      return
    }
    const resizing = event.target.closest('[data-resize]')?.dataset.resize || null
    const resizingOn = Boolean(onResize && entry && resizing)
    // Capture touch immediately so the finger owns the gesture from the first
    // pixel — waiting for 5px of travel is what made drags feel stuck.
    if (event.pointerType !== 'mouse') {
      try { svg.current?.setPointerCapture(event.pointerId) } catch { /* noop */ }
    }
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, scale, view, entry, resizing: resizingOn ? resizing : false, moved: false }
  }

  function mapPoint(event, inverse) {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse)
    return { x: Math.round(Math.max(0, Math.min(width, point.x))), y: Math.round(Math.max(0, Math.min(height, point.y))) }
  }

  function move(event) {
    // Keep the pinch tracker fresh for every contact point.
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }
    // Two fingers → incremental pinch-zoom anchored under the fingers.
    // Each move applies only the delta since the previous event, so the
    // sheet stays glued to the fingers instead of jumping.
    if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()]
      const dist = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y))
      const midX = (pts[0].x + pts[1].x) / 2
      const midY = (pts[0].y + pts[1].y) / 2
      const pinch = pinchRef.current
      if (!pinch) {
        pinchRef.current = { lastDist: dist, lastMidX: midX, lastMidY: midY }
        return
      }
      const factor = dist / Math.max(1, pinch.lastDist)
      pinchRef.current = { lastDist: dist, lastMidX: midX, lastMidY: midY }
      // Clamp the per-event step so a noisy touch frame can't fling the zoom.
      const step = Math.max(0.9, Math.min(1.1, factor))
      if (step !== 1) zoomAt(midX, midY, step)
      if (typeof event.preventDefault === 'function') {
        try { event.preventDefault() } catch { /* noop */ }
      }
      return
    }
    const start = pointer.current
    if (start?.id !== event.pointerId) return
    if (start.origin) {
      const point = mapPoint(event, start.inverse)
      start.rectangle = { x: Math.min(point.x, start.origin.x), y: Math.min(point.y, start.origin.y),
        width: Math.abs(point.x - start.origin.x), height: Math.abs(point.y - start.origin.y) }
      setDrawing(start.rectangle)
      return
    }
    if (start.lineDraw) {
      const point = mapPoint(event, start.inverse)
      start.last = point
      setDrawing({ line: true, x0: start.origin.x, y0: start.origin.y, x1: point.x, y1: point.y })
      return
    }
    if (start.rotateDrag) {
      const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(start.inverse)
      let angle = Math.atan2(pt.y - start.cy, pt.x - start.cx) * 180 / Math.PI + 90
      angle = normAngle(angle)
      // Hold Shift for 15° steps; otherwise gently snap to cardinals.
      if (event.shiftKey) angle = Math.round(angle / 15) * 15 % 360
      else {
        for (const snap of [0, 90, 180, 270, 360]) {
          if (Math.abs(angle - snap) <= 4) { angle = snap % 360; break }
        }
      }
      start.rotation = angle
      setDragged({ id: start.entry.id, ...start.entry.position, width: start.entry.dimensions.width, height: start.entry.dimensions.height, rotation: angle })
      return
    }
    if (start.curveDrag) {
      const rawPt = new DOMPoint(event.clientX, event.clientY).matrixTransform(start.inverse)
      const dims = start.entry.dimensions
      const pos = start.entry.position
      const angle = (Number(start.entry.rotation ?? 0) * Math.PI) / 180
      const dx = rawPt.x - (pos.x + dims.width / 2)
      const dy = rawPt.y - (pos.y + dims.height / 2)
      const perpendicular = -dx * Math.sin(angle) + dy * Math.cos(angle)
      const bend = Math.max(-500, Math.min(500, Math.round(perpendicular)))
      start.bend = bend
      setDragged({ id: start.entry.id, ...pos, width: dims.width, height: dims.height, curve: bend })
      return
    }
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!start.moved && Math.hypot(dx, dy) < 5) return
    if (!start.moved) {
      svg.current.setPointerCapture(event.pointerId)
      start.moved = true
      suppressClick.current = true
      // First intentional map drag: the visitor took control — stop yanking
      // the view back to the GPS dot on every fix (follow-me disengages).
      // Authoring drags (entries) never pass a handler, so they're unaffected.
      if (!start.entry) userPanRef.current?.()
    }
    if (start.entry) {
      const { position, dimensions } = start.entry
      if (start.resizing) {
        const mode = typeof start.resizing === 'string' ? start.resizing : 'se'
        const angle = (Number(start.entry.rotation ?? 0) * Math.PI) / 180
        // Screen delta (canvas units) -> shape-local delta so west/north
        // edges feel right even when the place is rotated.
        const dxSvg = dx / start.scale
        const dySvg = dy / start.scale
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const ldx = dxSvg * cos + dySvg * sin
        const ldy = -dxSvg * sin + dySvg * cos
        const ox = position.x
        const oy = position.y
        const ow = dimensions.width
        const oh = dimensions.height
        const MIN = 4
        let nx = ox
        let ny = oy
        let nw = ow
        let nh = oh
        if (mode.includes('e')) nw = ow + ldx
        if (mode.includes('s')) nh = oh + ldy
        if (mode.includes('w')) { nx = ox + ldx; nw = ow - ldx }
        if (mode.includes('n')) { ny = oy + ldy; nh = oh - ldy }
        // Enforce minimum size, keeping the opposite edge fixed.
        if (nw < MIN) {
          if (mode.includes('w')) nx -= MIN - nw
          nw = MIN
        }
        if (nh < MIN) {
          if (mode.includes('n')) ny -= MIN - nh
          nh = MIN
        }
        // Keep the footprint inside the sheet (unrotated fast path; for
        // rotated shapes this still guards the local box sensibly).
        if (mode.includes('w')) {
          if (nx < 0) { nw += nx; nx = 0 }
          if (nw < MIN) nw = MIN
        } else {
          nw = Math.min(nw, width - ox)
        }
        if (mode.includes('n')) {
          if (ny < 0) { nh += ny; ny = 0 }
          if (nh < MIN) nh = MIN
        } else {
          nh = Math.min(nh, height - oy)
        }
        if (!mode.includes('w')) nx = ox
        if (!mode.includes('n')) ny = oy
        const nextWidth = Math.round(Math.max(MIN, nw))
        const nextHeight = Math.round(Math.max(MIN, nh))
        start.nextPosition = { id: start.entry.id, x: Math.round(nx), y: Math.round(ny), width: nextWidth, height: nextHeight }
        setDragged(start.nextPosition)
        return
      }
      const x = Math.round(Math.max(0, Math.min(width - dimensions.width, position.x + dx / start.scale)))
      const y = Math.round(Math.max(0, Math.min(height - dimensions.height, position.y + dy / start.scale)))
      start.nextPosition = { id: start.entry.id, x, y }
      setDragged(start.nextPosition)
    } else {
      // Fresh screen scale every move — after a pinch the viewBox changed, so
      // the scale captured at press-down pans at the wrong speed (too fast or
      // frozen). Live scale keeps one finger glued 1:1 to the sheet.
      let liveScale = start.scale
      try { liveScale = svg.current?.getScreenCTM()?.a || start.scale } catch { /* keep press scale */ }
      setView({
        ...start.view,
        x: Math.max(0, Math.min(width - visibleWidth, start.view.x - dx / liveScale)),
        y: Math.max(0, Math.min(height - visibleHeight, start.view.y - dy / liveScale)),
      })
    }
  }

  function finish(event) {
    try { pointersRef.current.delete(event.pointerId) } catch { /* noop */ }
    if (pointersRef.current.size < 2) pinchRef.current = null
    // Pinch over with one finger still down → that finger keeps panning with
    // the CURRENT view (no lift-and-press-again needed).
    if (pointersRef.current.size === 1) {
      const remaining = [...pointersRef.current.entries()][0]
      let liveScale = null
      try { liveScale = svg.current?.getScreenCTM()?.a || null } catch { liveScale = null }
      pointer.current = {
        id: remaining[0], x: remaining[1].x, y: remaining[1].y,
        scale: liveScale || 1, view: { ...viewRef.current },
        entry: null, resizing: false, moved: true,
      }
      suppressClick.current = true
      return
    }
    if (pointersRef.current.size > 0) return
    const start = pointer.current
    if (!start) { pointer.current = null; return }
    if (start?.id !== event.pointerId) return
    // Double-tap empty map → step-zoom in at the tap (phones have no wheel).
    if (!start.moved && !start.entry && !start.origin && !start.lineDraw && !start.rotateDrag && !start.curveDrag) {
      const now = Date.now()
      const last = lastTapRef.current
      if (last && now - last.at < 320 && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 32) {
        lastTapRef.current = null
        pointer.current = null
        suppressClick.current = true
        zoomAt(event.clientX, event.clientY, 1.6)
        return
      }
      lastTapRef.current = { at: now, x: event.clientX, y: event.clientY }
    }
    pointer.current = null
    if (start.origin) {
      if (onDraw && event.type === 'pointerup' && start.rectangle?.width >= 10 && start.rectangle.height >= 10) {
        onDraw(start.rectangle)
      }
      setDrawing(null)
      return
    }
    if (start.lineDraw) {
      if (onDraw && event.type === 'pointerup' && start.last) {
        const dx = start.last.x - start.origin.x
        const dy = start.last.y - start.origin.y
        const length = Math.hypot(dx, dy)
        if (length >= 10) {
          const angle = normAngle(Math.atan2(dy, dx) * 180 / Math.PI)
          onDraw({ line: true, cx: (start.origin.x + start.last.x) / 2, cy: (start.origin.y + start.last.y) / 2, angle, length: Math.round(length) })
        }
      }
      setDrawing(null)
      return
    }
    if (start.curveDrag) {
      if (onCurve && event.type === 'pointerup' && start.bend !== undefined) onCurve(start.entry, start.bend)
      setDragged(null)
      return
    }
    if (start.rotateDrag) {
      if (event.type === 'pointerup' && start.rotation !== undefined) {
        if (onRotate) onRotate(start.entry, start.rotation)
        else onResize?.(start.entry, start.entry.dimensions.width, start.entry.dimensions.height, start.entry.position.x, start.entry.position.y)
      }
      setDragged(null)
      return
    }
    const next = start.nextPosition
    if (next && event.type === 'pointerup') {
      if (start.resizing) onResize?.(start.entry, next.width, next.height, next.x, next.y)
      else onMove?.(start.entry, next.x, next.y)
    }
    setDragged(null)
  }

  const normAngle = (value) => {
    const n = Number(value)
    if (!Number.isFinite(n)) return 0
    const r = Math.round(n) % 360
    return r < 0 ? r + 360 : r
  }

  const normBend = (value) => {
    const n = Number(value)
    if (!Number.isFinite(n)) return 0
    return Math.max(-500, Math.min(500, Math.round(n)))
  }

  return (
    <div ref={wrap} className="viewer-map" data-drawing={Boolean(onDraw)} data-authoring={authoring || undefined}
      onDragOver={onDropComponent ? (event) => {
        if (event.dataTransfer.types.includes('application/json')) event.preventDefault()
      } : undefined}
      onDrop={onDropComponent ? (event) => {
        event.preventDefault()
        const transform = svg.current.getScreenCTM()
        if (!transform) return
        const raw = event.dataTransfer.getData('application/json')
        let entry
        try { entry = JSON.parse(raw) } catch { return }
        if (entry?.type !== 'component' || !entry.data?.name) return
        const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse())
        onDropComponent({ ...entry.data, x: x - entry.data.width / 2, y: y - entry.data.height / 2 })
      } : undefined}>
      <svg ref={svg} viewBox={`${view.x} ${view.y} ${visibleWidth} ${visibleHeight}`} data-scrollable={!onMove && view.zoom === 1}
        className="viewer-map-canvas" aria-label={floor ? 'Interactive floor plan' : 'Interactive campus plan'}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
        <defs>
          <pattern id={gridId} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" fill="none" stroke="#dce8e5" strokeWidth="1" />
          </pattern>
          <clipPath id={tilesClipId}><rect width={width} height={height} /></clipPath>
        </defs>
        <rect width={width} height={height} fill="#f2f8f5" />
        <g transform={sceneTransform}>
        {showBackdrop && <image href={backdropUrl} x={0} y={0} width={width} height={height} preserveAspectRatio="none" opacity={backdropOpacity} pointerEvents="none" onError={() => setBackdropFailed(true)} />}
        {tileImages.length > 0 && <g clipPath={`url(#${tilesClipId})`} opacity={backdropOpacity} className="viewer-map-tiles">
          {tileImages.map((tile) => <image key={tile.key} href={tile.href} x={tile.x} y={tile.y} width={tile.w} height={tile.h} preserveAspectRatio="none" pointerEvents="none" onError={(event) => { event.currentTarget.style.display = 'none' }} />)}
        </g>}
        <g opacity={tileImages.length > 0 ? 0.22 : 1}><rect width={width} height={height} fill={`url(#${gridId})`} /></g>
        {authoring && <rect className="author-map-boundary" width={width} height={height} fill="none" pointerEvents="none" />}
        {entries.map((entry) => {
          const activeDrag = dragged?.id === entry.id ? dragged : null
          const itemWidth = activeDrag?.width ?? entry.dimensions.width
          const itemHeight = activeDrag?.height ?? entry.dimensions.height
          if (!(itemWidth > 0 && itemHeight > 0) || entry.position.x == null || entry.position.y == null) return null
          const { x, y } = dragged?.id === entry.id ? dragged : entry.position
          const angle = normAngle(activeDrag?.rotation ?? entry.rotation)
          const bend = entry.shape === 'line' ? normBend(activeDrag?.curve ?? entry.curve) : 0
          // Blocks: explicit color wins, otherwise the shape's major default
          // (blue buildings, green trees, sandal grounds...). Rooms: explicit
          // color wins, otherwise the room type's default.
          const fill = !floor
            ? (entry.color || defaultPlaceColor(entry.shape, entry.type))
            : (entry.color || defaultRoomColor(entry.type || entry.room_type))
          const transform = angle ? `translate(${x} ${y}) rotate(${angle} ${itemWidth / 2} ${itemHeight / 2})` : `translate(${x} ${y})`
          const fontSize = Math.min(18, Math.max(7, Math.floor(itemHeight / 4)), Math.max(7, itemWidth / 6))
          const fittedName = entry.shape !== 'line' && entry.name.length * fontSize * 0.55 <= itemWidth - 10
          const isSelected = selectedId === entry.id
          return (
            <g key={entry.id} data-place={entry.id} data-unsaved={entry.id < 0 || undefined} transform={transform} role="button" tabIndex={entry.id < 0 ? -1 : 0}
              className="viewer-map-place" data-kind={(entry.type || entry.room_type)?.toLowerCase()} aria-label={entry.name}
              style={fill ? { '--place-fill': fill, '--place-stroke': fill } : undefined}
              aria-pressed={isSelected} onClick={() => { if (!suppressClick.current) onSelect(entry) }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelect(entry)
                }
              }}>
              <Footprint shape={entry.shape} width={itemWidth} height={itemHeight} bend={bend} />
              <title>{entry.name}{angle ? ` (${angle}°)` : ''}</title>
              {fittedName && <text x={itemWidth / 2} y={itemHeight / 2} dominantBaseline="middle" textAnchor="middle" fontSize={fontSize}>{entry.name}</text>}
              {(onRotate || onResize) && isSelected && <g data-rotate="true" className="studio-rotate-handle" aria-hidden="true">
                <line x1={itemWidth / 2} y1={0} x2={itemWidth / 2} y2={-26 / view.zoom} className="studio-rotate-stem" />
                <circle cx={itemWidth / 2} cy={-34 / view.zoom} r={10 / view.zoom} className="studio-rotate-knob" />
                <text x={itemWidth / 2} y={-34 / view.zoom} textAnchor="middle" dominantBaseline="central" fontSize={13 / view.zoom} className="studio-rotate-glyph" pointerEvents="none">⟳</text>
                <title>Drag to rotate{angle ? ` (${angle}°)` : ''}</title>
              </g>}
              {onResize && isSelected && <>
                <circle data-resize="nw" className="studio-resize-handle"
                  cx={0} cy={0} r={6 / view.zoom} aria-hidden="true" style={{ cursor: 'nwse-resize' }} />
                <circle data-resize="n" className="studio-resize-handle studio-resize-edge"
                  cx={itemWidth / 2} cy={0} r={5 / view.zoom} aria-hidden="true" style={{ cursor: 'ns-resize' }} />
                <circle data-resize="ne" className="studio-resize-handle"
                  cx={itemWidth} cy={0} r={6 / view.zoom} aria-hidden="true" style={{ cursor: 'nesw-resize' }} />
                <circle data-resize="e" className="studio-resize-handle studio-resize-edge"
                  cx={itemWidth} cy={itemHeight / 2} r={5 / view.zoom} aria-hidden="true" style={{ cursor: 'ew-resize' }} />
                <circle data-resize="se" className="studio-resize-handle"
                  cx={itemWidth} cy={itemHeight} r={6 / view.zoom} aria-hidden="true" style={{ cursor: 'nwse-resize' }} />
                <circle data-resize="s" className="studio-resize-handle studio-resize-edge"
                  cx={itemWidth / 2} cy={itemHeight} r={5 / view.zoom} aria-hidden="true" style={{ cursor: 'ns-resize' }} />
                <circle data-resize="sw" className="studio-resize-handle"
                  cx={0} cy={itemHeight} r={6 / view.zoom} aria-hidden="true" style={{ cursor: 'nesw-resize' }} />
                <circle data-resize="w" className="studio-resize-handle studio-resize-edge"
                  cx={0} cy={itemHeight / 2} r={5 / view.zoom} aria-hidden="true" style={{ cursor: 'ew-resize' }} />
              </>}
              {onCurve && isSelected && entry.shape === 'line' && <circle data-curve="true" className="studio-curve-handle"
                cx={itemWidth / 2} cy={itemHeight / 2 + bend} r={7 / view.zoom} aria-hidden="true">
                <title>Drag to bend the road</title>
              </circle>}
            </g>
          )
        })}
        {drawing && (drawing.line
          ? <g pointerEvents="none"><line x1={drawing.x0} y1={drawing.y0} x2={drawing.x1} y2={drawing.y1} className="studio-drawing-line" /><circle cx={drawing.x1} cy={drawing.y1} r={5} className="studio-drawing-dot" /></g>
          : <rect {...drawing} className="studio-drawing" pointerEvents="none" />)}
        </g>
        {marker && orientedTarget && !floor && (
          <line x1={marker.x} y1={marker.y} x2={orientedTarget.x} y2={orientedTarget.y}
            stroke="#4f74ff" strokeWidth={3 / view.zoom} strokeDasharray={`${8 / view.zoom} ${6 / view.zoom}`}
            opacity=".85" pointerEvents="none" strokeLinecap="round" />
        )}
        {orientedTarget && !floor && (
          <g transform={`translate(${orientedTarget.x} ${orientedTarget.y})`} pointerEvents="none"
            aria-label={orientedTarget.outside ? 'Target is outside campus bounds' : `Target: ${orientedTarget.label || 'destination'}`}>
            <circle r={8 / view.zoom} fill={orientedTarget.outside ? '#8a5a00' : '#ff4d6d'} opacity=".25">
              <animate attributeName="r" values={`${8 / view.zoom};${14 / view.zoom};${8 / view.zoom}`} dur="2s" repeatCount="indefinite" />
            </circle>
            <path d={`M0,${-26 / view.zoom} C${-14 / view.zoom},${-26 / view.zoom} ${-14 / view.zoom},${-6 / view.zoom} 0,0 C${14 / view.zoom},${-6 / view.zoom} ${14 / view.zoom},${-26 / view.zoom} 0,${-26 / view.zoom} Z`}
              fill={orientedTarget.outside ? '#b07a1a' : '#ff4d6d'} stroke="white" strokeWidth={1.8 / view.zoom} />
            <circle cy={-17 / view.zoom} r={4 / view.zoom} fill="white" />
          </g>
        )}
        {marker && <g aria-label={Number.isFinite(orientedHeading) ? `Your location, facing ${Math.round(orientedHeading)} degrees on the campus sheet` : 'Your approximate location'} pointerEvents="none" transform={`translate(${marker.x} ${marker.y})`}>
          {accuracyPx > 0 && <circle r={accuracyPx} fill="#2563eb" opacity=".14" stroke="#2563eb" strokeOpacity=".35" strokeWidth={1 / view.zoom} />}
          <circle r={18 / view.zoom} fill="#2563eb" opacity=".16" />
          {Number.isFinite(orientedHeading) && <g transform={`rotate(${orientedHeading})`}>
            <path d={`M0,${-30 / view.zoom} L${10 / view.zoom},${-10 / view.zoom} L${-10 / view.zoom},${-10 / view.zoom} Z`}
              fill="#2563eb" opacity=".9" stroke="white" strokeWidth={1.6 / view.zoom} strokeLinejoin="round" />
          </g>}
          <circle r={7 / view.zoom} fill="#2563eb" stroke="white" strokeWidth={2 / view.zoom} />
          <circle r={2.2 / view.zoom} fill="white" />
        </g>}
      </svg>
      {!floor && (authoring ? <div className="author-compass" role="img" aria-label="Compass. North up, east right, south down, west left">
        <span>N</span><span>W</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 6 21l6-5 6 5Z" /></svg><span>E</span><span>S</span>
      </div> : <span className="viewer-north" aria-label={oriented ? `North is ${oriented} degrees counter-clockwise from up` : 'North is up'} title={oriented ? `Sheet orientation ${oriented}°` : 'North is up'} style={displayRotation ? { transform: `rotate(${displayRotation}deg)` } : undefined}>↑ N</span>)}
      <div className="viewer-map-hint" aria-hidden="true">Scroll to zoom · drag to pan</div>
      {((backdropUrl && !floor && backdropFailed) || (Boolean(backdropTiles) && !floor && tileImages.length === 0)) && <p className="viewer-map-backdrop-error" role="status">Satellite background couldn’t load — tracing on the white sheet, check connection and retry.</p>}
      <div className="viewer-map-controls" aria-label="Map zoom">
        {marker && <button className="viewer-button" aria-label="Centre on my location" title="Centre on my location" onClick={recenterOnUser}><Icon name="locate" size={17} /></button>}
        <button className="viewer-button" aria-label="Zoom in" onClick={() => zoomBy(1.35)} disabled={view.zoom >= 5}><Icon name="plus" size={17} /></button>
        <span className="viewer-zoom-level" aria-live="polite">{Math.round(view.zoom * 100)}%</span>
        <button className="viewer-button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.35)} disabled={view.zoom === 1}><Icon name="minus" size={17} /></button>
        <button className="viewer-button" aria-label="Reset map view" onClick={() => setView({ x: 0, y: 0, zoom: 1 })} disabled={view.zoom === 1 && view.x === 0 && view.y === 0}><Icon name="reset" size={17} /></button>
      </div>
    </div>
  )
}
