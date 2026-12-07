import { useEffect, useId, useRef } from 'react'

export default function Dialog({ title, onClose, busy = false, className = '', children }) {
  const dialog = useRef(null)
  const titleId = useId()
  const initial = String(title || 'A').trim().charAt(0).toUpperCase()

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    try {
      if (!element.open) element.showModal()
    } catch {
      try { element.setAttribute('open', '') } catch { /* noop */ }
    }
    return () => { try { if (element.open) element.close() } catch { /* noop */ } }
  }, [])

  return (
    <dialog ref={dialog} className={`cm-dialog ${className}`} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <div className="cm-dialog-frame">
        <header>
          <div className="cm-dialog-title">
            <span className="cm-dialog-icon" aria-hidden="true">{initial}</span>
            <span className="cm-dialog-heading">
              <h2 id={titleId}>{title}</h2>
              <small>Campus Matrix</small>
            </span>
          </div>
          <button className="cm-dialog-close" type="button" aria-label="Close dialog" onClick={onClose} disabled={busy}>
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2 2l11 11M13 2L2 13" /></svg>
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
