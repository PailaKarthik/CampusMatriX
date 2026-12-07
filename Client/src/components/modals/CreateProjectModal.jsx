import { useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { projectApi } from '@/api'
import { canvasFromBounds } from '@/utils/campusSetup'
import Dialog from './Dialog'
import SatellitePicker from '@/components/editor/SatellitePicker'
import './CreateCampus.css'

export default function CreateProjectModal({ isOpen, onClose, onSuccess }) {
  const university = useSelector((state) => state.auth.user?.college) || ''
  const [draft, setDraft] = useState({ title: '', university })
  const [bounds, setBounds] = useState({ top_left_lat: '', top_left_lng: '', bottom_right_lat: '', bottom_right_lng: '' })
  const [bearing, setBearing] = useState(0)
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  function change({ target }) {
    setDraft((current) => ({ ...current, [target.name]: target.value }))
    setError('')
  }

  function applyBounds(next) {
    setBounds(next)
    setError('')
  }

  const namesReady = draft.title.trim() !== '' && draft.university.trim() !== ''
  const tlSet = bounds.top_left_lat !== '' && bounds.top_left_lat != null
  const brSet = bounds.bottom_right_lat !== '' && bounds.bottom_right_lat != null
  const boundsReady = tlSet && brSet
  const canCreate = namesReady && boundsReady && !busy

  async function submit(event) {
    event?.preventDefault()
    if (submitting.current) return
    const title = draft.title.trim()
    const universityName = draft.university.trim()
    if (!namesReady) {
      setError('Add a campus name and university to continue.')
      setStep(1)
      return
    }
    if (!boundsReady) {
      setError('Frame your campus on the map — mark both corners.')
      setStep(2)
      return
    }
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      const sized = canvasFromBounds(bounds)
      const result = await projectApi.createProject({
        title,
        university: universityName,
        canvas_width: Number(sized.canvas_width) || 960,
        canvas_height: Number(sized.canvas_height) || 720,
        orientation_deg: Math.round((((Number(bearing) || 0) % 360) + 360) % 360),
        ...bounds,
      })
      if (!result.success || !result.data?.id) {
        setError(result.error || 'Could not create this campus. Try again.')
        return
      }
      onSuccess(result.data)
      onClose()
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  if (!isOpen) return null

  return (
    <Dialog title="Create campus" onClose={onClose} busy={busy} className="nc-dialog">
      <div className="nc">
        <div className="nc-stepper" aria-label="Progress">
          <button type="button" className={`nc-step${step === 1 ? ' is-active' : ''}${namesReady ? ' is-done' : ''}`} onClick={() => setStep(1)}>
            <span className="nc-step-num">{namesReady ? '✓' : '1'}</span>
            <span className="nc-step-label">Details</span>
          </button>
          <span className="nc-step-line" data-done={namesReady} />
          <button type="button" className={`nc-step${step === 2 ? ' is-active' : ''}${boundsReady ? ' is-done' : ''}`} onClick={() => namesReady && setStep(2)} disabled={!namesReady}>
            <span className="nc-step-num">{boundsReady ? '✓' : '2'}</span>
            <span className="nc-step-label">Location</span>
          </button>
        </div>

        {error && <p role="alert" className="nc-error">{error}</p>}

        {step === 1 ? (
          <form className="nc-body" onSubmit={(e) => { e.preventDefault(); if (namesReady) setStep(2); else setError('Add a campus name and university to continue.') }}>
            <div className="nc-field">
              <label htmlFor="nc-title">Campus name</label>
              <input id="nc-title" name="title" value={draft.title} onChange={change} placeholder="Main Campus" maxLength={255} disabled={busy} autoFocus />
            </div>
            <div className="nc-field">
              <label htmlFor="nc-uni">University</label>
              <input id="nc-uni" name="university" value={draft.university} onChange={change} placeholder="Anna University" maxLength={255} disabled={busy} />
            </div>
            <div className="nc-footer">
              <button type="button" className="nc-btn nc-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
              <button type="submit" className="nc-btn nc-btn-primary" disabled={!namesReady || busy}>
                Continue <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        ) : (
          <form className="nc-body" onSubmit={submit}>
            <div className="nc-map-intro">
              <div>
                <h3>Frame your campus</h3>
                <p>Search your campus, then mark the <strong>top-left</strong> and <strong>bottom-right</strong> corners.</p>
              </div>
              <button type="button" className="nc-link" disabled={busy} onClick={() => setStep(1)}>← Edit details</button>
            </div>

            <SatellitePicker value={bounds} onChange={applyBounds} disabled={busy} initialBearing={bearing} onBearingChange={setBearing} />

            <div className="nc-footer">
              <span className="nc-status" data-ready={boundsReady}>
                {boundsReady ? `Square ready · ${Math.round((((Number(bearing) || 0) % 360) + 360) % 360)}°` : 'Mark both corners to create.'}
              </span>
              <div className="nc-footer-actions">
                <button type="button" className="nc-btn nc-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
                <button type="submit" className="nc-btn nc-btn-primary" disabled={!canCreate}>
                  {busy ? 'Creating…' : 'Create campus'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  )
}
