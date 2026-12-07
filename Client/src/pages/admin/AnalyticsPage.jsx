import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '@/components/layout/Brand'
import Dialog from '@/components/modals/Dialog'
import AdminCampusLayout from './AdminCampusLayout'
import AdminPageHeading from './AdminPageHeading'
import useAdminResource from './useAdminResource'
import { EmptyState, ErrorState } from './AdminStates'

const number = new Intl.NumberFormat('en-IN')
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const formatDay = (day) => {
  try { return date.format(new Date(day)) } catch { return String(day) }
}
const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)

/* Snap-strip dots like the landing How-it-works — one badge per card. */
function useSnapStrip(count) {
  const ref = useRef(null)
  const [active, setActive] = useState(0)
  const onScroll = useCallback(() => {
    const grid = ref.current
    const card = grid?.firstElementChild
    if (!grid || !card || !count) return
    const step = card.offsetWidth + 12
    if (step > 0) setActive(Math.min(count - 1, Math.max(0, Math.round(grid.scrollLeft / step))))
  }, [count])
  const go = useCallback((index) => {
    const grid = ref.current
    const card = grid?.firstElementChild
    if (!grid || !card) return
    grid.scrollTo({ left: index * (card.offsetWidth + 12), behavior: 'smooth' })
  }, [])
  useEffect(() => { setActive(0) }, [count])
  return { ref, active, onScroll, go }
}

function StripDots({ count, active, onGo, label }) {
  if (!count || count < 2) return null
  return (
    <div className="an-dots" role="tablist" aria-label={label}>
      {Array.from({ length: count }, (_, index) => (
        <button
          key={index} type="button" role="tab" aria-selected={active === index}
          aria-label={`Go to card ${index + 1}`} data-active={active === index || undefined}
          onClick={() => onGo(index)}
        />
      ))}
    </div>
  )
}

/* ---------- top stats (bare items — parent strip lays them in one row) ---------- */
function StatItems({ totals, campusCount, showCampuses }) {
  const stats = [
    { icon: 'people', label: 'Unique viewers', value: toNum(totals?.visitors), hint: 'Distinct browsers in this period' },
    { icon: 'eye', label: 'Map views', value: toNum(totals?.campus_views), hint: 'Includes repeat visits' },
  ]
  if (showCampuses) stats.push({ icon: 'map', label: 'Published campuses', value: toNum(campusCount), hint: 'Across the platform' })
  return <>{stats.map((s, index) => <div className="an-stat" key={s.label} style={{ '--i': index }}>
    <div className="an-stat-head"><span className="an-stat-icon" aria-hidden="true"><Icon name={s.icon} size={19} /></span><span className="an-stat-label">{s.label}</span></div>
    <div className="an-stat-value">{number.format(s.value)}</div>
    <span className="an-stat-hint">{s.hint}</span>
  </div>)}</>
}

/* ---------- traffic chart ---------- */
function TrafficPanel({ days }) {
  const [activeIndex, setActiveIndex] = useState(null)
  const [showDaily, setShowDaily] = useState(false)
  const fillId = useId()

  const clean = useMemo(() => (Array.isArray(days) ? days.filter((d) => d && d.date) : []), [days])
  const hasViews = clean.some((d) => toNum(d.campus_views) > 0)
  const max = Math.max(1, ...clean.map((d) => toNum(d.campus_views)))
  const totalViews = clean.reduce((s, d) => s + toNum(d.campus_views), 0)
  const totalVisitors = clean.reduce((s, d) => s + toNum(d.visitors), 0)

  const idx = activeIndex ?? clean.length - 1
  const selected = clean[idx]

  const x = (i) => (clean.length < 2 ? 400 : (i * 800) / (clean.length - 1))
  const y = (v) => 150 - (toNum(v) * 135) / max
  const line = (key) => clean.map((d, i) => `${x(i)},${y(d[key])}`).join(' ')
  const marks = clean.length ? [clean[0], clean[Math.floor(clean.length / 2)], clean[clean.length - 1]] : []

  const moveMarker = (event) => {
    if (event.pointerType === 'touch' || clean.length < 2) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    setActiveIndex(Math.round(ratio * (clean.length - 1)))
  }

  return <section className="an-card" aria-labelledby="traffic-title">
    <div className="an-card-head">
      <span className="an-card-icon" aria-hidden="true"><Icon name="chart" size={19} /></span>
      <div className="an-card-title"><h2 id="traffic-title">Daily campus traffic</h2><span>India Standard Time - hover the chart to inspect a day</span></div>
      <div className="an-card-actions">
        <span className="admin-count">{clean.length} days</span>
        <button type="button" className="cm-button cm-button-primary" disabled={!hasViews} onClick={() => setShowDaily(true)}><Icon name="eye" size={16} />Daily breakdown</button>
      </div>
    </div>

    {!clean.length
      ? <div className="an-state-pad"><EmptyState icon="chart" title="No traffic data yet" hint="No campus activity was recorded for these days. Try a longer reporting period once maps go live." /></div>
      : !hasViews
        ? <div className="an-state-pad"><EmptyState icon="eye" title="Quiet period - no visits" hint="Maps were not opened in the selected days. Check back after sharing the campus link with visitors." /></div>
        : selected && <>
          <div className="an-reading"><time dateTime={selected.date}>{formatDay(selected.date)}</time>
            <div className="an-legend"><span><strong>{number.format(toNum(selected.campus_views))}</strong> map views</span><span><strong>{number.format(toNum(selected.visitors))}</strong> unique viewers</span></div>
          </div>
          <div className="an-plot">
            <div className="an-axis" aria-hidden="true"><span>{number.format(max)}</span><span>0</span></div>
            <svg viewBox="0 0 800 160" preserveAspectRatio="none" aria-hidden="true" onPointerMove={moveMarker}>
              <defs><linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#768eff" stopOpacity=".28" /><stop offset="100%" stopColor="#768eff" stopOpacity=".025" /></linearGradient></defs>
              {[15, 60, 105, 150].map((yy) => <line key={yy} x1="0" x2="800" y1={yy} y2={yy} />)}
              <polygon points={`0,150 ${line('campus_views')} 800,150`} fill={`url(#${fillId})`} />
              <polyline points={line('campus_views')} className="an-line" />
              <polyline points={line('visitors')} className="an-line is-visitors" />
              <line className="an-guide" x1={x(idx)} x2={x(idx)} y1="10" y2="150" />
            </svg>
            <div className="an-dates">{marks.map((d) => <span key={d.date}>{formatDay(d.date)}</span>)}</div>
          </div>
          <label className="an-slider"><span>Explore dates</span><input type="range" min="0" max={clean.length - 1} value={idx} aria-valuetext={`${formatDay(selected.date)}, ${selected.campus_views} map views, ${selected.visitors} unique viewers`} onChange={(e) => setActiveIndex(Number(e.target.value))} /></label>
          <div className="an-foot">
            <div className="an-totals"><span><strong>{number.format(totalViews)}</strong> total views</span><span><strong>{number.format(totalVisitors)}</strong> total viewers</span></div>
            <button type="button" className="cm-button" onClick={() => setShowDaily(true)}>View daily numbers</button>
          </div>
        </>}

    {showDaily && hasViews && <Dialog title="Daily numbers" className="admin-daily-dialog" onClose={() => setShowDaily(false)}>
      <div className="admin-dialog-body">
        <p className="admin-dialog-sub">Day-by-day map views and unique viewers. Newest first.</p>
        <div className="admin-dialog-table"><div className="admin-scroll"><table className="admin-table">
          <thead><tr><th scope="col">Date</th><th scope="col" data-number>Map views</th><th scope="col" data-number>Unique viewers</th></tr></thead>
          <tbody>{[...clean].reverse().map((d) => <tr key={d.date}><th scope="row">{formatDay(d.date)}</th><td data-number>{number.format(toNum(d.campus_views))}</td><td data-number>{number.format(toNum(d.visitors))}</td></tr>)}</tbody>
        </table></div></div>
        <div className="admin-dialog-actions"><span className="admin-dialog-hint">{clean.length} days - {number.format(totalViews)} total views</span><button type="button" className="cm-button cm-button-primary" onClick={() => setShowDaily(false)}>Done</button></div>
      </div>
    </Dialog>}
  </section>
}

/* ---------- campus list ---------- */
function CampusListPanel({ campuses, days }) {
  const [search, setSearch] = useState('')
  const [active, setActive] = useState(null)
  const q = search.trim().toLowerCase()
  const list = Array.isArray(campuses) ? campuses : []
  const matches = list.filter((c) => `${c.title || ''} ${c.university || ''}`.toLowerCase().includes(q))
  const sorted = [...matches].sort((a, b) => toNum(b.campus_views) - toNum(a.campus_views))
  const totalViews = list.reduce((s, c) => s + toNum(c.campus_views), 0)

  return <section className="an-card an-fill" aria-labelledby="campus-traffic-title">
    <div className="an-card-head">
      <span className="an-card-icon" aria-hidden="true"><Icon name="map" size={19} /></span>
      <div className="an-card-title"><h2 id="campus-traffic-title">Top campuses</h2><span>{sorted.length ? `${sorted.length} ranked by map views` : 'Campus ranking'} - click a row for details</span></div>
      <span className="admin-count">{number.format(totalViews)} views</span>
    </div>
    <div className="an-search">
      <label className="an-search-field">
        <span className="an-search-icon" aria-hidden="true"><Icon name="search" size={15} /></span>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search campus or university..." aria-label="Find a campus" />
        {search && <button type="button" className="an-clear" onClick={() => setSearch('')} aria-label="Clear search">Clear</button>}
      </label>
    </div>
    {!list.length
      ? <div className="an-state-pad"><EmptyState icon="map" title="No published campuses yet" hint="Publish a campus map and visitor traffic will appear here automatically." /></div>
      : !sorted.length
        ? <div className="an-state-pad"><EmptyState icon="search" tone="search" title="No matching campuses" hint={`Nothing matches "${search.trim()}". Try a different name or university.`} action={<button type="button" className="cm-button" onClick={() => setSearch('')}>Clear search</button>} /></div>
        : <ol className="an-list">
          {sorted.map((campus, i) => <li key={campus.id} style={{ '--i': i }}>
            <button type="button" className="an-row" onClick={() => setActive(campus)}>
              <span className="an-rank" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="an-main"><span className="an-name">{campus.title || 'Untitled campus'}</span>{campus.university && <small>{campus.university}</small>}</span>
              <span className="an-metrics"><span><strong>{number.format(toNum(campus.campus_views))}</strong><small>views</small></span><span><strong>{number.format(toNum(campus.visitors))}</strong><small>viewers</small></span></span>
              <span className="an-go" aria-hidden="true"><Icon name="arrow" size={15} /></span>
            </button>
          </li>)}
        </ol>}
    {active && <Dialog title={active.title || 'Campus details'} className="admin-daily-dialog" onClose={() => setActive(null)}>
      <div className="admin-dialog-body">
        <p className="admin-dialog-sub">{active.university || 'Campus report preview'}</p>
        <div className="an-dialog-stats">
          <div><span>Map views</span><strong>{number.format(toNum(active.campus_views))}</strong></div>
          <div><span>Unique viewers</span><strong>{number.format(toNum(active.visitors))}</strong></div>
        </div>
        <div className="admin-dialog-actions">
          <button type="button" className="cm-button" onClick={() => setActive(null)}>Close</button>
          <Link className="cm-button cm-button-primary" to={`/admin/analytics/${active.id}?days=${days}`}>View full report</Link>
        </div>
      </div>
    </Dialog>}
  </section>
}

/* ---------- rooms ---------- */
function RoomListPanel({ rooms }) {
  const [active, setActive] = useState(null)
  const list = Array.isArray(rooms) ? rooms : []
  const sorted = [...list].sort((a, b) => toNum(b.views) - toNum(a.views)).slice(0, 8)
  return <section className="an-card an-fill" aria-label="Most visited rooms">
    <div className="an-card-head">
      <span className="an-card-icon" aria-hidden="true"><Icon name="pin" size={19} /></span>
      <div className="an-card-title"><h2>Most visited rooms</h2><span>{list.length ? `Top ${sorted.length} of ${list.length} rooms` : 'Ranked by opens'} - click a row for details</span></div>
      <span className="admin-count">{list.length} rooms</span>
    </div>
    {!sorted.length
      ? <div className="an-state-pad"><EmptyState icon="pin" title="No room visits yet" hint="Rooms appear here once visitors open them on the map during this period." /></div>
      : <ol className="an-list">
        {sorted.map((room, i) => <li key={room.id} style={{ '--i': i }}>
          <button type="button" className="an-row is-static" onClick={() => setActive({ ...room, rank: i + 1 })}>
            <span className="an-rank" data-top={i < 3 ? '' : undefined} aria-hidden="true">{i + 1}</span>
            <span className="an-main"><span className="an-name">{room.name || 'Unnamed room'}</span><small>{room.building || 'Building'} - {room.floor_number === 0 ? 'Ground floor' : `Floor ${room.floor_number ?? '-'}`}</small></span>
            <span className="an-metrics"><span><strong>{number.format(toNum(room.views))}</strong><small>opens</small></span><span><strong>{number.format(toNum(room.visitors))}</strong><small>viewers</small></span></span>
          </button>
        </li>)}
      </ol>}
    {active && <Dialog title={active.name || 'Room details'} className="admin-daily-dialog" onClose={() => setActive(null)}>
      <div className="admin-dialog-body">
        <p className="admin-dialog-sub">{active.building || 'Building'} - {active.floor_number === 0 ? 'Ground floor' : `Floor ${active.floor_number ?? '-'}`} - Rank #{active.rank}</p>
        <div className="an-dialog-stats">
          <div><span>Opens</span><strong>{number.format(toNum(active.views))}</strong></div>
          <div><span>Unique viewers</span><strong>{number.format(toNum(active.visitors))}</strong></div>
        </div>
        <div className="admin-dialog-actions"><span className="admin-dialog-hint">Room performance for the selected period</span><button type="button" className="cm-button cm-button-primary" onClick={() => setActive(null)}>Done</button></div>
      </div>
    </Dialog>}
  </section>
}

/* ---------- page ---------- */
export default function AnalyticsPage() {
  const [params, setParams] = useSearchParams()
  const { campusId } = useParams()
  const requestedDays = Number(params.get('days'))
  const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 30
  const query = new URLSearchParams({ days })
  if (campusId) query.set('campusId', campusId)
  const { data, error, loading, reload } = useAdminResource(`/admin/analytics?${query}`)
  const campuses = data?.campuses ?? []
  const campus = campusId ? campuses[0] : null
  const daily = data?.daily ?? []
  const popular = data?.popular_rooms ?? []
  const statCount = campusId ? 2 : 3
  const statsStrip = useSnapStrip(statCount)

  return <main className="admin-page admin-analytics">
    <div className="an-toprow">
      <AdminPageHeading
        title={campusId ? (campus?.title || 'Campus report') : 'Campus analytics'}
        icon="chart"
        description={campusId ? (campus?.university || 'Campus traffic and layout') : undefined}
        back={campusId && <Link className="admin-link" to={`/admin/analytics?days=${days}`}>Back to all campuses</Link>}>
        <div className="admin-filters"><label style={{ minWidth: 160 }}>Reporting period<select value={days} onChange={(e) => setParams({ days: e.target.value })}>
          {[7, 30, 90].map((r) => <option key={r} value={r}>Last {r} days</option>)}
        </select></label><button className="cm-button" type="button" disabled={loading} onClick={reload}><Icon name="reset" size={16} />Refresh</button></div>
      </AdminPageHeading>

      {!loading && !error && data && (!campusId || campus) && (
        <div className="an-stats-side">
          <div className="an-stats-row" ref={statsStrip.ref} onScroll={statsStrip.onScroll} role="group" aria-label="Traffic totals">
            <StatItems totals={data.totals} campusCount={data.campus_count} showCampuses={!campusId} />
          </div>
          <StripDots count={statCount} active={statsStrip.active} onGo={statsStrip.go} label="Traffic total cards" />
        </div>
      )}
      {loading && (
        <div className="an-stats-side" aria-hidden="true">
          <div className="an-stats-row">
            {Array.from({ length: statCount }).map((_, index) => <div key={index} className="an-stat is-skel" />)}
          </div>
        </div>
      )}
    </div>

    {loading && <div className="admin-skeleton-wrap" role="status" aria-label="Loading campus analytics">
      <div className="admin-skeleton-row" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div className="admin-skeleton" key={index}>
            <div className="admin-skeleton-line tall" />
            <div className="admin-skeleton-line short" />
          </div>
        ))}
      </div>
    </div>}

    {!loading && error && <ErrorState title="Could not load analytics" message={error} onRetry={reload} />}

    {!loading && !error && data && campusId && !campus && <div className="an-state-pad"><EmptyState icon="pin" tone="error" title="Campus report not found" hint="This report does not exist or the campus is no longer published." action={<Link className="cm-button cm-button-primary" to={`/admin/analytics?days=${days}`}>Back to all campuses</Link>} /></div>}

    {!loading && !error && data && (!campusId || campus) && <>
      {campusId
        ? <div className="an-grid is-detail">
          <TrafficPanel key={query.toString()} days={daily} />
          <section className="an-card"><div className="an-card-head"><span className="an-card-icon" aria-hidden="true"><Icon name="map" size={19} /></span><div className="an-card-title"><h2>Campus layout</h2><span>Live map preview for this campus</span></div></div><div className="an-pad"><AdminCampusLayout id={campusId} /></div></section>
          <RoomListPanel rooms={popular} />
        </div>
        : <div className="an-grid"><TrafficPanel key={days} days={daily} /><CampusListPanel campuses={campuses} days={days} /></div>}
    </>}
  </main>
}
