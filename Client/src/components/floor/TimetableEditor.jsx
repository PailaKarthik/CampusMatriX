import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { GhostButton, Input, PrimaryButton } from '@/components/ui'
import ColorSwatches from '@/components/editor/ColorSwatches'
import timetableApi from '@/api/timetableApi'
import {
  ALL_DAYS, PERIOD_COLORS, TIMETABLE_TEMPLATES,
  WEEK_DAYS, buildPeriodTimes, colorForSubject, shortTime,
} from '@/utils/timetable'

const slotKey = (day, start) => `${day}__${start}`

/* Batch tags: comma-stored, chip-edited. No dropdown — type + Enter to add,
   × or Backspace to remove. Stays a plain string for the API/search. */
const parseBatchTags = (value) => String(value || '').split(',')
  .map((tag) => tag.trim()).filter(Boolean)
const formatBatchTags = (tags) => tags.join(', ')

function BatchTags({ value, disabled, onChange }) {
  const [draft, setDraft] = useState('')
  const tags = parseBatchTags(value)
  function commit(raw) {
    const pieces = String(raw || '').split(',').map((tag) => tag.trim()).filter(Boolean)
    if (!pieces.length) { setDraft(''); return }
    const next = [...tags]
    for (const piece of pieces.slice(0, 8)) {
      if (next.length >= 8) break
      if (!next.some((tag) => tag.toLowerCase() === piece.toLowerCase())) next.push(piece.slice(0, 40))
    }
    const joined = formatBatchTags(next).slice(0, 100)
    setDraft('')
    onChange(formatBatchTags(parseBatchTags(joined)))
  }
  function removeTag(index) {
    onChange(formatBatchTags(tags.filter((_, i) => i !== index)))
  }
  return (
    <div className="tt-batch-tags">
      <span className="author-subtitle">Batch</span>
      <div className="tt-tag-row" role="list" aria-label="Batches for this period">
        {tags.map((tag, index) => (
          <span key={`${tag}-${index}`} className="tt-tag" role="listitem">
            {tag}
            <button type="button" onClick={() => removeTag(index)} disabled={disabled} aria-label={`Remove ${tag}`}>✕</button>
          </span>
        ))}
        <input className="tt-tag-input" value={draft} disabled={disabled}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); commit(draft) }
            else if (event.key === 'Backspace' && !draft && tags.length) { event.preventDefault(); removeTag(tags.length - 1) }
          }}
          onBlur={() => { if (draft.trim()) commit(draft) }}
          placeholder={tags.length ? 'Add more…' : 'Type batch + Enter'}
          aria-label="Add a batch" maxLength={40} />
      </div>
      <p className="tt-hint">e.g. E3, 2027 batch — Enter adds, ✕ removes.
        <span> Try: </span>
        {['E3', '2027 batch'].map((example) => (
          <button key={example} type="button" className="tt-example" disabled={disabled}
            onClick={() => commit(example)}>{example}</button>
        ))}
      </p>
    </div>
  )
}

function emptyGrid(periodTimes) {
  const grid = {}
  for (const day of WEEK_DAYS) {
    for (const period of periodTimes) {
      grid[slotKey(day, period.start)] = { subject: '', lecturer: '', batch: '', color: '', notes: '' }
    }
  }
  return grid
}

export default function TimetableEditor({ roomId, roomName }) {
  const [open, setOpen] = useState(false)
  const [templateId, setTemplateId] = useState('six')
  const [periods, setPeriods] = useState(6)
  const [start, setStart] = useState('09:00')
  const [duration, setDuration] = useState(60)
  const [grid, setGrid] = useState({})
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState(null) // { day, start, end }
  const [dirty, setDirty] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const template = TIMETABLE_TEMPLATES.find((t) => t.id === templateId) || TIMETABLE_TEMPLATES[0]

  const periodTimes = useMemo(() => {
    if (templateId !== 'custom') {
      return buildPeriodTimes({ periods: template.periods, start: template.start, duration: template.duration, breaks: template.breaks })
    }
    return buildPeriodTimes({ periods, start, duration, breaks: [] })
  }, [templateId, template, periods, start, duration])

  // Load the grid from the server (also reused after save/clear so the UI
  // always reflects what is really stored — never a stale local guess).
  async function loadGrid() {
    setLoaded(false); setError('')
    const res = await timetableApi.listByRoom(roomId)
    if (!res.success) { setError(res.error || 'Could not load timetable'); setLoaded(true); return false }
    const next = emptyGrid(periodTimes)
    for (const slot of res.data || []) {
      const key = slotKey(slot.day, String(slot.start_time).slice(0, 5))
      next[key] = {
        id: slot.id, subject: slot.subject || '', lecturer: slot.lecturer || '', batch: slot.batch || '',
        color: slot.color || '', notes: slot.notes || '', end: String(slot.end_time).slice(0, 5),
      }
    }
    setGrid(next); setLoaded(true)
    return true
  }

  // Load existing grid once per room.
  useEffect(() => {
    let active = true
    setStatus(''); setDirty(false); setConfirmClear(false); setConfirmDiscard(false)
    loadGrid().then(() => { if (!active) return })
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId])

  // Lock background scroll + close on Escape while the dialog is open.
  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event) => { if (event.key === 'Escape') requestClose() }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function requestClose() {
    if (dirty) { setConfirmDiscard(true); return }
    setOpen(false); setEditing(null); setError(''); setConfirmClear(false); setConfirmDiscard(false)
  }

  function applyTemplate(id) {
    // Remap filled cells by day + period position so switching templates
    // never orphans subjects under old start-time keys.
    const next = TIMETABLE_TEMPLATES.find((t) => t.id === id)
    const nextTimes = next && next.id !== 'custom'
      ? buildPeriodTimes({ periods: next.periods, start: next.start, duration: next.duration, breaks: next.breaks })
      : buildPeriodTimes({ periods, start, duration, breaks: [] })
    setGrid((current) => {
      const remapped = emptyGrid(nextTimes)
      for (const day of WEEK_DAYS) {
        const filled = periodTimes
          .map((p) => current[slotKey(day, p.start)])
          .filter((cell) => cell?.subject?.trim())
        filled.forEach((cell, i) => {
          if (i < nextTimes.length) remapped[slotKey(day, nextTimes[i].start)] = { ...cell, end: nextTimes[i].end }
        })
      }
      // Preserve Sunday legacy cells verbatim (they save against the same columns).
      for (const key of Object.keys(current)) {
        if (key.startsWith('Sunday__')) remapped[key] = current[key]
      }
      return remapped
    })
    setDirty(true)
    setTemplateId(id)
    if (next && next.id !== 'custom') {
      setPeriods(next.periods); setStart(next.start); setDuration(next.duration)
    }
  }

  function setCell(day, period, patch) {
    const key = slotKey(day, period.start)
    setDirty(true)
    setGrid((current) => {
      const cell = current[key] || { subject: '', lecturer: '', batch: '', color: '', notes: '' }
      return { ...current, [key]: { ...cell, ...patch, end: period.end } }
    })
  }

  function clearCell(day, period) {
    const key = slotKey(day, period.start)
    setDirty(true)
    setGrid((current) => ({ ...current, [key]: { subject: '', lecturer: '', batch: '', color: '', notes: '' } }))
  }

  const filledCount = useMemo(() => Object.values(grid).filter((c) => c?.subject?.trim()).length, [grid])

  function overlaps() {
    for (const day of ALL_DAYS) {
      const entries = periodTimes
        .map((p) => ({ ...p, cell: grid[slotKey(day, p.start)] }))
        .filter((e) => e.cell?.subject?.trim())
        .sort((a, b) => (a.start < b.start ? -1 : 1))
      for (let i = 1; i < entries.length; i += 1) {
        if (entries[i].start < entries[i - 1].end) return `${day}: "${entries[i].cell.subject}" overlaps ${entries[i - 1].start}–${entries[i - 1].end}`
      }
    }
    return ''
  }

  async function save() {
    const clash = overlaps()
    if (clash) { setError(`Overlapping periods: ${clash}`); return }
    const slots = []
    for (const day of [...WEEK_DAYS, 'Sunday']) {
      for (const period of periodTimes) {
        const cell = grid[slotKey(day, period.start)]
        if (!cell?.subject?.trim()) continue
        slots.push({
          day, start_time: period.start, end_time: cell.end || period.end,
          subject: cell.subject.trim().slice(0, 255),
          lecturer: cell.lecturer?.trim().slice(0, 255) || null,
          batch: cell.batch?.trim().slice(0, 100) || null,
          color: cell.color || colorForSubject(cell.subject, slots.length),
          notes: cell.notes?.trim().slice(0, 2000) || null,
        })
      }
    }
    // Also keep any Sunday legacy slots that have no matching period column.
    setBusy(true); setSaving(true); setError(''); setStatus('')
    const res = await timetableApi.replaceRoom(roomId, slots)
    setSaving(false); setBusy(false)
    if (!res.success) { setError(res.error || 'Could not save timetable'); return }
    setDirty(false)
    await loadGrid()
    setStatus(`Saved ${slots.length} ${slots.length === 1 ? 'period' : 'periods'} for ${roomName || 'this room'}`)
  }

  // Two-tap clear (no blocking confirm popup): first tap arms, second tap wipes.
  // Reloads from the server afterwards so the UI always shows stored truth.
  async function clearAll() {
    if (!confirmClear) {
      setConfirmClear(true)
      setStatus('Tap Clear again to wipe the whole week')
      setTimeout(() => setConfirmClear(false), 4000)
      return
    }
    setConfirmClear(false)
    setBusy(true); setError(''); setStatus('')
    let res = await timetableApi.replaceRoom(roomId, [])
    // Older servers without POST /timetables/bulk answer 404 — fall back to
    // deleting each stored period individually so Clear never dead-ends.
    if (!res.success && res.status === 404) {
      const list = await timetableApi.listByRoom(roomId)
      if (list.success) {
        let failed = ''
        for (const slot of list.data || []) {
          const gone = await timetableApi.remove(slot.id)
          if (!gone.success) { failed = gone.error || 'Could not clear timetable'; break }
        }
        res = failed ? { success: false, error: failed } : { success: true }
      }
    }
    setBusy(false)
    if (!res.success) { setError(res.error || 'Could not clear timetable'); return }
    setDirty(false); setEditing(null)
    const ok = await loadGrid()
    setStatus(ok ? 'Timetable cleared' : 'Cleared on the server — reload to confirm')
  }

  const activeCell = editing ? grid[slotKey(editing.day, editing.start)] : null

  return (
    <>
      <div className="tt-launch">
        <GhostButton size="sm" disabled={busy} onClick={() => { setError(''); setConfirmClear(false); setConfirmDiscard(false); setOpen(true) }}>
          {filledCount > 0 ? `Edit timetable · ${filledCount} ${filledCount === 1 ? 'period' : 'periods'}` : 'Add timetable'}
        </GhostButton>
        {status && <span role="status" className="text-emerald-300 tt-note">{status}</span>}
      </div>
      {open && typeof document !== 'undefined' && createPortal(
        <div className="tt-modal-backdrop" onClick={requestClose}>
          <div className="tt-modal-dialog" role="dialog" aria-modal="true" aria-label={`Timetable for ${roomName || 'room'}`}
            onClick={(event) => event.stopPropagation()}>
            <div className="tt-modal-head">
              <div><strong>{roomName || 'Timetable'}</strong></div>
              <button type="button" className="tt-modal-close" onClick={requestClose} aria-label="Close timetable">✕</button>
            </div>
            <section className="author-fields tt-editor" aria-label="Weekly timetable grid">
              <div className="tt-editor-head">
                <h2 className="text-lg">Mon–Sat</h2>
                <span className="author-layers-count">{filledCount} {filledCount === 1 ? 'period' : 'periods'}</span>
              </div>
      {error && <p role="alert" className="text-red-300 tt-note">{error}</p>}
      {status && <p role="status" className="text-emerald-300 tt-note">{status}</p>}
      {!loaded && <p role="status" className="tt-note">Loading…</p>}

      <div className="tt-templates" role="group" aria-label="Timetable template">
        {TIMETABLE_TEMPLATES.map((t) => (
          <button key={t.id} type="button" className="tt-template" data-active={templateId === t.id || undefined}
            onClick={() => applyTemplate(t.id)} disabled={busy}>
            {t.name}
          </button>
        ))}
      </div>

      {templateId === 'custom' && (
        <div className="author-field-pair">
          <label className="author-select">Periods
            <select value={periods} onChange={(e) => setPeriods(Number(e.target.value))} disabled={busy}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <div className="author-field-pair">
            <Input label="Day start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            <Input label="Mins" type="number" min="15" max="240" step="5" value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
          </div>
        </div>
      )}

      <div className="tt-grid-wrap" role="region" aria-label="Period grid" tabIndex={0}>
        <table className="tt-grid">
          <thead>
            <tr>
              <th scope="col">Day</th>
              {periodTimes.map((p) => <th key={p.start} scope="col">{shortTime(p.start)}–{shortTime(p.end)}</th>)}
            </tr>
          </thead>
          <tbody>
            {WEEK_DAYS.map((day) => (
              <tr key={day}>
                <th scope="row">{day.slice(0, 3)}</th>
                {periodTimes.map((period) => {
                  const cell = grid[slotKey(day, period.start)]
                  const filled = !!cell?.subject?.trim()
                  return (
                    <td key={period.start}>
                      <button type="button" className="tt-cell" data-filled={filled || undefined}
                        style={filled ? { borderColor: cell.color || colorForSubject(cell.subject), background: `${cell.color || colorForSubject(cell.subject)}22` } : undefined}
                        onClick={() => setEditing({ day, start: period.start, end: cell?.end || period.end })}
                        title={filled ? `${cell.subject} · ${cell.lecturer || 'no lecturer'} · ${cell.batch || 'no batch'}` : `Add ${day} ${period.start}`} disabled={busy}>
                        {filled ? <><strong>{cell.subject}</strong><small>{[cell.batch, shortTime(period.start)].filter(Boolean).join(' · ')}</small></> : <span aria-hidden="true">+</span>}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="tt-actions">
        <PrimaryButton onClick={save} disabled={busy || !loaded} size="sm">{saving ? 'Saving…' : 'Save'}</PrimaryButton>
        <GhostButton onClick={clearAll} disabled={busy || !loaded || filledCount === 0} size="sm" color="red">
          {busy ? 'Clearing…' : confirmClear ? 'Tap again to clear' : 'Clear'}
        </GhostButton>
      </div>
      {confirmDiscard && (
        <div className="tt-discard" role="alert">
          <span>Discard unsaved changes?</span>
          <div className="tt-dialog-actions">
            <GhostButton size="sm" color="red" onClick={() => { setOpen(false); setEditing(null); setError(''); setDirty(false); setConfirmClear(false); setConfirmDiscard(false) }}>Discard</GhostButton>
            <PrimaryButton size="sm" onClick={() => setConfirmDiscard(false)}>Keep editing</PrimaryButton>
          </div>
        </div>
      )}

      {editing && (
        <form className="tt-dialog" onSubmit={(e) => { e.preventDefault(); setEditing(null) }}>
          <h3>{editing.day} · {shortTime(editing.start)}–{shortTime(activeCell?.end || editing.end)}</h3>
          <Input label="Subject *" maxLength={255} value={activeCell?.subject || ''}
            onChange={(e) => setCell(editing.day, { start: editing.start, end: editing.end }, { subject: e.target.value })} required autoFocus />
          <div className="author-field-pair">
            <Input label="Lecturer" maxLength={255} value={activeCell?.lecturer || ''}
              onChange={(e) => setCell(editing.day, { start: editing.start, end: editing.end }, { lecturer: e.target.value })} placeholder="Dr. A. Sharma" />
            <BatchTags value={activeCell?.batch || ''} disabled={busy}
              onChange={(batch) => setCell(editing.day, { start: editing.start, end: editing.end }, { batch })} />
          </div>
          <label className="author-select">Period color
            <span className="tt-colors">
              {PERIOD_COLORS.map((color) => (
                <button key={color} type="button" className="place-color" data-active={(activeCell?.color || colorForSubject(activeCell?.subject)) === color || undefined}
                  style={{ '--swatch': color }} aria-label={`Use ${color}`}
                  onClick={() => setCell(editing.day, { start: editing.start, end: editing.end }, { color })} />
              ))}
              <ColorSwatches value={activeCell?.color || colorForSubject(activeCell?.subject)} label="Custom period color"
                onChange={(color) => setCell(editing.day, { start: editing.start, end: editing.end }, { color })} />
            </span>
          </label>
          <Input label="Notes" maxLength={2000} value={activeCell?.notes || ''}
            onChange={(e) => setCell(editing.day, { start: editing.start, end: editing.end }, { notes: e.target.value })} placeholder="Lab, tutorial, venue note…" />
          <div className="tt-dialog-actions">
            <PrimaryButton type="submit" size="sm">Done</PrimaryButton>
            <GhostButton size="sm" onClick={() => setEditing(null)}>Close</GhostButton>
            {activeCell?.subject?.trim() && (
              <GhostButton size="sm" color="red" onClick={() => { clearCell(editing.day, { start: editing.start }); setEditing(null) }}>Clear period</GhostButton>
            )}
          </div>
        </form>
      )}
            </section>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
