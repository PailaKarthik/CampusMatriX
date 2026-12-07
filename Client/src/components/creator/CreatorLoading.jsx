import './creator-loading.css'

export function CreatorOrbit({ size = 'md', label = 'Loading' }) {
  return <span className="creator-orbit" data-size={size} role="img" aria-label={label} />
}

export function CreatorDots() {
  return (
    <span className="creator-dots" aria-hidden="true"><i /><i /><i /></span>
  )
}

function LayerRows({ count = 5 }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div className="creator-sk-row" key={index}>
          <span className="creator-sk-icon" />
          <span className="creator-sk-stack">
            <span className="creator-sk-line short" />
            <span className="creator-sk-line" />
          </span>
        </div>
      ))}
    </>
  )
}

/** Project grid loader — the matrix wave holds the layout while projects arrive. */
export function DashboardSkeleton({ cards = 6, label = 'Loading campus projects' }) {
  return (
    <div className="creator-sk-grid" role="status" aria-label={label}>
      <span className="sr-only">{label}…</span>
      {Array.from({ length: cards }, (_, index) => (
        <div className="creator-sk-card" key={index} aria-hidden="true">
          <div className="creator-sk-preview" />
          <div className="creator-sk-body">
            <span className="creator-sk-line short" />
            <span className="creator-sk-line" />
          </div>
          <div className="creator-sk-actions">
            <span className="creator-sk-btn" />
            <span className="creator-sk-btn" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Full site-plan workbench loader: the wave spreads while the sheet prepares. */
export function EditorSkeleton({ label = 'Loading campus editor' }) {
  return (
    <div className="creator-sk-workbench" role="status" aria-label={label}>
      <div className="creator-sk-panel creator-sk" aria-hidden="true"><LayerRows count={5} /></div>
      <div className="creator-sk-canvas" aria-hidden="true"><div className="creator-sk-canvas-inner">
        <span className="creator-sk-line tall creator-sk" style={{ width: 'min(320px, 70%)' }} />
        <span className="creator-sk-line creator-sk" style={{ width: 'min(220px, 50%)' }} />
      </div></div>
      <div className="creator-sk-panel creator-sk" aria-hidden="true"><LayerRows count={4} /></div>
    </div>
  )
}

/** Floor workbench loader. */
export function FloorSkeleton({ label = 'Loading floors' }) {
  return (
    <div className="creator-sk-workbench" data-cols="2" role="status" aria-label={label}>
      <div className="creator-sk-panel creator-sk" aria-hidden="true"><LayerRows count={4} /></div>
      <div className="creator-sk-canvas" aria-hidden="true"><div className="creator-sk-canvas-inner">
        <span className="creator-sk-line tall creator-sk" style={{ width: 'min(280px, 70%)' }} />
        <span className="creator-sk-line creator-sk" style={{ width: 'min(200px, 50%)' }} />
      </div></div>
    </div>
  )
}

/** Inline room-loading state for the floor canvas empty panel. */
export function RoomsLoading({ label = 'Loading rooms' }) {
  return (
    <span className="creator-mini" role="status" aria-label={label}>
      <CreatorOrbit size="sm" label={label} />
      <strong>{label}</strong>
      <CreatorDots />
    </span>
  )
}

/** Compact inline gate state for access checks — same mini loader used elsewhere, no box. */
export function AccessGate({ title = 'Checking creator access', message = 'Talking to the campus service…' }) {
  return (
    <span className="creator-mini" role="status" aria-label={title}>
      <CreatorOrbit size="sm" label={title} />
      <strong>{title}</strong>
      <span>{message}</span>
      <CreatorDots />
    </span>
  )
}
