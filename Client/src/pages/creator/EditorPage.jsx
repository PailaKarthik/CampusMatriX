import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { blockApi, projectApi } from '@/api'
import { GhostButton, PrimaryButton } from '@/components/ui'
import EditorPropertiesPanel from '@/components/editor/EditorPropertiesPanel'
import SatellitePicker from '@/components/editor/SatellitePicker'
import PublishModal from '@/components/modals/PublishModal'
import Dialog from '@/components/modals/Dialog'
import { canvasFromBounds, readBounds } from '@/utils/campusSetup'
import useLayoutSave from '@/hooks/useLayoutSave'
import useHistory from '@/hooks/useHistory'
import LayoutSaveStatus from '@/components/editor/LayoutSaveStatus'
import ActionToast from '@/components/editor/ActionToast'
import { EditorSkeleton } from '@/components/creator/CreatorLoading'
import ColorSwatches from '@/components/editor/ColorSwatches'
import { defaultPlaceColor } from '@/utils/placeColors'
import { Icon } from '@/components/layout/Brand'
import CampusMap from '../viewer/CampusMap'
import './authoring.css'

const shapeTools = [
  { id: 'select', label: 'Select & move', icon: 'locate' },
  { id: 'rectangle', label: 'Rectangle', glyph: '▭', type: 'building', width: 220, height: 140, color: '#4f74ff' },
  { id: 'circle', label: 'Circle', glyph: '◯', type: 'zone', width: 160, height: 160, color: '#d4a373' },
  { id: 'diamond', label: 'Diamond', glyph: '◇', type: 'zone', width: 170, height: 170, color: '#f59e0b' },
  { id: 'triangle', label: 'Triangle', glyph: '△', type: 'zone', width: 180, height: 160, color: '#22c55e' },
  { id: 'hexagon', label: 'Hexagon', glyph: '⬢', type: 'zone', width: 180, height: 170, color: '#8b5cf6' },
  { id: 'line', label: 'Road', glyph: '━', type: 'line', width: 220, height: 24, color: '#64748b' },
]

const layerIcon = { building: 'building', block: 'building', line: 'minus', zone: 'map', ground: 'map', path: 'arrow' }

function LayersPanel({ blocks, selectedId, onSelect, onDuplicate, busy }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const items = [...blocks]
    .filter((b) => !q || `${b.name} ${b.type}`.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <section className="author-panel author-layers" aria-label="Site plan layers">
      <div className="author-layers-head"><h2>Layers</h2><span className="author-layers-count">{blocks.length}</span></div>
      {blocks.length > 4 && <label className="author-layers-search">
        <Icon name="search" size={14} />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter layers" aria-label="Filter layers" />
      </label>}
      {items.length ? <ul className="author-layer-list">
        {items.map((entry) => {
          const active = entry.id === selectedId
          const rotation = Math.round(Number(entry.rotation ?? 0)) || 0
          return <li key={entry.id} className="author-layer-row">
            <button type="button" className="author-layer-select" aria-pressed={active} onClick={() => onSelect(entry.id)} title={`${entry.name} (${entry.type}) — select`}>
            <span className="author-layer-icon" aria-hidden="true"
              style={{ '--layer-color': entry.color || defaultPlaceColor(entry.shape, entry.type) }}><Icon name={layerIcon[entry.type] || 'map'} size={15} /></span>
            <span className="author-layer-main"><span className="author-layer-name">{entry.name}</span><small>{entry.type}{rotation ? ` · ${rotation}°` : ''} · {entry.width}×{entry.height}</small></span>
            {active && <span className="author-layer-active" aria-hidden="true" />}
          </button>
            <button type="button" className="author-layer-dupe" title={`Duplicate ${entry.name} with its floors and rooms`} aria-label={`Duplicate ${entry.name} with its floors and rooms`} disabled={busy} onClick={() => onDuplicate(entry)}>
              <Icon name="copy" size={14} />
            </button>
          </li>
        })}
      </ul> : <p className="author-subtitle">{blocks.length ? 'No layers match your filter.' : 'Nothing placed yet — draw or drop a component to create its layer.'}</p>}
    </section>
  )
}

const uniqueCopyName = (base, existing) => {
  const clean = String(base || 'Place').replace(/\s+copy(\s+\d+)?$/i, '').trim() || 'Place'
  const taken = new Set(existing.map((entry) => String(entry.name || '').toLowerCase()))
  let candidate = `${clean} copy`
  let n = 2
  while (taken.has(candidate.toLowerCase())) { candidate = `${clean} copy ${n}`; n += 1 }
  return candidate
}

function BoundsForm({ project, busy, onSave }) {
  const [values, setValues] = useState({
    top_left_lat: project.bounds?.top_left?.lat ?? project.top_left_lat ?? '',
    top_left_lng: project.bounds?.top_left?.lng ?? project.top_left_lng ?? '',
    bottom_right_lat: project.bounds?.bottom_right?.lat ?? project.bottom_right_lat ?? '',
    bottom_right_lng: project.bounds?.bottom_right?.lng ?? project.bottom_right_lng ?? '',
  })
  const [bearing, setBearing] = useState(() => Number(project.orientation_deg ?? project.bounds?.orientation_deg ?? 0) || 0)
  return (
    <form className="p-6 space-y-4" onSubmit={(event) => { event.preventDefault(); onSave({ ...values, ...canvasFromBounds(values), orientation_deg: Math.round((((Number(bearing) || 0) % 360) + 360) % 360) }) }}>
      <p>Search your campus on the satellite map. If you like, rotate to a comfortable angle, then mark the top-left and bottom-right corners. The rotation is saved with the square so the viewer opens in the same orientation.</p>
      <div className="author-bounds-figure" aria-hidden="true"><span>↖ Top-left corner</span><span>Bottom-right corner ↘</span></div>
      <SatellitePicker value={values} onChange={(next) => setValues((current) => ({ ...current, ...next }))} disabled={busy} initialBearing={bearing} onBearingChange={setBearing} />
      <div className="flex gap-2">
        <PrimaryButton type="submit" loading={busy}>Save square</PrimaryButton>
      </div>
    </form>
  )
}

function satelliteTileBounds(bounds) {
  if (bounds?.top_left?.lat == null || bounds?.bottom_right?.lat == null) return null
  // NOTE: the API returns NUMERIC columns as strings — coerce before validating.
  const north = Number(bounds.top_left.lat)
  const west = Number(bounds.top_left.lng)
  const south = Number(bounds.bottom_right.lat)
  const east = Number(bounds.bottom_right.lng)
  if (![north, west, south, east].every(Number.isFinite)) return null
  if (north - south < 0.00000001 || east - west < 0.00000001) return null
  return { top_left: { lat: north, lng: west }, bottom_right: { lat: south, lng: east } }
}

export default function EditorPage() {
  const { projectId } = useParams()
  return <Editor key={projectId} projectId={projectId} />
}

function Editor({ projectId }) {
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [blocks, setBlocks] = useState([])
  const [pendingPlace, setPendingPlace] = useState(null)
  const [selectedId, select] = useState(null)
  const [tool, setTool] = useState('select')
  // Custom color override; null means "use the active shape's major default".
  const [placeColor, setPlaceColor] = useState(null)
  const activePreset = shapeTools.find((entry) => entry.id === tool)
  const effectiveColor = placeColor || activePreset?.color || '#4f74ff'
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [actionLabel, setActionLabel] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [editingBounds, setEditingBounds] = useState(false)
  const [preview, setPreview] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const satKey = `cm:sat:${projectId}`
  const [showSat, setShowSat] = useState(() => {
    try {
      const raw = localStorage.getItem(`cm:sat:${projectId}`)
      if (raw) return JSON.parse(raw).show !== false
    } catch { /* fall through to default */ }
    return true
  })
  const [satOpacity, setSatOpacity] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(`cm:sat:${projectId}`) || 'null')?.opacity
      if (typeof stored === 'number' && stored >= 0.1 && stored <= 0.8) return stored
    } catch { /* fall through to default */ }
    return 0.45
  })
  useEffect(() => {
    try { localStorage.setItem(satKey, JSON.stringify({ show: showSat, opacity: satOpacity })) } catch { /* private mode */ }
  }, [satKey, showSat, satOpacity])
  const [attempt, setAttempt] = useState(0)
  const saving = useRef(false)
  const colorDropHint = useRef(false)
  function noteColorDrop(response) {
    if (response?.colorDropped || response?.rotationDropped) colorDropHint.current = true
  }
  const layout = useLayoutSave(blockApi.updateBlock, setBlocks)
  const history = useHistory()
  const unsettled = layout.pending || Boolean(layout.error)
  const blocksRef = useRef(blocks)
  blocksRef.current = blocks

  const geomKeys = ['x', 'y', 'width', 'height', 'rotation', 'curve']
  const geomOf = (entry) => ({ x: entry.x, y: entry.y, width: entry.width, height: entry.height, rotation: Number(entry.rotation ?? 0), curve: Number(entry.curve ?? 0) })

  function geometryChange(entry, updates) {
    const before = geomOf(entry)
    const after = { ...before, ...updates }
    if (geomKeys.every((key) => Number(before[key]) === Number(after[key]))) return
    layout.change(entry, updates)
    const id = entry.id
    const current = () => blocksRef.current.find((item) => item.id === id)
    history.push('Move / resize',
      () => { const target = current(); if (!target) return false; select(id); layout.change(target, before); return true },
      () => { const target = current(); if (!target) return false; select(id); layout.change(target, after); return true })
  }

  // Live recolor: the sheet updates the moment a swatch is picked — no
  // Save click needed. The same queued writer persists it, so refreshes
  // keep it, and undo steps back through picked colors.
  function liveColor(entry, color) {
    const next = color || null
    if (!entry || (entry.color || null) === next) return
    const id = entry.id
    const before = entry.color || null
    layout.change(entry, { color: next })
    history.push('Recolor place',
      () => { const target = blocksRef.current.find((item) => item.id === id); if (!target) return false; select(id); layout.change(target, { color: before }); return true },
      () => { const target = blocksRef.current.find((item) => item.id === id); if (!target) return false; select(id); layout.change(target, { color: next }); return true })
  }

  useEffect(() => {
    let active = true
    Promise.all([projectApi.getProjectById(projectId), projectApi.getProjectBlocks(projectId)]).then(([campus, entries]) => {
      if (!active) return
      if (campus.success && entries.success) {
        setProject(campus.data.data || campus.data)
        setBlocks(entries.data)
      } else setError(campus.error || entries.error || 'Could not load this campus')
      setLoading(false)
    })
    return () => { active = false }
  }, [projectId, attempt])

  const block = blocks.find((entry) => entry.id === selectedId)
  const canvasWidth = project?.canvas_width || 800
  const canvasHeight = project?.canvas_height || 600
  const hasBounds = project?.bounds?.top_left?.lat != null && project?.bounds?.bottom_right?.lng != null

  async function save(work, label) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    setActionLabel(label || 'Working…')
    setError('')
    setStatus('')
    try {
      await work()
      // Successes stay silent to keep the editor clean — only surface the
      // migration warning, without which colors/angles can't persist.
      setStatus(colorDropHint.current
        ? 'Saved — run `npm run db:init` in Server and restart it to enable colors.'
        : '')
      return true
    } catch (error) {
      setError(error.message)
      return false
    } finally {
      colorDropHint.current = false
      saving.current = false
      setBusy(false)
      setActionLabel('')
    }
  }

  async function saveBlock(entry, existing = false) {
    if (existing) {
      const prev = blocksRef.current.find((item) => item.id === entry.id)
      const before = prev ? { name: prev.name, shape: prev.shape, color: prev.color || null } : null
      const ok = await save(async () => {
        const response = await blockApi.updateBlock(entry.id, { name: entry.name, shape: entry.shape, color: entry.color || null })
        if (!response.success) throw new Error(response.error)
        setBlocks((current) => current.map((item) => item.id === entry.id ? { ...item, name: response.data.name, shape: response.data.shape, color: response.data.color ?? entry.color ?? null, rotation: Number(response.data.rotation ?? item.rotation ?? 0) } : item))
        if (before) {
          const after = { name: entry.name, shape: entry.shape, color: entry.color || null }
          const id = entry.id
          const applyName = (values) => save(async () => {
            const result = await blockApi.updateBlock(id, values)
            if (!result.success) throw new Error(result.error)
            setBlocks((current) => current.map((item) => item.id === id ? { ...item, name: result.data.name, shape: result.data.shape, color: result.data.color ?? values.color ?? null } : item))
            select(id)
            noteColorDrop(result)
          }, 'Saving place…')
          history.push('Rename place', () => applyName(before), () => applyName(after))
        }
        noteColorDrop(response)
      }, 'Saving place…')
      return ok
    }
    const width = Math.min(canvasWidth, Math.max(10, Math.round(Number(entry.width) || 10)))
    const height = Math.min(canvasHeight, Math.max(10, Math.round(Number(entry.height) || 10)))
    const payload = {
      ...entry, width, height,
      x: Math.max(0, Math.min(canvasWidth - width, Math.round(Number(entry.x) || 0))),
      y: Math.max(0, Math.min(canvasHeight - height, Math.round(Number(entry.y) || 0))),
      project_id: Number(projectId),
    }
    return save(async () => {
      setPendingPlace({ ...payload, id: -1 })
      const response = await blockApi.createBlock(payload).finally(() => setPendingPlace(null))
      if (!response.success) throw new Error(response.error)
      noteColorDrop(response)
      const saved = { ...payload, id: response.data.id, name: response.data.name, color: response.data.color || payload.color || null, rotation: Number(response.data.rotation ?? 0) }
      setBlocks((current) => [...current, saved])
      select(saved.id)
      let currentId = saved.id
      const data = { ...payload }
      history.push(`Add ${saved.name}`,
        () => save(async () => {
          const result = await blockApi.deleteBlock(currentId)
          if (!result.success) throw new Error(result.error)
          setBlocks((current) => current.filter((item) => item.id !== currentId))
          select((value) => (value === currentId ? null : value))
        }, 'Undoing…'),
        () => save(async () => {
          const result = await blockApi.createBlock(data)
          if (!result.success) throw new Error(result.error)
          currentId = result.data.id
          noteColorDrop(result)
          setBlocks((current) => [...current, { ...data, id: currentId, name: result.data.name, color: result.data.color || data.color || null, rotation: Number(result.data.rotation ?? 0) }])
          select(currentId)
        }, 'Redoing…'))
    }, 'Adding place…')
  }

  function removeBlock() {
    if (!block) return
    const target = { ...block }
    const data = { x: target.x, y: target.y, width: target.width, height: target.height, type: target.type, shape: target.shape, name: target.name, color: target.color ?? null, rotation: Number(target.rotation ?? 0), curve: Number(target.curve ?? 0), project_id: Number(projectId) }
    let currentId = target.id
    return save(async () => {
      const response = await blockApi.deleteBlock(currentId)
      if (!response.success) throw new Error(response.error)
      setBlocks((current) => current.filter((entry) => entry.id !== currentId))
      select(null)
      history.push(`Delete ${target.name}`,
        () => save(async () => {
          const result = await blockApi.createBlock(data)
          if (!result.success) throw new Error(result.error)
          currentId = result.data.id
          noteColorDrop(result)
          setBlocks((current) => [...current, { ...data, id: currentId, name: result.data.name, color: result.data.color || data.color || null, rotation: Number(result.data.rotation ?? 0) }])
          select(currentId)
        }, 'Restoring place…'),
        () => save(async () => {
          const result = await blockApi.deleteBlock(currentId)
          if (!result.success) throw new Error(result.error)
          setBlocks((current) => current.filter((entry) => entry.id !== currentId))
          select((value) => (value === currentId ? null : value))
        }, 'Deleting place…'))
    }, 'Deleting place…')
  }

  function duplicateBlock(source = block, offset = 24) {
    const origin = source || block
    if (!origin) return Promise.resolve(false)
    const width = Math.min(canvasWidth, Math.max(10, Math.round(Number(origin.width) || 10)))
    const height = Math.min(canvasHeight, Math.max(10, Math.round(Number(origin.height) || 10)))
    const x = Math.max(0, Math.min(canvasWidth - width, Math.round(Number(origin.x) || 0) + offset))
    const y = Math.max(0, Math.min(canvasHeight - height, Math.round(Number(origin.y) || 0) + offset))
    const copyName = uniqueCopyName(origin.name, blocks)
    const toState = (data) => ({
      x: data.position?.x ?? x, y: data.position?.y ?? y,
      width: data.dimensions?.width ?? width, height: data.dimensions?.height ?? height,
      type: data.type || origin.type || 'building',
      shape: data.shape || origin.shape || 'rectangle',
      name: data.name, color: data.color ?? null,
      rotation: Number(data.rotation ?? 0), curve: Number(data.curve ?? 0),
      project_id: Number(projectId), id: data.id,
    })
    return save(async () => {
      // One request: the server copies the shell, every floor and every
      // room inside a single transaction.
      const response = await blockApi.duplicateBlock(origin.id, { name: copyName, x, y })
      if (!response.success) throw new Error(response.error)
      noteColorDrop(response)
      const saved = toState(response.data)
      const counts = response.data.counts || { floors: 0, rooms: 0 }
      setBlocks((current) => [...current, saved])
      select(saved.id)
      const structure = `${counts.floors} floor${counts.floors === 1 ? '' : 's'}, ${counts.rooms} room${counts.rooms === 1 ? '' : 's'}`
      let currentId = saved.id
      history.push(`Duplicate ${origin.name} (${structure})`,
        () => save(async () => {
          const result = await blockApi.deleteBlock(currentId)
          if (!result.success) throw new Error(result.error)
          setBlocks((current) => current.filter((item) => item.id !== currentId))
          select((value) => (value === currentId ? null : value))
        }, 'Undoing…'),
        () => save(async () => {
          const result = await blockApi.duplicateBlock(origin.id, { name: saved.name, x: saved.x, y: saved.y })
          if (!result.success) throw new Error(result.error)
          currentId = result.data.id
          noteColorDrop(result)
          setBlocks((current) => [...current, toState(result.data)])
          select(currentId)
        }, 'Redoing…'))
    }, `Duplicating ${origin.name}…`)
  }

  const clipboard = useRef(null)

  useEffect(() => {
    function onKey(event) {
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return
      if (preview || busy) return
      const mod = event.ctrlKey || event.metaKey
      if (mod && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault()
        history.undo()
        return
      }
      if ((mod && event.key.toLowerCase() === 'y') || (mod && event.shiftKey && event.key.toLowerCase() === 'z')) {
        event.preventDefault()
        history.redo()
        return
      }
      if (mod && event.key.toLowerCase() === 'c' && block) {
        event.preventDefault()
        clipboard.current = { ...block }
        setStatus(`${block.name} copied — press Ctrl+V to paste`)
      } else if (mod && event.key.toLowerCase() === 'v' && clipboard.current) {
        event.preventDefault()
        duplicateBlock({ ...clipboard.current, x: Number(clipboard.current.x) + 24, y: Number(clipboard.current.y) + 24 }, 0)
      } else if ((mod && event.key.toLowerCase() === 'd') && block) {
        event.preventDefault()
        duplicateBlock()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview, busy, block, blocks, canvasWidth, canvasHeight])

  async function drawPlace(rectangle) {
    if (rectangle.line) {
      const lineCount = blocks.filter((item) => item.type === 'line').length
      const length = Math.max(14, Math.round(rectangle.length))
      const thick = 24
      const name = `Road ${lineCount + 1}`
      const x = Math.round(Math.max(0, Math.min(canvasWidth - length, rectangle.cx - length / 2)))
      const y = Math.round(Math.max(0, Math.min(canvasHeight - thick, rectangle.cy - thick / 2)))
      if (await saveBlock({ x, y, width: length, height: thick, type: 'line', shape: 'line', name, color: effectiveColor, rotation: rectangle.angle, curve: 0 })) {
        setTool('select')
      }
      return
    }
    const shape = shapeTools.some((entry) => entry.id === tool) && tool !== 'select' ? tool : 'rectangle'
    const preset = shapeTools.find((entry) => entry.id === shape)
    const type = preset?.type || 'building'
    const label = preset?.label || 'Place'
    if (await saveBlock({ ...rectangle, type, shape, color: effectiveColor, name: `${label} ${blocks.filter((item) => item.type === type && item.shape === shape).length + 1}` })) {
      setTool('select')
    }
  }

  function shapeDragStart(event, shapeId) {
    const preset = shapeTools.find((entry) => entry.id === shapeId)
    if (!preset || preset.id === 'select') return
    event.dataTransfer.effectAllowed = 'copy'
    event.dataTransfer.setData('application/json', JSON.stringify({
      type: 'component',
      data: { name: preset.label, type: preset.type, shape: preset.id, width: preset.width, height: preset.height, color: placeColor || preset.color || effectiveColor, rotation: 0, curve: 0 },
    }))
  }

  function openBuilding(entry) {
    navigate(`/creator/floor/${entry.id}?project=${encodeURIComponent(projectId)}`)
  }

  function publish() {
    if (!hasBounds) { setEditingBounds(true); setError('Pick your campus square on the satellite map before publishing.'); return }
    if (!blocks.length) { setError('Trace at least one place over the satellite square before publishing.'); return }
    setPublishing(true)
  }

  return (
    <main className="cm-editor studio-editor studio-full cm-enter">
      {busy && <div className="author-progress-bar" aria-hidden="true" />}
      <ActionToast working={busy} label={actionLabel} />
      <header className="studio-header studio-topbar">
        <div className="studio-title">
          <Link to="/creator/projects" className="studio-back" aria-label="Back to projects">←</Link>
          <h1>{project?.title || 'Campus editor'}</h1>
          {project?.university && <span className="studio-uni">{project.university}</span>}
        </div>
        {project && <div className="studio-actions">
          <LayoutSaveStatus layout={layout} busy={busy} />
          {project.public_token && <Link className="cm-button" to={`/view/${encodeURIComponent(project.public_token)}`} target="_blank" rel="noreferrer">View live <Icon name="external" size={16} /></Link>}
          <GhostButton onClick={() => { setPreview((value) => !value); setTool('select') }}>{preview ? 'Back to editing' : 'Preview layout'}</GhostButton>
          <PrimaryButton disabled={busy || unsettled} onClick={publish}>Publish map</PrimaryButton>
        </div>}
      </header>
      {loading && <EditorSkeleton />}
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-red-300">
        <p>{error}</p>
        {!project && <GhostButton onClick={() => { setError(''); setLoading(true); setAttempt((value) => value + 1) }}>Retry</GhostButton>}
      </div>}
      {status && <p role="status" className="text-emerald-300">{status}</p>}
      {project && <>
        {editingBounds && <Dialog title="Pick campus on satellite" onClose={() => setEditingBounds(false)} busy={busy}>
          {error && <p className="cm-notice mx-6 mt-4" role="alert">{error}</p>}
          <BoundsForm project={project} busy={busy}
          onSave={(values) => save(async () => {
            const bounds = readBounds(values)
            if (!bounds) throw new Error('Mark the top-left and bottom-right corners of your campus square.')
            const response = await projectApi.updateProjectBounds(projectId, bounds)
            if (!response.success) throw new Error(response.error)
            setProject((current) => ({ ...current, ...response.data }))
            setEditingBounds(false)
          }, 'Saving square…')} /></Dialog>}
        <div className={preview ? 'studio-preview' : 'studio-workbench'}>
          {!preview && <div className="studio-rail">
            <LayersPanel blocks={blocks} selectedId={selectedId} onSelect={select} onDuplicate={(entry) => duplicateBlock(entry)} busy={busy} />
          </div>
          }
          <section className="studio-canvas overflow-hidden rounded-lg border">
            <div className="author-canvas-header">
              <div className="author-canvas-title">
                <h2>{preview ? 'Layout preview' : 'Campus site plan'}</h2>
                <span className="author-canvas-meta">{hasBounds ? 'Live satellite · Google' : 'No square yet'} · {canvasWidth} × {canvasHeight}</span>
              </div>
              {tool !== 'select' && !preview && <p className="author-canvas-hintline">{tool === 'line' ? 'Drag to draw a road, release, then bend it with ◆' : 'Drag on the sheet to draw the footprint'}</p>}
              <div className="author-canvas-side">
                {!preview && <GhostButton size="sm" disabled={busy} onClick={() => { setError(''); setEditingBounds(true) }}
                  title={hasBounds ? 'Adjust the campus square on the satellite map' : 'Pick your campus square on the satellite map'}>Edit square</GhostButton>}
                {hasBounds && !preview && <div className="sat-switch" role="group" aria-label="Sheet background">
                  <button type="button" className="sat-switch-btn" aria-pressed={showSat}
                    title={showSat ? 'Hide the satellite background (plain white sheet)' : 'Show the satellite background under the sheet'}
                    onClick={() => setShowSat((value) => !value)}>
                    <span className="sat-switch-pill" data-on={showSat} aria-hidden="true" />
                    Satellite
                  </button>
                  {showSat && <label className="sat-fade" title="Satellite visibility">
                    Fade
                    <input type="range" min="10" max="80" value={Math.round(satOpacity * 100)} aria-label="Satellite opacity"
                      onChange={(event) => setSatOpacity(Number(event.target.value) / 100)} />
                  </label>}
                </div>}
              </div>
            </div>
            {!preview && <div className="author-toolbar" role="toolbar" aria-label="Shapes — click then draw, or drag onto the plan">
              <button type="button" title={history.canUndo ? `Undo ${history.undoLabel} (Ctrl+Z)` : 'Nothing to undo'} aria-label="Undo" disabled={busy || !history.canUndo} onClick={() => history.undo()}><Icon name="undo" size={17} /></button>
              <button type="button" title={history.canRedo ? `Redo ${history.redoLabel} (Ctrl+Y)` : 'Nothing to redo'} aria-label="Redo" disabled={busy || !history.canRedo} onClick={() => history.redo()}><Icon name="redo" size={17} /></button>
              <span className="author-toolbar-sep" aria-hidden="true" />
              {shapeTools.map((shape) => <button key={shape.id} type="button"
                title={shape.id === 'select' ? shape.label : `${shape.label} — click then draw, or drag onto the plan`}
                aria-label={shape.id === 'select' ? shape.label : `Draw ${shape.label}`}
                aria-pressed={tool === shape.id} disabled={busy} onClick={() => { setTool(shape.id); if (shape.color) setPlaceColor(shape.color) }}
                draggable={shape.id !== 'select' && !busy}
                onDragStart={(event) => shapeDragStart(event, shape.id)}>
                {shape.glyph
                  ? <span className="author-shape-glyph" aria-hidden="true">{shape.glyph}</span>
                  : <Icon name={shape.icon} size={17} />}
              </button>)}
              {tool !== 'select' && <ColorSwatches value={effectiveColor} onChange={setPlaceColor} disabled={busy} label="Shape color" />}
            </div>}
            <CampusMap authoring drawKind={tool === 'line' ? 'line' : 'box'} viewKey={`site:${projectId}`} campus={{
              canvas_width: canvasWidth,
              canvas_height: canvasHeight,
              blocks: (pendingPlace ? [...blocks, pendingPlace] : blocks).map((entry) => ({
                ...entry, position: { x: entry.x, y: entry.y }, dimensions: { width: entry.width, height: entry.height },
              })),
            }} backdropTiles={showSat ? satelliteTileBounds(project?.bounds) : null} backdropOpacity={satOpacity}
              selectedId={preview ? null : selectedId} onSelect={(entry) => { if (!preview && entry.id > 0) select(entry.id) }}
              onDraw={!preview && !busy && tool !== 'select' ? drawPlace : undefined}
              onMove={!preview && !busy && tool === 'select' ? (entry, x, y) => { select(entry.id); geometryChange(entry, { x, y }) } : undefined}
              onResize={!preview && !busy && tool === 'select' ? (entry, width, height, x, y) => geometryChange(entry, { ...(Number.isFinite(x) ? { x } : {}), ...(Number.isFinite(y) ? { y } : {}), width, height }) : undefined}
              onRotate={!preview && !busy && tool === 'select' ? (entry, rotation) => geometryChange(entry, { rotation }) : undefined}
              onCurve={!preview && !busy && tool === 'select' ? (entry, curve) => geometryChange(entry, { curve }) : undefined}
              onDropComponent={!preview && !busy ? (entry) => saveBlock(entry) : undefined} />
          </section>
          {!preview && <div className="studio-inspector">
            <EditorPropertiesPanel key={block?.id ?? 'none'} block={block} blocks={blocks} busy={busy} unsettled={unsettled}
              onUpdate={(entry) => saveBlock(entry, true)} onDelete={removeBlock} onDuplicate={() => duplicateBlock()} onGeometry={geometryChange}
              onLiveColor={liveColor}
              onSelectBlock={(entry) => select(entry.id)}
              onOpenInnerView={() => openBuilding(block)} canvasWidth={canvasWidth} canvasHeight={canvasHeight} />
          </div>}
        </div>
      </>}
      {publishing && <PublishModal projectId={projectId} projectName={project.title} onClose={() => setPublishing(false)}
        onPublished={(token) => setProject((current) => ({ ...current, public_token: token }))} />}
    </main>
  )
}
