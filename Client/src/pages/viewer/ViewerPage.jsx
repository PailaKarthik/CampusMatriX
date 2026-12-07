import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import axiosClient from '@/api/axiosClient'
import { searchExternalPlaces } from '@/api/geocode'
import { trackView } from '@/api/viewAnalytics'
import Brand, { Icon } from '@/components/layout/Brand'
import { gpsToCanvas } from '@/utils/gpsToCanvas'
import {
  bearingDeg, cardinalOf, formatDistance, formatEta, haversineMeters,
  smoothHeading, smoothPosition, turnHint,
} from '@/utils/geo'
import CampusMap from './CampusMap'
import './viewer.css'
import { DAY_SHORT, WEEK_DAYS, roomSearchHaystack, shortTime, smartMatches } from '@/utils/timetable'
import AskCampus from './AskCampus'

const floorName = (floor) => floor.floor_number === 0 ? 'Ground floor' : `Floor ${floor.floor_number}`
const matches = (query, ...values) => smartMatches(query, ...values)

function usePublicData(path, isValid) {
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setState({ loading: true, data: null, error: '' })
    axiosClient.get(path, { signal: controller.signal }).then(({ data }) => {
      if (!isValid(data?.data)) throw new Error('The campus service returned an unexpected response.')
      if (!controller.signal.aborted) setState({ loading: false, data: data.data, error: '' })
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setState({ loading: false, data: null, error: error.response?.data?.message || error.message || 'The campus service is unavailable.' })
      }
    })
    return () => controller.abort()
  }, [path, attempt, isValid])
  return { ...state, retry: () => setAttempt((value) => value + 1) }
}

const isCampus = (campus) => Number.isInteger(campus?.id) && typeof campus.title === 'string'
const isDirectory = (data) => Array.isArray(data) && data.every((campus) => isCampus(campus) && typeof campus.token === 'string')
const isMap = (data) => isCampus(data) && Array.isArray(data.blocks)

function DirectoryStatus({ loading, error, message, retry }) {
  if (loading) return <DirectorySkeleton />
  return (
    <div className="viewer-card viewer-state" role={error ? 'alert' : undefined}>
      <div className="viewer-state-icon"><Icon name={error ? 'reset' : 'map'} size={24} /></div>
      <p>{error || message}</p>
      {retry && <button type="button" className="viewer-button" onClick={retry}>{error ? 'Try again' : 'Clear search'}</button>}
    </div>
  )
}

/* Cool loading skeletons: shimmer cards + radar map placeholder */
function DirectorySkeleton() {
  return (
    <div className="viewer-loading-full loader-wave" role="status" aria-label="Loading campus maps">
      <p className="viewer-loading-text">Loading campus maps</p>
    </div>
  )
}

function CampusSkeleton() {
  return (
    <div className="viewer-explore" role="status" aria-label="Loading campus map">
      <div className="viewer-explore-main" aria-hidden="true">
        <div className="viewer-topbar">
          <span className="viewer-back-btn viewer-shimmer" />
          <span className="viewer-topsearch viewer-shimmer" />
          <span className="viewer-live-fab viewer-live-circle viewer-shimmer" />
        </div>
        <div className="viewer-map-full">
          <div className="viewer-skeleton-map"><span className="viewer-radar" /><span className="viewer-skeleton-pin" /></div>
        </div>
      </div>
      <div className="viewer-explore-panel" aria-hidden="true">
        <span className="viewer-panel-handle"><span /></span>
        <div className="viewer-panel-head">
          <span className="viewer-skeleton-line title viewer-shimmer" style={{ flex: '1 1 auto' }} />
          <span className="viewer-places-count">…</span>
        </div>
        <div className="viewer-panel-body"><div className="viewer-panel-scroll">
          <span className="viewer-skeleton-line short viewer-shimmer" />
          <span className="viewer-skeleton-line viewer-shimmer" />
          <span className="viewer-skeleton-line viewer-shimmer" />
          <span className="viewer-skeleton-line short viewer-shimmer" />
          <span className="viewer-skeleton-line viewer-shimmer" />
        </div></div>
      </div>
    </div>
  )
}

const radians = (value) => value * Math.PI / 180
const kilometers = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'kilometer', maximumFractionDigits: 1 })
const meters = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'meter', maximumFractionDigits: 0 })

function distanceToCampus(location, { latitude, longitude }) {
  if (!location || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  const originLatitude = radians(location.latitude)
  const campusLatitude = radians(latitude)
  const longitudeDelta = radians(longitude - location.longitude)
  const haversine = Math.sin((campusLatitude - originLatitude) / 2) ** 2
    + Math.cos(originLatitude) * Math.cos(campusLatitude) * Math.sin(longitudeDelta / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, haversine))))
}

function formatCampusDistance(distance) {
  if (distance === null) return 'Location unavailable'
  return distance < 1 ? meters.format(distance * 1000) : kilometers.format(distance)
}

function useNearbyLocation() {
  const [location, setLocation] = useState(null)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')
  const mounted = useRef(false)
  const pending = useRef(false)

  const locate = useCallback(() => {
    if (pending.current) return
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage('Location requires a secure browser connection. You can still search by name.')
      return
    }

    pending.current = true
    setLocating(true)
    setMessage('')
    const finish = () => {
      pending.current = false
      if (mounted.current) setLocating(false)
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      finish()
      if (mounted.current) setLocation({ latitude: coords.latitude, longitude: coords.longitude })
    }, (error) => {
      finish()
      if (!mounted.current) return
      setMessage(error.code === 1
        ? 'Location is blocked. Allow it in your browser settings to see nearby campuses.'
        : 'We couldn’t get your location. Try again or search by name.')
    }, { timeout: 10000, maximumAge: 60000 })
  }, [])

  useEffect(() => {
    mounted.current = true
    let active = true
    navigator.permissions?.query({ name: 'geolocation' }).then(({ state }) => {
      if (active && state === 'granted') locate()
    }).catch(() => {})
    return () => {
      active = false
      mounted.current = false
    }
  }, [locate])

  return { location, locating, message, locate, resetLocation: () => { setLocation(null); setMessage('') } }
}

function Directory() {
  const { data, error, loading, retry } = usePublicData('/public/campuses', isDirectory)
  const [query, setQuery] = useState('')
  const [howActive, setHowActive] = useState(0)
  const howGridRef = useRef(null)
  const { location, locating, message, locate, resetLocation } = useNearbyLocation()
  const campuses = (data ?? []).filter((campus) => matches(query, campus.university, campus.title))
    .map((campus) => ({ ...campus, distance: distanceToCampus(location, campus) }))
  if (location) {
    campuses.sort((left, right) => {
      if (left.distance === right.distance) return 0
      return (left.distance ?? Infinity) - (right.distance ?? Infinity)
    })
  }

  const resultCount = campuses.length
  const searching = Boolean(query.trim())
  const sectionTitle = searching
    ? `Results for “${query.trim()}”`
    : location ? 'Campuses near you' : 'Explore maps'
  const sectionSub = searching
    ? (resultCount ? `${resultCount} match${resultCount === 1 ? '' : 'es'} — tap a card to open its live map.`
      : 'No matches yet — try a campus, building or city name.')
    : location
      ? 'Sorted by distance from you — closest first.'
      : 'Every published campus map, in one place.'

  const onHowScroll = useCallback(() => {
    const grid = howGridRef.current
    const card = grid?.querySelector('.landing-how-card')
    if (!grid || !card) return
    const step = card.offsetWidth + 10
    setHowActive(Math.min(2, Math.max(0, Math.round(grid.scrollLeft / step))))
  }, [])

  const goHow = useCallback((index) => {
    const grid = howGridRef.current
    const card = grid?.querySelector('.landing-how-card')
    if (!grid || !card) return
    grid.scrollTo({ left: index * (card.offsetWidth + 10), behavior: 'smooth' })
  }, [])

  /* Landing-only motion: GSAP hero entrance + IntersectionObserver reveals.
     No Lenis here — its scroll inertia made the page glide fully down on flick. */
  const heroPlayed = useRef(false)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    document.documentElement.classList.add('landing-motion')
    if (!heroPlayed.current) {
      heroPlayed.current = true
      ;(async () => {
        try {
          const { gsap } = await import('gsap')
          gsap.fromTo('.landing-hero .reveal-hero',
            { y: 26, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.85, stagger: 0.09, ease: 'power3.out', delay: 0.05, overwrite: true })
        } catch { /* landing still works without motion libs */ }
      })()
    }
    return () => { document.documentElement.classList.remove('landing-motion') }
  }, [])

  /* Re-observe reveals whenever async campus data swaps the layout. */
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in')
          io.unobserve(entry.target)
        }
      })
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' })
    document.querySelectorAll('.landing .reveal:not(.is-in)').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [loading, resultCount])

  return (
    <main className="viewer-container landing">
      {/* Centered intro — one idea per line, nothing extra */}
      <section className="landing-hero">
        <div className="landing-matrix-glow" aria-hidden="true" />
        <p className="landing-eyebrow reveal-hero">
          <span className="landing-pulse" aria-hidden="true" />
          {data ? `${resultCount} ${resultCount === 1 ? 'campus' : 'campuses'} live` : 'Live campus maps'}
        </p>
        <h1 className="reveal-hero">Find your way<br /><em>around campus.</em></h1>
        <p className="landing-sub reveal-hero">Search any campus, open its live map, and walk with guidance.</p>
        <div className="landing-searchbar reveal-hero">
          <Icon name="search" size={19} />
          <input type="search" placeholder="Search campuses…" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search campuses" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">✕</button>}
        </div>
        <div className="landing-locate reveal-hero">
          <button type="button" className="landing-ghost" onClick={location ? resetLocation : locate} disabled={locating}>
            <Icon name="locate" size={15} />{locating ? 'Locating…' : location ? 'Location on — clear' : 'Use my location'}
          </button>
          {message && <span className="landing-note" role="status">{message}</span>}
        </div>
      </section>

      {/* Results — always labelled so “near you” never reads as a mystery */}
      <section className="landing-list reveal" aria-labelledby="maps">
        <div className="landing-list-head">
          <h2 id="maps">{sectionTitle}</h2>
          <p className="landing-list-sub">{sectionSub}</p>
          {data && <span className="landing-count" aria-label={`${resultCount} campuses`}>{resultCount}</span>}
        </div>
        {loading && <div className="viewer-skeleton-grid" role="status" aria-label="Loading campus maps">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="viewer-skeleton-card" key={index} aria-hidden="true">
              <span className="viewer-skeleton-line short viewer-shimmer" />
              <span className="viewer-skeleton-line title viewer-shimmer" />
              <span className="viewer-skeleton-line faint viewer-shimmer" style={{ width: '70%' }} />
              <span className="viewer-skeleton-line pill viewer-shimmer" />
            </div>
          ))}
        </div>}
        {error && <DirectoryStatus error={error} retry={retry} />}
        {data && !campuses.length && <DirectoryStatus
          message={searching ? 'No campuses match your search.' : 'No campus maps have been published yet.'}
          retry={searching ? () => setQuery('') : undefined} />}
        {!!campuses.length && <div className="landing-grid">
          {campuses.map((campus, index) => (
            <Link className="landing-card" key={campus.id} to={`/view/${encodeURIComponent(campus.token)}`} style={{ '--i': index }}>
              <small>{campus.university || 'Campus'}</small>
              <strong>{campus.title}</strong>
              <span>
                {location && campus.distance != null
                  ? <em className="landing-dist">{formatCampusDistance(campus.distance)} away</em>
                  : <em className="landing-dist landing-dist-muted">{location ? 'Distance unavailable' : 'Open live map'}</em>}
                <span className="landing-go" aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>}
      </section>

      {/* How it works — animated cards, one job each */}
      <section className="landing-how reveal" aria-labelledby="how">
        <h2 id="how">Three steps to <span>anywhere.</span></h2>
        <div className="landing-how-grid" ref={howGridRef} onScroll={onHowScroll}>
          <article className="landing-how-card">
            <span className="landing-how-num" aria-hidden="true">01</span>
            <span className="landing-how-icon" aria-hidden="true"><Icon name="search" size={20} /></span>
            <h3>Search</h3>
            <p>Type a campus, building or room. Matches appear as you type.</p>
          </article>
          <article className="landing-how-card">
            <span className="landing-how-num" aria-hidden="true">02</span>
            <span className="landing-how-icon" aria-hidden="true"><Icon name="map" size={20} /></span>
            <h3>Open the map</h3>
            <p>Pick a result to open its live satellite map with every place pinned.</p>
          </article>
          <article className="landing-how-card">
            <span className="landing-how-num" aria-hidden="true">03</span>
            <span className="landing-how-icon" aria-hidden="true"><Icon name="locate" size={20} /></span>
            <h3>Go live & walk</h3>
            <p>Turn on live location for your dot, distance and walking guidance.</p>
          </article>
        </div>
        <div className="landing-how-dots" role="tablist" aria-label="How it works steps">
          {[0, 1, 2].map((index) => (
            <button
              key={index} type="button" role="tab" aria-selected={howActive === index}
              aria-label={`Go to step ${index + 1}`} data-active={howActive === index || undefined}
              onClick={() => goHow(index)}
            />
          ))}
        </div>
      </section>

      {/* Creator — centered, breathing room, one ask */}
      <section className="landing-cta reveal">
        <p className="landing-kicker">For campus teams</p>
        <p className="landing-cta-title">Put your campus <span>on the map.</span></p>
        <p className="landing-cta-sub">Draw buildings on <span className="landing-hl">satellite</span>, add <span className="landing-hl">rooms and timetables</span>, then share <span className="landing-hl">one link</span> with your students. <span className="landing-hl landing-hl-free">Free to start.</span></p>
        <div>
          <Link className="viewer-button viewer-workspace-link" to="/creator/projects">Start creating <Icon name="arrow" size={15} /></Link>
          <Link className="viewer-button" to="/login">Sign in</Link>
        </div>
      </section>
    </main>
  )
}

function RoomDetails({ room, onClose }) {
  const [ttOpen, setTtOpen] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)
  const slots = Array.isArray(room.timetable) ? room.timetable : []
  const faculty = Array.isArray(room.faculty) ? room.faculty : []
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const scrollRef = useRef(null)
  // Selected day drives the chips + the highlighted grid column.
  const [activeDay, setActiveDay] = useState(() => (WEEK_DAYS.includes(today) ? today : WEEK_DAYS[0]))
  useEffect(() => {
    setActiveDay(WEEK_DAYS.includes(today) ? today : WEEK_DAYS[0])
    setTtOpen(false)
  }, [room?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Unique periods across the week, sorted — rows of the dialog grid.
  const periods = useMemo(() => {
    const seen = new Map()
    for (const slot of slots) {
      const key = `${String(slot.start_time).slice(0, 5)}–${String(slot.end_time).slice(0, 5)}`
      if (!seen.has(key)) seen.set(key, { start: String(slot.start_time).slice(0, 5), end: String(slot.end_time).slice(0, 5) })
    }
    return [...seen.values()].sort((a, b) => (a.start < b.start ? -1 : 1))
  }, [slots])
  const cellFor = useCallback((day, start) => slots.find(
    (slot) => String(slot.day).toLowerCase() === day.toLowerCase() && String(slot.start_time).slice(0, 5) === start
  ), [slots])
  const byDayCount = WEEK_DAYS.map((day) => slots.filter((slot) => String(slot.day).toLowerCase() === day.toLowerCase()).length)
  const weekHasData = byDayCount.some((n) => n > 0)

  // Lock background scroll + close on Escape while the dialog is open.
  // Always land the grid on the selected day column (manual scrollTo is
  // reliable inside a table scroller; bare scrollIntoView on a sticky <th>
  // barely moves and looked like "selection not working").
  function scrollToDay(day) {
    const container = scrollRef.current
    if (!container) return
    const cell = container.querySelector(`thead th[data-day="${day}"]`)
    if (!cell) return
    const left = cell.offsetLeft - container.clientWidth / 2 + cell.clientWidth / 2
    container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }
  useEffect(() => {
    if (!ttOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event) => { if (event.key === 'Escape') setTtOpen(false) }
    document.addEventListener('keydown', onKey)
    // Start the grid on the selected day column (smooth, no jank).
    const frame = requestAnimationFrame(() => scrollToDay(activeDay))
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
      cancelAnimationFrame(frame)
    }
  }, [ttOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  function jumpDay(day) {
    setActiveDay(day)
    requestAnimationFrame(() => scrollToDay(day))
  }
  return (
    <section className="viewer-room cm-enter" aria-label="Room details">
      <div className="viewer-section-heading"><h2>{room.name}</h2><button className="viewer-button" onClick={onClose}>Close</button></div>
      <p>{[room.room_type, room.branch, room.capacity != null && `Capacity ${room.capacity}`].filter(Boolean).join(' · ')}</p>
      {room.photo_url && !photoFailed && (
        <figure className="viewer-room-photo">
          <img src={room.photo_url} alt={`Photo of ${room.name}`} loading="lazy" referrerPolicy="no-referrer"
            onError={() => setPhotoFailed(true)} />
        </figure>
      )}
      {room.photo_url && photoFailed && (
        <p className="viewer-muted">This room has a photo, but it couldn&apos;t be loaded (the link may block embedding — try an https image link or re-upload the file).</p>
      )}
      {room.coordinates?.latitude != null && room.coordinates?.longitude != null && (
        <p className="viewer-muted">{room.coordinates.latitude}, {room.coordinates.longitude}</p>
      )}
      {faculty.length > 0 && (
        <>
          <h3>Faculty</h3>
          <ul className="viewer-list viewer-faculty">
            {faculty.map((member, index) => (
              <li key={member.id ?? index}>
                <strong>{member.name}</strong>
                <span>{[member.title, member.department || room.branch].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>Timetable <span className="viewer-tt-count">{slots.length ? `${slots.length}` : ''}</span></h3>
      {room.time_table && <p className="viewer-timetable-text">{room.time_table}</p>}
      {weekHasData ? (
        <>
          <button type="button" className="viewer-button viewer-workspace-link viewer-tt-open"
            onClick={() => setTtOpen(true)} aria-haspopup="dialog">
            View timetable <span aria-hidden="true">→</span>
          </button>
        </>
      ) : (
        !room.time_table && <p className="viewer-muted">No timetable has been added.</p>
      )}
      {ttOpen && typeof document !== 'undefined' && createPortal(
        <div className="viewer-tt-backdrop" onClick={() => setTtOpen(false)}>
          <div className="viewer-tt-dialog" role="dialog" aria-modal="true" aria-label={`${room.name} timetable`}
            onClick={(event) => event.stopPropagation()}>
            <div className="viewer-tt-dialog-head">
              <div><strong>{room.name}</strong>{room.branch && <span>{room.branch}</span>}</div>
              <button type="button" className="viewer-target-clear" onClick={() => setTtOpen(false)} aria-label="Close timetable">✕</button>
            </div>
            <div className="viewer-tt-chips" role="group" aria-label="Jump to day">
              {WEEK_DAYS.map((day) => (
                <button key={day} type="button" data-today={day === today || undefined}
                  data-active={day === activeDay || undefined} aria-pressed={day === activeDay}
                  onClick={() => jumpDay(day)}>{day.slice(0, 3)}</button>
              ))}
            </div>
            <div className="viewer-tt-scroll" ref={scrollRef} tabIndex={0} role="region" aria-label="Weekly timetable grid, scroll sideways">
              <table className="viewer-tt-grid">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    {WEEK_DAYS.map((day) => <th key={day} scope="col" data-day={day} data-today={day === today || undefined} data-active={day === activeDay || undefined}>{day.slice(0, 3)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {periods.map((period) => (
                    <tr key={period.start}>
                      <th scope="row">{period.start}–{period.end}</th>
                      {WEEK_DAYS.map((day) => {
                        const slot = cellFor(day, period.start)
                        if (!slot) return <td key={day} data-day={day} data-active={day === activeDay || undefined}><span className="viewer-tt-empty">—</span></td>
                        return (
                          <td key={day} data-day={day} data-active={day === activeDay || undefined}>
                            <span className="viewer-tt-cell" style={{ borderColor: `${slot.color || '#3b82f6'}66`, background: `${slot.color || '#3b82f6'}1f` }}>
                              <i aria-hidden="true" style={{ background: slot.color || '#3b82f6' }} />
                              <strong>{slot.subject}</strong>
                              {slot.batch && <span className="tt-batch">{slot.batch}</span>}
                              {slot.lecturer && <span className="tt-lect">{slot.lecturer}</span>}
                            </span>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  )
}

/**
 * Google-style live position: smoothed GPS + fused compass/GPS heading,
 * stale detection, and explicit outside-bounds state. Everything the map
 * needs to render a stable dot, an accuracy circle and a direction arrow.
 */
function useLivePosition(bounds) {
  const [tracking, setTracking] = useState(false)
  const [starting, setStarting] = useState(false)
  const [position, setPosition] = useState(null)
  const [compass, setCompass] = useState(null)
  const [hasCompass, setHasCompass] = useState(false)
  const [message, setLiveMessage] = useState('')
  const [outside, setOutside] = useState(false)
  const [follow, setFollow] = useState(true)
  const [stale, setStale] = useState(false)
  const watchId = useRef(null)
  const smoothRef = useRef(null)
  const smoothHeadingRef = useRef(null)
  const compassRef = useRef(null)
  compassRef.current = compass

  const gpsHeading = Number.isFinite(Number(position?.gpsHeading)) ? Number(position.gpsHeading) : null
  const heading = hasCompass && Number.isFinite(compass) ? compass : gpsHeading

  // Device compass (phone orientation). iOS exposes webkitCompassHeading,
  // elsewhere derive from alpha. Smoothed so the arrow doesn't jitter.
  useEffect(() => {
    if (!tracking) return undefined
    const onOrientation = (event) => {
      let value = null
      if (event?.webkitCompassHeading != null && Number.isFinite(Number(event.webkitCompassHeading))) {
        value = Number(event.webkitCompassHeading)
      } else if (event?.alpha != null && Number.isFinite(Number(event.alpha))) {
        value = (360 - Number(event.alpha)) % 360
      }
      if (value != null && Number.isFinite(value)) {
        const next = smoothHeading(compassRef.current, (value % 360 + 360) % 360, 0.4)
        setCompass(next)
        setHasCompass(true)
      }
    }
    window.addEventListener('deviceorientationabsolute', onOrientation, true)
    window.addEventListener('deviceorientation', onOrientation, true)
    return () => {
      window.removeEventListener('deviceorientationabsolute', onOrientation, true)
      window.removeEventListener('deviceorientation', onOrientation, true)
    }
  }, [tracking])

  // Stale watchdog: GPS fixes older than 12s are flagged, not hidden.
  useEffect(() => {
    if (!tracking || !position) { setStale(false); return undefined }
    const timer = setInterval(() => {
      setStale(Date.now() - (position.timestamp || 0) > 12000)
    }, 2000)
    return () => clearInterval(timer)
  }, [tracking, position?.timestamp])

  useEffect(() => () => {
    if (watchId.current != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current)
  }, [])

  const start = useCallback(async () => {
    if (tracking || watchId.current != null) return
    if (!window.isSecureContext || !navigator.geolocation) {
      setLiveMessage('Live location needs a secure (HTTPS) connection with GPS enabled.')
      return
    }
    try {
      const DOE = window.DeviceOrientationEvent
      if (DOE && typeof DOE.requestPermission === 'function') {
        try { await DOE.requestPermission() } catch { /* compass stays off, GPS heading still works */ }
      }
    } catch { /* noop */ }
    setStarting(true)
    setLiveMessage('')
    setOutside(false)
    setStale(false)
    smoothRef.current = null
    let gotFix = false
    watchId.current = navigator.geolocation.watchPosition(({ coords }) => {
      gotFix = true
      setStarting(false)
      // Drop absurd fixes; keep the last good one and tell the user.
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return
      if (Number.isFinite(coords.accuracy) && coords.accuracy > 500) {
        setLiveMessage('GPS signal is very weak (±500 m) — move outdoors for a better fix.')
        return
      }
      const raw = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        speed: coords.speed,
        gpsHeading: coords.heading,
        timestamp: Date.now(),
      }
      const smoothed = smoothPosition(smoothRef.current, raw)
      smoothRef.current = smoothed
      // Fuse heading: trust GPS course only while actually moving.
      const speed = Number(coords.speed)
      if (!hasCompass && Number.isFinite(coords.heading) && Number.isFinite(speed) && speed >= 0.8) {
        smoothHeadingRef.current = smoothHeading(smoothHeadingRef.current, coords.heading, 0.3)
        smoothed.gpsHeading = smoothHeadingRef.current
      } else if (!hasCompass) {
        smoothed.gpsHeading = smoothHeadingRef.current ?? coords.heading ?? null
      }
      setPosition(smoothed)
      setLiveMessage('')
      if (bounds) {
        const { min_lat: south, max_lat: north, min_lng: west, max_lng: east } = bounds
        setOutside(smoothed.latitude < south || smoothed.latitude > north
          || smoothed.longitude < west || smoothed.longitude > east)
      } else setOutside(false)
    }, (error) => {
      setStarting(false)
      if (!gotFix) setTracking(false)
      setLiveMessage(error.code === 1
        ? 'Location is blocked. Allow it in your browser settings, then try again.'
        : 'Could not get your location. Check GPS signal and try again.')
    }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 })
    setTracking(true)
    setFollow(true)
  }, [tracking, bounds, hasCompass])

  const stop = useCallback(() => {
    if (watchId.current != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = null
    setTracking(false)
    setStarting(false)
    setPosition(null)
    setCompass(null)
    setHasCompass(false)
    setOutside(false)
    setStale(false)
    smoothRef.current = null
    smoothHeadingRef.current = null
    setLiveMessage('')
  }, [])

  return {
    tracking, starting, position, heading, hasCompass, message, outside,
    follow, setFollow, stale, start, stop,
  }
}

function Campus({ campus, token }) {
  /* Persist the viewing spot per campus so a refresh restores the exact
     building → floor → room screen instead of dropping back to campus. */
  const storageKey = `cm:viewer:${token}`
  function loadViewerState() {
    try {
      const raw = localStorage.getItem(storageKey)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' ? parsed : null
    } catch { return null }
  }
  const [selection, setSelection] = useState(() => {
    const saved = loadViewerState()
    return saved && (saved.blockId != null || saved.floorId != null || saved.roomId != null)
      ? { blockId: saved.blockId, floorId: saved.floorId, roomId: saved.roomId }
      : {}
  })
  const [query, setQuery] = useState('')
  const [external, setExternal] = useState([])
  const [geoSearching, setGeoSearching] = useState(false)
  const [geoError, setGeoError] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [destination, setDestination] = useState(null)
  const [hintDismissed, setHintDismissed] = useState(() => {
    try { return localStorage.getItem('cm:golive-hint') === '1' } catch { return false }
  })
  const dismissHint = useCallback(() => {
    setHintDismissed(true)
    try { localStorage.setItem('cm:golive-hint', '1') } catch { /* private mode */ }
  }, [])
  const [sheetOpen, setSheetOpen] = useState(() => !!loadViewerState()?.roomsOpen)
  const [sheetDown, setSheetDown] = useState(false)
  const [roomsOpen, setRoomsOpen] = useState(() => !!loadViewerState()?.roomsOpen)
  const live = useLivePosition(campus.bounds)
  /* Effective block: explicit selection wins, but a building target alone also
     counts as selected — selection and destination can never disagree, so the
     panel always shows the target's meta + Show rooms instead of nothing. */
  const selectedBlock = campus.blocks.find((entry) => String(entry.id) === String(selection.blockId)) ?? null
  const targetedBlock = destination?.kind === 'place' && destination.blockId != null
    ? campus.blocks.find((entry) => String(entry.id) === String(destination.blockId)) ?? null
    : null
  const block = selectedBlock ?? targetedBlock
  const floor = block?.floors.find((entry) => String(entry.id) === String(selection.floorId))
  const room = floor?.rooms.find((entry) => String(entry.id) === String(selection.roomId))
  const recorded = useRef(false)
  const searchBox = useRef(null)
  const panelBodyRef = useRef(null)
  const sheetDrag = useRef({ active: false, startY: 0, startH: 0, moved: false })
  const [dragH, setDragH] = useState(null)
  const [dragging, setDragging] = useState(false)

  /* Bottom-sheet drag: press the handle / title, follow the finger, release to
     snap to down (22dvh) / collapsed (26vh) / open (40dvh). Desktop ignores it. */
  function onSheetDragStart(event) {
    if (window.matchMedia('(min-width: 761px)').matches) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const body = panelBodyRef.current
    if (!body) return
    sheetDrag.current = { active: true, startY: event.clientY, startH: body.offsetHeight, moved: false }
    setDragging(true)
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* no capture */ }
  }
  function onSheetDragMove(event) {
    const drag = sheetDrag.current
    if (!drag.active) return
    const delta = drag.startY - event.clientY /* drag up = grow */
    if (Math.abs(event.clientY - drag.startY) > 6) drag.moved = true
    const vh = window.innerHeight / 100
    const next = Math.min(Math.max(drag.startH + delta, 18 * vh), 62 * vh)
    setDragH(next)
    event.preventDefault()
  }
  function endSheetDrag() {
    const drag = sheetDrag.current
    if (!drag.active) return
    drag.active = false
    setDragging(false)
    if (drag.moved && dragH != null) {
      const vh = window.innerHeight / 100
      if (dragH >= 33 * vh) { setSheetOpen(true); setSheetDown(false) }
      else if (dragH <= 24 * vh) { setSheetOpen(false); setSheetDown(true) }
      else { setSheetOpen(false); setSheetDown(false) }
    }
    setDragH(null)
    sheetDrag.current = { active: false, startY: 0, startH: 0, moved: drag.moved }
    /* Let the tap handler know a real drag just ended so it doesn't toggle back. */
    setTimeout(() => { sheetDrag.current.moved = false }, 0)
  }

  /* Keep the selected building's floors + rooms in view — the buildings list is
     long, so reset the panel scroll whenever the target or rooms open state changes. */
  useEffect(() => {
    try { panelBodyRef.current?.scrollTo({ top: 0 }) } catch { /* static fallback */ }
  }, [block?.id, roomsOpen, room?.id])

  const gpsHeadingLive = Number.isFinite(Number(live.position?.gpsHeading)) ? Number(live.position.gpsHeading) : null
  const heading = live.hasCompass && Number.isFinite(live.heading) ? live.heading : gpsHeadingLive

  useEffect(() => {
    if (recorded.current) return
    recorded.current = true
    trackView(token)
  }, [token])

  /* Maps-view motion: GSAP entrance (bar drops, panel slides in, map settles).
     The places list intentionally stays native — smoothing wrappers froze it. */
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let alive = true
    ;(async () => {
      try {
        const { gsap } = await import('gsap')
        if (!alive) return
        gsap.fromTo('.viewer-explore .viewer-topbar',
          { y: -14, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out', overwrite: true })
        gsap.fromTo('.viewer-explore-panel',
          { x: -22, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.65, ease: 'power3.out', overwrite: true, delay: 0.05 })
        gsap.fromTo('.viewer-explore .viewer-map-full',
          { opacity: 0, scale: 0.985, y: 10 },
          { opacity: 1, scale: 1, y: 0, duration: 0.7, ease: 'power3.out', overwrite: true, delay: 0.08 })
      } catch { /* static layout stays put */ }
    })()
    return () => { alive = false }
  }, [])

  const index = useMemo(() => campus.blocks.flatMap((building) => [
    { block: building, name: building.name, label: building.type, coords: building.coordinates },
    ...building.floors.flatMap((level) => [
      { block: building, floor: level, name: floorName(level), label: building.name, coords: building.coordinates },
      ...level.rooms.map((space) => ({
        block: building, floor: level, room: space, name: space.name,
        label: `${building.name} · ${floorName(level)}`, coords: building.coordinates,
      })),
    ]),
  ]), [campus])

  // Campus matches (instant) + external Nominatim matches (debounced).
  // Batch-aware: "3rd year cse" normalizes E3/3/3rd/3rd-year to the same token,
  // and faculty names + timetable lecturers/batches are all searchable.
  const trimmed = query.trim()
  const localResults = trimmed
    ? index.filter((item) => item.room
      ? matches(trimmed, item.name, item.label, ...roomSearchHaystack(item.room))
      : matches(trimmed, item.name, item.label)).slice(0, 12)
    : []

  useEffect(() => {
    if (trimmed.length < 3) { setExternal([]); setGeoError(''); setGeoSearching(false); return undefined }
    setGeoSearching(true)
    const controller = new AbortController()
    const timer = setTimeout(() => {
      searchExternalPlaces(trimmed, campus.bounds, { signal: controller.signal })
        .then((rows) => { setExternal(rows); setGeoError('') })
        .catch((error) => {
          if (error?.name !== 'AbortError') setGeoError('Nearby-place search is unavailable right now.')
        })
        .finally(() => setGeoSearching(false))
    }, 450)
    return () => { clearTimeout(timer); controller.abort() }
  }, [trimmed, campus.bounds])

  const canvasSize = useMemo(() => ({
    width: campus.canvas_width || 800, height: campus.canvas_height || 600,
  }), [campus])

  // Dismiss the search dropdown on outside tap / Escape (mobile bottom-sheet included).
  useEffect(() => {
    if (!searchOpen) return undefined
    const onPointer = (event) => {
      if (searchBox.current && !searchBox.current.contains(event.target)) setSearchOpen(false)
    }
    const onKey = (event) => { if (event.key === 'Escape') setSearchOpen(false) }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [searchOpen])

  const toCanvas = useCallback((lat, lng) => {
    if (!campus.bounds || !Number.isFinite(lat) || !Number.isFinite(lng)) return null
    return gpsToCanvas(lat, lng, canvasSize.width, canvasSize.height, {
      north: campus.bounds.max_lat, south: campus.bounds.min_lat,
      west: campus.bounds.min_lng, east: campus.bounds.max_lng,
    })
  }, [campus.bounds, canvasSize])

  const isOutside = useCallback((lat, lng) => {
    if (!campus.bounds) return false
    return lat < campus.bounds.min_lat || lat > campus.bounds.max_lat
      || lng < campus.bounds.min_lng || lng > campus.bounds.max_lng
  }, [campus.bounds])

  function open(building, level, space) {
    if (!building) return
    level = level ?? building.floors?.[0]
    if (space && space.id !== room?.id) trackView(token, space.id)
    /* Explicit drill-in always reveals floors + rooms; targeting alone does not. */
    setRoomsOpen(true)
    setSheetOpen(true)
    setSheetDown(false)
    setSelection({ blockId: building.id, floorId: level?.id, roomId: space?.id })
    setDestinationFor(building, level, space)
    setQuery('')
    setSearchOpen(false)
  }

  /* Building tap (card or map shape): make it the map target only — floors and
     rooms stay hidden until the visitor taps Show rooms on the map.
     Never touches the bottom sheet: it stays exactly where the visitor left it. */
  function targetBuilding(building) {
    if (!building) return
    setSelection({ blockId: building.id })
    setRoomsOpen(false)
    setDestinationFor(building)
    setQuery('')
    setSearchOpen(false)
  }

  function setDestinationFor(building, level, space) {
    const coords = building.coordinates
    if (!coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
      setDestination(null)
      return
    }
    const point = toCanvas(coords.latitude, coords.longitude)
    setDestination({
      kind: 'place',
      name: space?.name || building.name,
      subtitle: space ? `${building.name} · ${floorName(level)}` : (building.type || 'Campus place'),
      latitude: coords.latitude, longitude: coords.longitude,
      canvas: point, outside: isOutside(coords.latitude, coords.longitude),
      blockId: building.id, floorId: level?.id, roomId: space?.id,
    })
  }

  function chooseExternal(place) {
    const point = toCanvas(place.latitude, place.longitude)
    setDestination({
      kind: 'external', name: place.name, subtitle: place.subtitle,
      latitude: place.latitude, longitude: place.longitude,
      canvas: point, outside: isOutside(place.latitude, place.longitude),
    })
    setQuery('')
    setSearchOpen(false)
  }

  /* Save the spot on every change so a refresh restores it. */
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        blockId: selection.blockId ?? null,
        floorId: selection.floorId ?? null,
        roomId: selection.roomId ?? null,
        roomsOpen,
      }))
    } catch { /* private mode */ }
  }, [storageKey, selection, roomsOpen])

  /* One-time restore: rebuild the destination target from the saved selection
     once campus data is in (runs only on mount, never overrides live taps). */
  const restored = useRef(false)
  useEffect(() => {
    if (restored.current || destination) return
    restored.current = true
    if (selection.blockId == null) return
    const building = campus.blocks.find((entry) => String(entry.id) === String(selection.blockId))
    if (!building) { setSelection({}); setRoomsOpen(false); return }
    const level = building.floors.find((entry) => String(entry.id) === String(selection.floorId)) ?? null
    if (selection.floorId != null && !level) { setSelection({ blockId: building.id }); setRoomsOpen(false); return }
    const space = level?.rooms.find((entry) => String(entry.id) === String(selection.roomId)) ?? null
    if (selection.roomId != null && !space) { setSelection({ blockId: building.id, floorId: level?.id }); return }
    setDestinationFor(building, level, space)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campus])

  // Live guidance numbers: distance / bearing / ETA from the smoothed fix.
  const guidance = useMemo(() => {
    if (!destination) return null
    const from = live.position && !live.outside ? live.position : null
    if (!from) {
      return { distance: null, bearing: null, eta: '', turn: '', arrived: false }
    }
    const distance = haversineMeters(from, destination)
    const bearing = bearingDeg(from, destination)
    return {
      distance, bearing,
      eta: formatEta(distance),
      turn: turnHint(heading, bearing),
      arrived: distance != null && distance <= 25,
    }
  }, [destination, live.position, live.outside, heading])

  const targetMarker = destination?.canvas
    ? { x: destination.canvas.x, y: destination.canvas.y, outside: destination.outside, label: destination.name }
    : null
  const locationForMap = live.position && !live.outside ? live.position : null

  return (
    <main className="viewer-explore cm-enter">
      <div className="viewer-explore-main">
      {/* Floating top bar over a free map: back + search + live. Title lives in the panel. */}
      <div className="viewer-topbar">
        {block || floor || room ? (
          <button type="button" className="viewer-back-btn" aria-label="Back to campus site plan" title="Back to campus site plan"
            onClick={() => { setSelection({}); setRoomsOpen(false); setDestination(null) }}><span aria-hidden="true">←</span></button>
        ) : (
          <Link to="/" className="viewer-back-btn" aria-label="Back to all campuses"><span aria-hidden="true">←</span></Link>
        )}
        <div className="viewer-topsearch" ref={searchBox}>
          <Icon name="search" size={16} aria-hidden="true" />
          <input
            type="search" value={query} placeholder="Search building, room, or any address…"
            onChange={(event) => { setQuery(event.target.value); setSearchOpen(true) }}
            onFocus={() => setSearchOpen(true)}
            aria-expanded={searchOpen && trimmed.length > 0} aria-controls="viewer-search-results"
            role="combobox" aria-autocomplete="list" aria-label="Search places"
          />
          {query && <button type="button" className="viewer-topsearch-clear" onClick={() => setQuery('')} aria-label="Clear search">✕</button>}
          {searchOpen && trimmed.length > 0 && (
            <div className="viewer-search-results" id="viewer-search-results" role="listbox" aria-label="Search results">
              {localResults.length > 0 && <p className="viewer-search-group">On this campus</p>}
              {localResults.map((item) => (
                <button
                  key={`${item.block.id}/${item.floor?.id}/${item.room?.id}`} role="option" aria-selected="false"
                  onClick={() => open(item.block, item.floor, item.room)}
                >
                  <span><Icon name={item.room ? 'room' : 'building'} size={16} /></span>
                  <span>{item.name}<small>{item.label}</small></span>
                  <span aria-hidden="true">↗</span>
                </button>
              ))}
              {(geoSearching || external.length > 0 || geoError) && <p className="viewer-search-group">Nearby & anywhere</p>}
              {geoSearching && <p className="viewer-muted viewer-search-status"><span className="cm-spinner cm-spinner-sm" />Searching places…</p>}
              {geoError && <p className="viewer-muted viewer-search-status" role="alert">{geoError}</p>}
              {external.map((place) => (
                <button key={place.id} role="option" aria-selected="false" onClick={() => chooseExternal(place)}>
                  <span><Icon name="pin" size={16} /></span>
                  <span>{place.name}<small>{place.subtitle}</small></span>
                  <span aria-hidden="true">◎</span>
                </button>
              ))}
              {!geoSearching && !geoError && localResults.length === 0 && external.length === 0 && trimmed.length >= 3 && (
                <p className="viewer-muted viewer-search-status">No matches — try a building name or a full address.</p>
              )}
              {trimmed.length < 3 && localResults.length === 0 && (
                <p className="viewer-muted viewer-search-status">Keep typing — campus matches appear instantly, nearby places after 3 letters.</p>
              )}
            </div>
          )}
        </div>
        {campus.bounds && <button className="viewer-live-fab viewer-live-circle" onClick={live.tracking ? live.stop : live.start} disabled={live.starting} aria-pressed={live.tracking} title={live.tracking ? 'Stop live location' : 'Go live'} aria-label={live.starting ? 'Starting live location' : live.tracking ? 'Stop live location' : 'Go live'}>
          <span className="viewer-live-radar" aria-hidden="true"><Icon name="locate" size={16} /></span>
        </button>}
        <AskCampus token={token} onNavigate={(target) => {
          const building = campus.blocks.find((entry) => String(entry.id) === String(target?.blockId))
          if (!building) return
          const level = building.floors.find((entry) => String(entry.id) === String(target?.floorId)) ?? building.floors[0]
          const space = target?.roomId ? level?.rooms.find((entry) => String(entry.id) === String(target.roomId)) : null
          open(building, level, space)
        }} />
      </div>

      {/* Destination target — one clean bar, works for campus places and any typed location. */}
      {destination && (
        <div className="viewer-destination" role="status">
          <span className="viewer-destination-pin" aria-hidden="true"><Icon name="pin" size={18} /></span>
          <div className="viewer-destination-main">
            <strong>{destination.name}</strong>
            <span className="viewer-destination-meta">
              {destination.outside && <em className="viewer-chip-warn">Outside campus</em>}
              {guidance?.distance != null
                ? `${formatDistance(guidance.distance)}${guidance.bearing != null ? ` · ${cardinalOf(guidance.bearing)} ${guidance.bearing}°` : ''}${guidance.turn ? ` · ${guidance.turn}` : ''}`
                : live.tracking ? 'Waiting for GPS fix…' : 'Start live location for live distance'}
              {guidance?.arrived && <em className="viewer-chip-ok">You’ve arrived</em>}
            </span>
            <span className="viewer-destination-sub">{destination.subtitle}{guidance?.eta ? ` · ${guidance.eta}` : ''}</span>
          </div>
          {!live.tracking && campus.bounds && (
            <button className="viewer-button viewer-workspace-link" onClick={() => live.start()}>
              Guide me <Icon name="arrow" size={15} />
            </button>
          )}
          <button type="button" className="viewer-target-clear" onClick={() => setDestination(null)} aria-label="Clear target" title="Clear target"><span aria-hidden="true">✕</span></button>
        </div>
      )}

      {/* Hint when location is off — or the reason it failed, with a retry. */}
      {!live.tracking && !live.starting && campus.bounds && (!hintDismissed || live.message) && (
        <div className="viewer-hint" role="status">
          <span className="viewer-hint-icon" aria-hidden="true"><Icon name="locate" size={16} /></span>
          {live.message
            ? <p>{live.message}</p>
            : <p>Turn on <strong>Go live</strong> to see your dot on the map with live distance and walking guidance.</p>}
          <button type="button" className="viewer-hint-go" onClick={() => live.start()}>{live.message ? 'Retry' : 'Go live'}</button>
          {!live.message && (
            <button type="button" className="viewer-hint-dismiss" onClick={dismissHint} aria-label="Dismiss hint">✕</button>
          )}
        </div>
      )}

      {/* The map is the page: no tabs, no sidebars, no section bars. */}
      <section className="viewer-map-full" aria-label="Campus map">
            <CampusMap key={floor?.id ? `floor-${floor.id}` : 'campus'} campus={campus} floor={floor}
              viewKey={`shared:${token}:${floor?.id ?? 'site'}`}
              selectedId={floor ? room?.id : block?.id} location={locationForMap} heading={live.outside ? null : heading}
              target={floor ? null : targetMarker} follow={live.tracking && live.follow ? locationForMap : null}
              orientation={campus.orientation_deg ?? 0}
              onSelect={(entry) => {
                if (!entry) return
                if (floor) { open(block, floor, entry); return }
                /* Map shapes can carry their own copies — resolve the canonical
                   block first so panel selection, highlight and actions all line up. */
                const hit = campus.blocks.find((b) => String(b.id) === String(entry.id))
                if (hit || Array.isArray(entry.floors)) { targetBuilding(hit || entry); return }
                open(entry)
              }} />
            {block && (
          <div className="viewer-floor-float">
            <button type="button" className="viewer-chip-btn" onClick={() => { setSelection({}); setRoomsOpen(false); setDestination(null) }}>Campus</button>
            {roomsOpen && block.floors.length > 0 && (
              <label className="viewer-map-floorselect"><span className="sr-only">Choose floor</span>
                <select value={floor?.id || ''} onChange={(event) => { const next = block.floors.find((level) => String(level.id) === String(event.target.value)); if (next) { open(block, next); setSheetOpen(false); setSheetDown(true) } }} aria-label="Choose floor">
                  {block.floors.map((level) => <option key={level.id} value={level.id}>{floorName(level)}</option>)}
                </select>
              </label>
            )}
            {live.tracking && (
              <span className="viewer-chip-btn viewer-live-flag" title="Live location is on">
                <span className="viewer-live-dot" data-live aria-hidden="true" /> Live
              </span>
            )}
          </div>
        )}
        {block && !roomsOpen && !room && block.floors.length > 0 && (
          <button type="button" className="viewer-button viewer-workspace-link viewer-map-showrooms"
            onClick={() => { open(block, block.floors[0]); setSheetOpen(false); setSheetDown(true) }} aria-label={`Show rooms in ${block.name}`}>
            Show rooms <Icon name="arrow" size={15} />
          </button>
        )}
      </section>
      </div>

      {/* Places panel: bottom sheet on phones, floating side panel on desktop. */}
      <aside className="viewer-explore-panel" aria-label="Places on this campus" data-open={sheetOpen || undefined} data-down={sheetDown || undefined} data-dragging={dragging || undefined}>
        <button type="button" className="viewer-panel-handle" aria-expanded={sheetOpen} aria-label={sheetOpen ? 'Collapse places' : 'Expand places'}
          onPointerDown={onSheetDragStart} onPointerMove={onSheetDragMove} onPointerUp={endSheetDrag} onPointerCancel={endSheetDrag}
          onClick={() => { if (sheetDrag.current.moved) return; setSheetDown(false); setSheetOpen((value) => !value) }}>
          <span aria-hidden="true" />
        </button>
        <div className="viewer-panel-head" onPointerDown={onSheetDragStart} onPointerMove={onSheetDragMove} onPointerUp={endSheetDrag} onPointerCancel={endSheetDrag}>
          <div className="viewer-title-text"><h1>{campus.title}</h1>
            {campus.university !== campus.title && <p className="viewer-uni">{campus.university}</p>}</div>
          <span className="viewer-places-count" title="Mapped places on this campus" aria-label={`${index.length} mapped places`}>{index.length}</span>
        </div>
        <div className="viewer-panel-body" ref={panelBodyRef} style={dragH != null ? { maxHeight: `${Math.round(dragH)}px` } : undefined}>
        <div className="viewer-panel-scroll">
        {!trimmed ? (
          <>
            {block ? (
              <>
                {room ? (
                  <>
                    <RoomDetails key={room.id} room={room} onClose={() => open(block, floor)} />
                    {(() => {
                      const siblings = block.floors.flatMap((level) => (level.rooms || []).map((space) => ({ ...space, floor: level })))
                      if (!siblings.length) return null
                      return (
                        <>
                          <p className="viewer-places-eyebrow">Rooms in {block.name}</p>
                          <ul className="viewer-list viewer-places-list">
                            {siblings.map((entry) => {
                              const batches = [...new Set((entry.timetable || []).map((slot) => slot.batch).filter(Boolean))].slice(0, 2)
                              const staff = (entry.faculty || [])[0]?.name
                              const sub = staff || [floorName(entry.floor), entry.room_type, entry.branch, batches.join(' · ')].filter(Boolean).join(' · ')
                              return (
                                <li key={entry.id}>
                                  <button onClick={() => open(block, entry.floor, entry)} aria-current={room?.id === entry.id || undefined}>
                                    <span className="viewer-row-icon" aria-hidden="true"><Icon name="room" size={16} /></span>
                                    <span style={{ flex: '1 1 auto', minWidth: 0 }}>{entry.name}<small>{sub}</small></span>
                                    <span aria-hidden="true">↗</span>
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        </>
                      )
                    })()}
                  </>
                ) : floor ? (
                  <>
                    <ul className="viewer-list viewer-places-list">
                      {floor.rooms.map((entry) => {
                        const batches = [...new Set((entry.timetable || []).map((slot) => slot.batch).filter(Boolean))].slice(0, 2)
                        const staff = (entry.faculty || [])[0]?.name
                        const sub = staff || [entry.room_type || floorName(floor), entry.branch, batches.join(' · ')].filter(Boolean).join(' · ')
                        return (
                        <li key={entry.id}>
                          <button onClick={() => open(block, floor, entry)} aria-current={room?.id === entry.id || undefined}>
                            <span className="viewer-row-icon" aria-hidden="true"><Icon name="room" size={16} /></span>
                            <span style={{ flex: '1 1 auto', minWidth: 0 }}>{entry.name}<small>{sub}</small></span>
                            <span aria-hidden="true">↗</span>
                          </button>
                        </li>
                        )
                      })}
                    </ul>
                    {!floor.rooms.length && <p className="viewer-muted">No rooms are mapped on this floor.</p>}
                  </>
                ) : (
                  <>
                    {!block.floors.length && <p className="viewer-muted">No floors mapped in {block.name} yet.</p>}
                    {(() => {
                      const allRooms = block.floors.flatMap((level) => (level.rooms || []).map((space) => ({ ...space, floor: level })))
                      if (!block.floors.length || !allRooms.length) return null
                      return (
                        <>
                          <p className="viewer-places-eyebrow">Rooms in {block.name}</p>
                          <ul className="viewer-list viewer-places-list">
                            {allRooms.map((entry) => (
                              <li key={entry.id}>
                                <button onClick={() => open(block, entry.floor, entry)}>
                                  <span className="viewer-row-icon" aria-hidden="true"><Icon name="room" size={16} /></span>
                                  <span style={{ flex: '1 1 auto', minWidth: 0 }}>{entry.name}<small>{floorName(entry.floor)}{entry.branch ? ` · ${entry.branch}` : ''}</small></span>
                                  <span aria-hidden="true">↗</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </>
                      )
                    })()}
                  </>
                )}
              </>
            ) : (
              <>
                <p className="viewer-places-eyebrow">Buildings</p>
                <ul className="viewer-list">
                  {campus.blocks.map((entry) => {
                    const roomTotal = entry.floors.reduce((sum, level) => sum + (level.rooms?.length || 0), 0)
                    return (
                      <li key={entry.id}>
                        <button type="button" onClick={() => targetBuilding(entry)} aria-current={block?.id === entry.id || undefined}>
                          <span className="viewer-row-icon" aria-hidden="true"><Icon name="building" size={16} /></span>
                          <span style={{ flex: '1 1 auto', minWidth: 0 }}>{entry.name}<small>{entry.type ? `${entry.type} · ` : ''}{roomTotal} {roomTotal === 1 ? 'room' : 'rooms'}</small></span>
                          <span aria-hidden="true">↗</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                <ul className="viewer-list viewer-places-list">
                  {campus.blocks.flatMap((entry) => entry.floors.flatMap((level) => level.rooms.map((space) => ({ ...space, block: entry, floor: level })))).slice(0, 60).map((entry) => {
                    const staff = (entry.faculty || [])[0]?.name
                    const sub = staff ? `${entry.block.name} · ${staff}` : `${entry.block.name} · ${floorName(entry.floor)}${entry.branch ? ` · ${entry.branch}` : ''}`
                    return (
                    <li key={entry.id}>
                      <button onClick={() => open(entry.block, entry.floor, entry)}>
                        <span className="viewer-row-icon" aria-hidden="true"><Icon name="room" size={16} /></span>
                        <span style={{ flex: '1 1 auto', minWidth: 0 }}>{entry.name}<small>{sub}</small></span>
                        <span aria-hidden="true">↗</span>
                      </button>
                    </li>
                    )
                  })}
                </ul>
                {!campus.blocks.length && <p className="viewer-muted">This campus does not have any mapped places yet.</p>}
              </>
            )}
          </>
        ) : (
          <>
            <h2 className="viewer-places-title">Matches</h2>
            <ul className="viewer-list">
              {localResults.length === 0 && <li className="viewer-muted">No campus places match — pick a nearby result from search above to set it as target.</li>}
              {localResults.map((item) => (
                <li key={`${item.block.id}/${item.floor?.id}/${item.room?.id}`}>
                  <button onClick={() => open(item.block, item.floor, item.room)} aria-current={(item.room && room?.id === item.room.id) || undefined}>
                    <span className="viewer-row-icon" aria-hidden="true"><Icon name={item.room ? 'room' : 'building'} size={16} /></span>
                    <span style={{ flex: '1 1 auto', minWidth: 0 }}>{item.name}<small>{item.label}</small></span><span aria-hidden="true">↗</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        </div>
        </div>
      </aside>
    </main>
  )
}

function SharedCampus({ token }) {
  const { data, error, loading, retry } = usePublicData(`/public/${encodeURIComponent(token)}`, isMap)
  if (data) return <Campus campus={data} token={token} />
  return <main className="viewer-container viewer-campus">
    <Link to="/" className="viewer-back"><span aria-hidden="true">←</span><span className="viewer-back-label"> All campuses</span></Link>
    {loading && <CampusSkeleton />}
    {error && <DirectoryStatus error={error} retry={retry} />}
  </main>
}

export default function ViewerPage() {
  const { token } = useParams()
  return (
    <div className="viewer-shell">
      {!token && (
        <header className="viewer-header">
          <div className="viewer-header-inner">
            <Brand />
            <Link className="viewer-button viewer-workspace-link" to="/creator/projects"><span className="viewer-workspace-label">Creator workspace</span> <Icon name="external" size={15} /></Link>
          </div>
        </header>
      )}
      {token ? <SharedCampus key={token} token={token} /> : <Directory />}
    </div>
  )
}
