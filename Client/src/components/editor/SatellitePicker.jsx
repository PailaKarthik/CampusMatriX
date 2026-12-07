import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet-rotate'
import '@/components/modals/CreateCampus.css'

const SAT_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const LABEL_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
const GOOGLE_SAT = 'https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'
const GOOGLE_HYBRID = 'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'

function toNum(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function boundsFromCorners(tl, br) {
  if (!tl || !br) return null
  const north = toNum(tl.lat ?? tl[0])
  const west = toNum(tl.lng ?? tl[1])
  const south = toNum(br.lat ?? br[0])
  const east = toNum(br.lng ?? br[1])
  if (north == null || west == null || south == null || east == null) return null
  if (north - south < 0.00000001 || east - west < 0.00000001) return null
  return { top_left_lat: north, top_left_lng: west, bottom_right_lat: south, bottom_right_lng: east }
}

function normBearing(deg) {
  const b = Number(deg) || 0
  return ((b % 360) + 360) % 360
}

export default function SatellitePicker({ value, onChange, disabled, initialBearing = 0, onBearingChange }) {
  const mapEl = useRef(null)
  const mapRef = useRef(null)
  const layersRef = useRef({})
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [bearing, setBearingState] = useState(() => normBearing(initialBearing))
  const bearingNotify = useRef(onBearingChange)
  bearingNotify.current = onBearingChange
  function setBearing(next) {
    const value = normBearing(next)
    setBearingState(value)
    try { bearingNotify.current?.(value) } catch { /* noop */ }
  }
  const [basemap, setBasemap] = useState('google')
  const [corners, setCorners] = useState(() => {
    if (value?.top_left_lat != null && value?.top_left_lat !== '' && value?.bottom_right_lat != null && value?.bottom_right_lat !== '') {
      return {
        tl: { lat: Number(value.top_left_lat), lng: Number(value.top_left_lng) },
        br: { lat: Number(value.bottom_right_lat), lng: Number(value.bottom_right_lng) },
      }
    }
    return { tl: null, br: null }
  })
  const valueKey = [value?.top_left_lat, value?.top_left_lng, value?.bottom_right_lat, value?.bottom_right_lng].join('|')

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return
    const map = L.map(mapEl.current, {
      zoomControl: false,
      worldCopyJump: true,
      rotate: true,
      bearing: normBearing(initialBearing),
      touchRotate: true,
      shiftKeyRotate: true,
    })
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    const baseRef = { current: null }
    mapRef.current = map
    map._baseRef = baseRef
    map.setView([20.5937, 78.9629], 5)
    const onRotate = () => {
      try { setBearing(normBearing(map.getBearing?.() ?? 0)) } catch { /* noop */ }
    }
    map.on('rotate', onRotate)
    if (corners.tl && corners.br) {
      map.fitBounds([[corners.br.lat, corners.br.lng], [corners.tl.lat, corners.tl.lng]], { padding: [24, 24] })
    }
    const t = setTimeout(() => { try { map.invalidateSize() } catch { /* noop */ } }, 150)
    return () => { clearTimeout(t); try { map.off('rotate', onRotate); map.remove() } catch { /* noop */ }; mapRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Swap imagery underneath without touching markers / selection
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const holder = map._baseRef
    try { if (holder?.current) map.removeLayer(holder.current) } catch { /* noop */ }
    let layer = null
    if (basemap === 'google') {
      layer = L.tileLayer(GOOGLE_SAT, { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: 'Imagery © Google' })
    } else if (basemap === 'hybrid') {
      layer = L.tileLayer(GOOGLE_HYBRID, { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: 'Imagery © Google' })
    } else {
      layer = L.layerGroup([
        L.tileLayer(SAT_TILES, { maxZoom: 19, attribution: 'Imagery © Esri World Imagery' }),
        L.tileLayer(LABEL_TILES, { maxZoom: 19, opacity: 0.9 }),
      ])
    }
    layer.addTo(map)
    if (holder) holder.current = layer
    try { map.invalidateSize(false) } catch { /* noop */ }
  }, [basemap])

  useEffect(() => {
    if (value?.top_left_lat == null || value?.top_left_lat === '') return
    setCorners((current) => {
      const key = `${current.tl?.lat}|${current.tl?.lng}|${current.br?.lat}|${current.br?.lng}`
      if (key === `${value.top_left_lat}|${value.top_left_lng}|${value.bottom_right_lat}|${value.bottom_right_lng}`) return current
      return {
        tl: { lat: Number(value.top_left_lat), lng: Number(value.top_left_lng) },
        br: { lat: Number(value.bottom_right_lat), lng: Number(value.bottom_right_lng) },
      }
    })
  }, [valueKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    Object.values(layersRef.current).forEach((layer) => { try { map.removeLayer(layer) } catch { /* noop */ } })
    layersRef.current = {}
    const next = {}
    if (corners.tl) next.tl = L.circleMarker([corners.tl.lat, corners.tl.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#22c55e', fillOpacity: 1 }).addTo(map)
    if (corners.br) next.br = L.circleMarker([corners.br.lat, corners.br.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#f59e0b', fillOpacity: 1 }).addTo(map)
    if (corners.tl && corners.br && corners.tl.lat > corners.br.lat && corners.tl.lng < corners.br.lng) {
      next.box = L.rectangle([[corners.tl.lat, corners.tl.lng], [corners.br.lat, corners.br.lng]], { color: '#818cf8', weight: 2, dashArray: '6 5', fillColor: '#6366f1', fillOpacity: 0.12 }).addTo(map)
    }
    layersRef.current = next
  }, [corners])

  async function runSearch() {
    const text = query.trim()
    if (!text || searching || disabled) return
    setSearching(true)
    setSearchError('')
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(text)}`, {
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) throw new Error('search failed')
      const data = await response.json()
      const list = Array.isArray(data) ? data : []
      setResults(list)
      setOpen(list.length > 0)
      if (!list.length) setSearchError('No match found. Try campus name + city.')
      const first = list[0]
      if (first) mapRef.current?.setView([Number(first.lat), Number(first.lon)], 17)
    } catch {
      setResults([])
      setOpen(false)
      setSearchError('Search is down — drag and zoom the map manually.')
    } finally {
      setSearching(false)
    }
  }

  function rotateBy(delta) {
    const map = mapRef.current
    if (!map || disabled) return
    const next = normBearing(bearing + delta)
    try {
      if (typeof map.setBearing === 'function') map.setBearing(next)
      else map.setBearing?.(next)
    } catch { /* noop */ }
    setBearing(next)
  }

  function resetNorth() {
    const map = mapRef.current
    if (!map || disabled) return
    try {
      if (typeof map.resetNorth === 'function') map.resetNorth()
      else if (typeof map.setBearing === 'function') map.setBearing(0)
    } catch { /* noop */ }
    setBearing(0)
  }

  function markCorner(which) {
    const map = mapRef.current
    if (!map || disabled) return
    const center = map.getCenter()
    const point = { lat: Number(center.lat.toFixed(6)), lng: Number(center.lng.toFixed(6)) }
    setCorners((current) => {
      const next = { ...current, [which]: point }
      const bounds = boundsFromCorners(next.tl, next.br)
      if (bounds && next.tl.lat > next.br.lat && next.tl.lng < next.br.lng) onChange?.(bounds)
      return next
    })
  }

  function clear() {
    setCorners({ tl: null, br: null })
  }

  const valid = corners.tl && corners.br && corners.tl.lat > corners.br.lat && corners.tl.lng < corners.br.lng
  const count = (corners.tl ? 1 : 0) + (corners.br ? 1 : 0)

  return (
    <div className="ncsat">
      {/* NOTE: div (not form) — this picker lives inside the outer create form, nested forms break submit */}
      <div className="ncsat-searchbar" role="search">
        <div className="ncsat-searchbox">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            value={query}
            disabled={disabled}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); setSearchError('') }}
            onFocus={() => results.length && setOpen(true)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); runSearch() } if (e.key === 'Escape') setOpen(false) }}
            placeholder="Search campus, e.g. IIT Bombay…"
            aria-label="Search campus"
          />
          {query && <button type="button" className="ncsat-clear-q" disabled={disabled} onClick={() => { setQuery(''); setResults([]); setOpen(false) }} aria-label="Clear search">×</button>}
          <button type="button" className="ncsat-go" disabled={disabled || searching || !query.trim()} onClick={(e) => { e.preventDefault(); e.stopPropagation(); runSearch() }}>{searching ? '…' : 'Go'}</button>
        </div>
        {open && results.length > 0 && (
          <ul className="ncsat-results">
            {results.map((item) => (
              <li key={item.place_id}>
                <button type="button" disabled={disabled} onClick={() => { mapRef.current?.setView([Number(item.lat), Number(item.lon)], 17); setOpen(false) }}>
                  <span className="ncsat-results-name">{String(item.display_name).split(',').slice(0, 3).join(',')}</span>
                  <span className="ncsat-results-sub">{String(item.display_name).split(',').slice(3, 5).join(',')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {searchError && <p className="ncsat-search-err" role="alert">{searchError}</p>}
      </div>

      <div className="ncsat-topbar">
        <div className="ncsat-based" role="group" aria-label="Imagery source">
          <button type="button" data-active={basemap === 'google'} disabled={disabled} onClick={() => setBasemap('google')} title="Freshest imagery (Google)">Google</button>
          <button type="button" data-active={basemap === 'hybrid'} disabled={disabled} onClick={() => setBasemap('hybrid')} title="Fresh imagery with roads + labels">Hybrid</button>
          <button type="button" data-active={basemap === 'esri'} disabled={disabled} onClick={() => setBasemap('esri')} title="Esri World Imagery">Esri</button>
        </div>
      </div>
      <div className="ncsat-map">
        <div ref={mapEl} className="ncsat-leaflet" aria-label="Satellite map — drag to pan, shift + scroll or buttons to rotate" />
        <div className="ncsat-pin" aria-hidden="true"><span /></div>
      </div>

      <div className="ncsat-toolbar">
        <div className="ncsat-rotate" role="group" aria-label="Rotate map">
          <button type="button" title="Rotate left 15°" aria-label="Rotate map left" disabled={disabled} onClick={() => rotateBy(-15)}>⟲</button>
          <button type="button" className="ncsat-compass" title="Reset north" aria-label={`Reset north, current bearing ${Math.round(bearing)} degrees`} disabled={disabled} onClick={resetNorth}>
            <span className="ncsat-compass-dial" style={{ transform: `rotate(${-bearing}deg)` }}>
              <span className="ncsat-north">N</span>
            </span>
            <small>{Math.round(bearing)}°</small>
          </button>
          <button type="button" title="Rotate right 15°" aria-label="Rotate map right" disabled={disabled} onClick={() => rotateBy(15)}>⟳</button>
        </div>
        <p className="ncsat-toolbar-hint">Drag to pan · Scroll to zoom · Shift + scroll to rotate</p>
        <div className="ncsat-badge" data-state={valid ? 'ready' : count === 0 ? 'empty' : 'partial'}>
          {valid ? 'Square ready' : count === 0 ? 'No corners yet' : `${count} of 2 marked`}
        </div>
      </div>

      <div className="ncsat-row">
        <button type="button" className="ncsat-corner" data-set={!!corners.tl} disabled={disabled} onClick={() => markCorner('tl')}>
          <span className="ncsat-key" data-kind="tl">A</span>
          <span className="ncsat-meta">
            <strong>Top-left</strong>
            <small>{corners.tl ? `${corners.tl.lat}, ${corners.tl.lng}` : 'Move pin, then mark'}</small>
          </span>
          <span className="ncsat-mark">{corners.tl ? 'Re-mark' : 'Mark'}</span>
        </button>
        <button type="button" className="ncsat-corner" data-set={!!corners.br} disabled={disabled} onClick={() => markCorner('br')}>
          <span className="ncsat-key" data-kind="br">B</span>
          <span className="ncsat-meta">
            <strong>Bottom-right</strong>
            <small>{corners.br ? `${corners.br.lat}, ${corners.br.lng}` : 'Move pin, then mark'}</small>
          </span>
          <span className="ncsat-mark">{corners.br ? 'Re-mark' : 'Mark'}</span>
        </button>
      </div>

      {corners.tl && corners.br && !valid && (
        <p className="ncsat-warn" role="alert">Top-left must be above and to the left of bottom-right. Re-mark one corner.</p>
      )}
      {(corners.tl || corners.br) && (
        <div className="ncsat-foot">
          <button type="button" className="nc-link danger" disabled={disabled} onClick={clear}>Clear square</button>
        </div>
      )}
    </div>
  )
}
