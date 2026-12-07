import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import axiosClient from '@/api/axiosClient'
import { blockApi, roomApi, normalizeRoom } from '@/api'
import { GhostButton, Input, PrimaryButton } from '@/components/ui'
import RoomDetailsPanel, { roomTypes } from '@/components/floor/RoomDetailsPanel'
import { Icon } from '@/components/layout/Brand'
import { defaultRoomColor } from '@/utils/placeColors'
import useLayoutSave from '@/hooks/useLayoutSave'
import useHistory from '@/hooks/useHistory'
import LayoutSaveStatus from '@/components/editor/LayoutSaveStatus'
import ActionToast from '@/components/editor/ActionToast'
import { FloorSkeleton } from '@/components/creator/CreatorLoading'
import CampusMap from '../viewer/CampusMap'
import './authoring.css'

const floorName = (floor) => floor.floor_number === 0 ? 'Ground floor' : `Floor ${floor.floor_number}`
const requestError = (error) => error.response?.data?.message || error.message

export default function FloorEditor() {
  const { blockId } = useParams()
  const [params] = useSearchParams()
  const projectId = params.get('project')
  return <FloorWorkspace key={blockId} blockId={blockId} projectId={projectId} />
}

function FloorWorkspace({ blockId, projectId }) {
  const [floors, setFloors] = useState([])
  const [building, setBuilding] = useState(null)
  const [floorId, setFloorId] = useState(null)
  const [floorNumber, setFloorNumber] = useState('0')
  const [rooms, setRooms] = useState([])
  const [roomId, setRoomId] = useState(null)
  const [drawing, setDrawing] = useState(false)
  const [roomType, setRoomType] = useState('Classroom')
  const [pendingRoom, setPendingRoom] = useState(null)
  const [loadingFloors, setLoadingFloors] = useState(true)
  const [loadedFloor, setLoadedFloor] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionLabel, setActionLabel] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  // Two-tap floor delete (window.confirm fails silently on mobile webviews).
  const [floorArm, setFloorArm] = useState(false)
  useEffect(() => { setFloorArm(false) }, [floorId])
  const [reload, setReload] = useState(0)
  const [reloadRooms, setReloadRooms] = useState(0)
  const locked = useRef(false)
  const colorDropHint = useRef(false)
  const photoDropHint = useRef(false)
  function noteColorDrop(response) {
    if (response?.colorDropped) colorDropHint.current = true
    if (response?.photoDropped) photoDropHint.current = true
  }
  const layout = useLayoutSave(roomApi.updateRoom, setRooms)
  const history = useHistory()
  const unsettled = layout.pending || Boolean(layout.error)
  const roomsRef = useRef(rooms)
  roomsRef.current = rooms
  const floorsRef = useRef(floors)
  floorsRef.current = floors
  const floorIdRef = useRef(floorId)
  floorIdRef.current = floorId
  const roomGeomKeys = ['x', 'y', 'width', 'height', 'rotation']
  const roomGeomOf = (entry) => ({ x: entry.x, y: entry.y, width: entry.width, height: entry.height, rotation: Number(entry.rotation ?? 0) })

  function geometryChange(entry, updates) {
    const before = roomGeomOf(entry)
    const after = { ...before, ...updates }
    if (roomGeomKeys.every((key) => Number(before[key]) === Number(after[key]))) return
    layout.change(entry, updates)
    const id = entry.id
    const current = () => roomsRef.current.find((item) => item.id === id)
    history.push('Move / resize room',
      () => { const target = current(); if (!target) return false; setRoomId(id); layout.change(target, before); return true },
      () => { const target = current(); if (!target) return false; setRoomId(id); layout.change(target, after); return true })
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
    history.push('Recolor room',
      () => { const target = roomsRef.current.find((item) => item.id === id); if (!target) return false; setRoomId(id); layout.change(target, { color: before }); return true },
      () => { const target = roomsRef.current.find((item) => item.id === id); if (!target) return false; setRoomId(id); layout.change(target, { color: next }); return true })
  }

  function recordRoomCreate(draftPayload, savedRoom, verb = 'Add') {
    let currentId = savedRoom.id
    const data = { ...draftPayload }
    const label = `${verb} ${savedRoom.name}`
    history.push(label,
      () => save(async () => {
        const response = await roomApi.deleteRoom(currentId)
        if (!response.success) throw new Error(response.error)
        setRooms((current) => current.filter((entry) => entry.id !== currentId))
        setRoomId((value) => (value === currentId ? null : value))
      }, 'Room add undone', 'Undoing…'),
      () => save(async () => {
        const response = await roomApi.createRoom(data)
        if (!response.success) throw new Error(response.error)
        noteColorDrop(response)
        currentId = response.data.id
        setRooms((current) => [...current, response.data])
        setRoomId(currentId)
      }, 'Room re-added', 'Redoing…'))
  }

  const floor = floors.find((entry) => entry.id === floorId)
  const room = rooms.find((entry) => entry.id === roomId)

  useEffect(() => {
    let active = true
    blockApi.getBlockFloors(blockId).then((response) => {
      if (!active) return
      if (response.success) {
        setFloors(response.data)
        setBuilding(response.building)
        setFloorId(response.data[0]?.id ?? null)
        setFloorNumber(String(Math.max(-1, ...response.data.map((entry) => entry.floor_number)) + 1))
      } else setError(response.error)
      setLoadingFloors(false)
    })
    return () => { active = false }
  }, [blockId, reload])

  useEffect(() => {
    if (!floorId) return
    let active = true
    roomApi.getFloorRooms(floorId).then((response) => {
      if (!active) return
      if (response.success) {
        setRooms(response.data)
        setLoadedFloor(floorId)
      } else setError(response.error)
    })
    return () => { active = false }
  }, [floorId, reloadRooms])

  async function save(action, message, progress) {
    if (locked.current) return false
    locked.current = true
    setBusy(true)
    setActionLabel(progress || 'Working…')
    setError('')
    setStatus('')
    try {
      await action()
      setStatus(photoDropHint.current
        ? 'Saved, but the photo was dropped — run `npm run db:init` in Server and restart it, then re-upload the photo.'
        : colorDropHint.current
          ? 'Saved — run `npm run db:init` in Server and restart it to enable colors.'
          : message)
      return true
    } catch (error) {
      setError(requestError(error))
      return false
    } finally {
      colorDropHint.current = false
      photoDropHint.current = false
      locked.current = false
      setBusy(false)
      setActionLabel('')
    }
  }

  function selectFloor(id) {
    if (id === floorId) return
    setRooms([])
    setLoadedFloor(null)
    setRoomId(null)
    setDrawing(false)
    setFloorId(id)
  }

  function addFloor(event) {
    event.preventDefault()
    const duplicate = floors.some((entry) => entry.floor_number === Number(floorNumber))
    if (duplicate) { setError('That floor already exists. Select it from the floor list.'); return }
    return save(async () => {
      const { data } = await axiosClient.post('/floors', { block_id: Number(blockId), floor_number: Number(floorNumber) })
      const entry = data.data
      setFloors((current) => [...current, entry].sort((left, right) => left.floor_number - right.floor_number))
      selectFloor(entry.id)
      setFloorNumber(String(Math.max(entry.floor_number, ...floors.map((item) => item.floor_number)) + 1))
    }, 'Floor added', 'Adding floor…')
  }

  function removeFloor() {
    if (!floor) return
    if (!floorArm) {
      setFloorArm(true)
      setTimeout(() => setFloorArm(false), 4000)
      return
    }
    setFloorArm(false)
    return save(async () => {
      await axiosClient.delete(`/floors/${floor.id}`)
      const remaining = floors.filter((entry) => entry.id !== floor.id)
      setFloors(remaining)
      selectFloor(remaining[0]?.id ?? null)
    }, 'Floor deleted', 'Deleting floor…')
  }

  function duplicateFloor(source = floor) {
    const origin = source || floor
    if (!origin) return Promise.resolve(false)
    // One request: the server copies the floor and every room inside a
    // single transaction — no more one-request-per-room crawl.
    const copyFloor = async (body) => {
      let res
      try {
        res = await axiosClient.post(`/floors/${origin.id}/duplicate`, body)
      } catch (requestError) {
        throw new Error(requestError.response?.data?.message || requestError.message)
      }
      const payload = res.data?.data
      if (!res.data?.success || !payload?.floor) throw new Error(res.data?.message || 'Copy failed')
      return { entry: payload.floor, copied: (payload.rooms || []).map(normalizeRoom) }
    }
    return save(async () => {
      const { entry, copied } = await copyFloor({})
      setFloors((current) => [...current, entry].sort((left, right) => left.floor_number - right.floor_number))
      setFloorNumber(String(entry.floor_number + 1))
      selectFloor(entry.id)
      // Show the copied rooms immediately; the floor switch reloads them anyway.
      setRooms(copied)
      setLoadedFloor(entry.id)
      setRoomId(copied[0]?.id ?? null)
      let currentId = entry.id
      const redoNumber = entry.floor_number
      history.push(`Duplicate ${floorName(origin)}`,
        () => save(async () => {
          await axiosClient.delete(`/floors/${currentId}`)
          setFloors((current) => current.filter((item) => item.id !== currentId))
          if (currentId === floorIdRef.current) {
            const remaining = floorsRef.current.filter((item) => item.id !== currentId)
            selectFloor(remaining[0]?.id ?? null)
          }
        }, 'Floor duplicate undone', 'Undoing…'),
        () => save(async () => {
          const redo = await copyFloor({ floor_number: redoNumber })
          currentId = redo.entry.id
          setFloors((current) => [...current, redo.entry].sort((left, right) => left.floor_number - right.floor_number))
          selectFloor(currentId)
          setRooms(redo.copied)
          setLoadedFloor(currentId)
          setRoomId(redo.copied[0]?.id ?? null)
        }, 'Floor re-duplicated', 'Redoing…'))
    }, 'Floor duplicated', `Duplicating ${floorName(origin)}…`)
  }

  function addRoom(rectangle) {
    if (!floor || loadedFloor !== floor.id) return
    return save(async () => {
      const snapshot = roomsRef.current
      let number = snapshot.length + 1
      while (snapshot.some((entry) => entry.name.toLowerCase() === `room ${number}`)) number += 1
      let position = rectangle
      if (!position) {
        const size = { width: 140, height: 100 }
        const cells = Array.from({ length: 42 }, (_, index) => ({ x: 32 + index % 7 * 160, y: 28 + Math.floor(index / 7) * 125 }))
        const freeCell = cells.find(({ x, y }) => snapshot.every((room) =>
          x + size.width <= room.x || x >= room.x + room.width || y + size.height <= room.y || y >= room.y + room.height))
        if (freeCell) position = { ...freeCell, ...size }
      }
      if (!position) throw new Error('Use Draw room to place a room in the available space.')
      const draft = { floorId: floor.id, name: `Room ${number}`, type: roomType, color: defaultRoomColor(roomType), ...position, capacity: 0 }
      setPendingRoom({ ...draft, id: -1 })
      const response = await roomApi.createRoom(draft).finally(() => setPendingRoom(null))
      if (!response.success) throw new Error(response.error)
      noteColorDrop(response)
      setRooms((current) => [...current, response.data])
      setRoomId(response.data.id)
      setDrawing(false)
      recordRoomCreate(draft, response.data)
    }, 'Room added', 'Adding room…')
  }

  function updateRoom(updated) {
    const { name, type, color, branch, timeTable, photoUrl, capacity, latitude, longitude } = updated
    const prev = roomsRef.current.find((entry) => entry.id === updated.id)
    const before = prev ? { name: prev.name, type: prev.type, color: prev.color || null, branch: prev.branch, timeTable: prev.timeTable, photoUrl: prev.photoUrl || null, capacity: prev.capacity, latitude: prev.latitude, longitude: prev.longitude } : null
    const after = { name, type, color: color || null, branch, timeTable, photoUrl: photoUrl || null, capacity: Number(capacity), latitude: latitude === '' ? null : latitude, longitude: longitude === '' ? null : longitude }
    return save(async () => {
      const response = await roomApi.updateRoom(updated.id, {
        name, type, color: color || null, branch, timeTable, photoUrl: photoUrl || null, capacity: Number(capacity),
        latitude: latitude === '' ? null : latitude,
        longitude: longitude === '' ? null : longitude,
      })
      if (!response.success) throw new Error(response.error)
      noteColorDrop(response)
      setRooms((current) => current.map((entry) => entry.id === updated.id ? response.data : entry))
      setRoomId(updated.id)
      if (before) {
        const id = updated.id
        const applyDetails = (values) => save(async () => {
          const target = roomsRef.current.find((entry) => entry.id === id)
          if (!target) return false
          const result = await roomApi.updateRoom(id, { ...target, ...values })
          if (!result.success) throw new Error(result.error)
          setRooms((current) => current.map((entry) => entry.id === id ? result.data : entry))
          setRoomId(id)
        }, 'Room saved', 'Saving room…')
        history.push('Edit room', () => applyDetails(before), () => applyDetails(after))
      }
    }, 'Room saved', 'Saving room…')
  }

  function removeRoom(id) {
    const target = roomsRef.current.find((entry) => entry.id === id) || room
    if (!target) return Promise.resolve(false)
    const data = {
      floorId: floor.id, name: target.name, type: target.type, color: target.color ?? null, branch: target.branch || '', timeTable: target.timeTable || '',
      photoUrl: target.photoUrl || null,
      capacity: Number(target.capacity) || 0, x: target.x, y: target.y, width: target.width, height: target.height,
      rotation: Number(target.rotation ?? 0), latitude: target.latitude ?? null, longitude: target.longitude ?? null,
    }
    let currentId = target.id
    const label = `Delete ${target.name}`
    return save(async () => {
      const response = await roomApi.deleteRoom(currentId)
      if (!response.success) throw new Error(response.error)
      setRooms((current) => current.filter((entry) => entry.id !== currentId))
      setRoomId(null)
      history.push(label,
        () => save(async () => {
          const result = await roomApi.createRoom(data)
          if (!result.success) throw new Error(result.error)
          noteColorDrop(result)
          currentId = result.data.id
          setRooms((current) => [...current, result.data])
          setRoomId(currentId)
        }, 'Room restored', 'Restoring room…'),
        () => save(async () => {
          const result = await roomApi.deleteRoom(currentId)
          if (!result.success) throw new Error(result.error)
          setRooms((current) => current.filter((entry) => entry.id !== currentId))
          setRoomId((value) => (value === currentId ? null : value))
        }, 'Room deleted', 'Deleting room…'))
    }, 'Room deleted', `Deleting ${target.name}…`)
  }

  function copyName(base) {
    const clean = String(base || 'Room').replace(/\s+copy(\s+\d+)?$/i, '').trim() || 'Room'
    const taken = new Set(rooms.map((entry) => String(entry.name || '').toLowerCase()))
    let candidate = `${clean} copy`
    let n = 2
    while (taken.has(candidate.toLowerCase())) { candidate = `${clean} copy ${n}`; n += 1 }
    return candidate
  }

  function duplicateRoom(source = room, offset = 24) {
    const origin = source || room
    if (!floor || loadedFloor !== floor.id || !origin) return Promise.resolve(false)
    const width = Math.max(10, Math.round(Number(origin.width) || 100))
    const height = Math.max(10, Math.round(Number(origin.height) || 100))
    const x = Math.round(Number(origin.x) || 0) + offset
    const y = Math.round(Number(origin.y) || 0) + offset
    return save(async () => {
      const draft = {
        floorId: floor.id, name: copyName(origin.name), type: origin.type || 'Classroom', color: origin.color || defaultRoomColor(origin.type),
        branch: origin.branch || '', timeTable: origin.timeTable || '', photoUrl: origin.photoUrl || null, capacity: Number(origin.capacity) || 0,
        x, y, width, height, rotation: Number(origin.rotation ?? 0),
        latitude: origin.latitude ?? null, longitude: origin.longitude ?? null,
      }
      const response = await roomApi.createRoom(draft)
      if (!response.success) throw new Error(response.error)
      noteColorDrop(response)
      setRooms((current) => [...current, response.data])
      setRoomId(response.data.id)
      recordRoomCreate(draft, response.data, 'Duplicate')
    }, 'Room duplicated', `Duplicating ${origin.name}…`)
  }

  const clipboard = useRef(null)

  useEffect(() => {
    function onKey(event) {
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return
      const mod = event.ctrlKey || event.metaKey
      if (mod && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault()
        if (!busy) history.undo()
        return
      }
      if ((mod && event.key.toLowerCase() === 'y') || (mod && event.shiftKey && event.key.toLowerCase() === 'z')) {
        event.preventDefault()
        if (!busy) history.redo()
        return
      }
      if (busy || !room) return
      if (mod && event.key.toLowerCase() === 'c') {
        event.preventDefault()
        clipboard.current = { ...room }
        setStatus(`${room.name} copied — press Ctrl+V to paste`)
      } else if (mod && event.key.toLowerCase() === 'v' && clipboard.current) {
        event.preventDefault()
        duplicateRoom({ ...clipboard.current, x: Number(clipboard.current.x) + 24, y: Number(clipboard.current.y) + 24 }, 0)
      } else if (mod && event.key.toLowerCase() === 'd') {
        event.preventDefault()
        duplicateRoom()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, room, rooms, floor, loadedFloor])

  return (
    <main className="cm-editor studio-editor studio-full cm-enter">
      {busy && <div className="author-progress-bar" aria-hidden="true" />}
      <ActionToast working={busy} label={actionLabel} />
      <header className="studio-header flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link className="author-breadcrumb" to={(building?.projectId || projectId) ? `/creator/editor/${encodeURIComponent(building?.projectId || projectId)}` : '/creator/projects'}>
            ← {building?.projectId || projectId ? 'Campus site plan' : 'Projects'}
          </Link>
          <h1 className="text-2xl mt-1">{building?.name || 'Floors and rooms'}</h1>
          <p className="author-subtitle">Building interiors{floor ? ` · ${floorName(floor)}` : ''}</p>
        </div>
        <LayoutSaveStatus layout={layout} busy={busy} />
      </header>
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-red-300">
        <p>{error}</p>
        {!floor && <GhostButton onClick={() => { setError(''); setLoadingFloors(true); setReload((value) => value + 1) }}>Retry</GhostButton>}
      </div>}
      {status && <p role="status" className="text-emerald-300">{status}</p>}
      {loadingFloors ? <FloorSkeleton /> : (
        <div className="studio-workbench studio-floor">
          <aside className="studio-rail">
            <section className="author-panel author-fields">
              <h2>Floors</h2>
              <div className="author-floor-list" aria-label="Building floors">
                {floors.map((entry) => <div key={entry.id} className="author-floor-row">
                  <button type="button" aria-pressed={floorId === entry.id} onClick={() => selectFloor(entry.id)} disabled={busy || unsettled} title={`${floorName(entry)} — select`}>
                    <span>{entry.floor_number === 0 ? 'G' : entry.floor_number}</span>{floorName(entry)}
                  </button>
                  <button type="button" className="author-layer-dupe" title={`Duplicate ${floorName(entry)} with its rooms`} aria-label={`Duplicate ${floorName(entry)}`} disabled={busy || unsettled} onClick={() => duplicateFloor(entry)}>
                    <Icon name="copy" size={14} />
                  </button>
                </div>)}
              </div>
              <form className="author-fields" onSubmit={addFloor}>
                <div className="author-floor-add">
                  <Input label="Floor no." type="number" step="1" min="-2147483648" max="2147483647" value={floorNumber} onChange={(event) => setFloorNumber(event.target.value)} required />
                  <PrimaryButton type="submit" disabled={busy || unsettled}><Icon name="plus" size={16} />{floors.length ? 'Add' : 'Create first'}</PrimaryButton>
                </div>
              </form>
              {floor && <div className="author-floor-actions">
                <button type="button" className="author-mini-dupe" onClick={() => duplicateFloor()} disabled={busy || unsettled}>Duplicate floor</button>
                <button type="button" className="author-mini-danger" onClick={removeFloor} disabled={busy || unsettled}
                  title={floorArm ? 'Tap again to confirm delete' : `Delete ${floorName(floor)} and all of its rooms`}>
                  {floorArm ? 'Confirm delete' : 'Delete floor'}</button>
              </div>}
            </section>
            {floor && <section className="author-panel author-fields">
              <h2>Add a room</h2>
              <label className="author-select">New room type<select value={roomType} onChange={(event) => setRoomType(event.target.value)}>
                {roomTypes.map((type) => <option key={type}>{type}</option>)}
              </select></label>
              <PrimaryButton disabled={busy || loadedFloor !== floor.id} onClick={() => setDrawing((value) => !value)}>{drawing ? 'Cancel drawing' : 'Draw room'}</PrimaryButton>
              <GhostButton disabled={busy || loadedFloor !== floor.id} onClick={() => addRoom()}>Add room</GhostButton>
              <p className="author-subtitle">Draw a custom footprint or add a standard room in the next open spot.</p>
            </section>}
            {floor && loadedFloor === floor.id && rooms.length > 0 && <section className="author-panel author-layers" aria-label="Room layers">
              <div className="author-layers-head"><h2>Layers</h2><span className="author-layers-count">{rooms.length}</span></div>
              <ul className="author-layer-list">
                {[...rooms].sort((a, b) => a.name.localeCompare(b.name)).map((entry) => <li key={entry.id} className="author-layer-row">
                  <button type="button" className="author-layer-select" aria-pressed={roomId === entry.id} onClick={() => setRoomId(entry.id)} title={`${entry.name} — select`}>
                  <span className="author-layer-icon" aria-hidden="true"><Icon name="room" size={14} /></span>
                  <span className="author-layer-main"><span className="author-layer-name">{entry.name}</span><small>{entry.type} · {entry.width}×{entry.height}</small></span>
                  {roomId === entry.id && <span className="author-layer-active" aria-hidden="true" />}
                </button>
                  <button type="button" className="author-layer-dupe" title={`Duplicate ${entry.name}`} aria-label={`Duplicate ${entry.name}`} disabled={busy} onClick={() => duplicateRoom(entry)}>
                    <Icon name="copy" size={14} />
                  </button>
                </li>)}
              </ul>
            </section>}
            {floor && loadedFloor !== floor.id && !error && <section className="author-panel author-layers" aria-label="Loading rooms" role="status">
              <div className="author-layers-head"><h2>Layers</h2><span className="author-layers-count">…</span></div>
              <ul className="author-layer-list" aria-hidden="true">
                {Array.from({ length: 5 }, (_, index) => (
                  <li key={index}><span className="creator-sk-row creator-sk">
                    <span className="creator-sk-icon" />
                    <span className="creator-sk-stack"><span className="creator-sk-line short" /><span className="creator-sk-line" /></span>
                  </span></li>
                ))}
              </ul>
            </section>}
          </aside>
          {floor && loadedFloor === floor.id ? (
            <section className="studio-canvas border rounded-lg overflow-hidden">
              <div className="author-canvas-header"><div><h2>{floorName(floor)} plan</h2><p>{drawing ? 'Drag inside the floor boundary to outline the room.' : 'Select a room to inspect it, drag to move, or resize from any side or corner.'}</p></div>
                <div className="author-canvas-side">
                  <button type="button" className="author-layer-dupe" title={history.canUndo ? `Undo ${history.undoLabel} (Ctrl+Z)` : 'Nothing to undo'} aria-label="Undo" disabled={busy || !history.canUndo} onClick={() => history.undo()}><Icon name="undo" size={14} /></button>
                  <button type="button" className="author-layer-dupe" title={history.canRedo ? `Redo ${history.redoLabel} (Ctrl+Y)` : 'Nothing to redo'} aria-label="Redo" disabled={busy || !history.canRedo} onClick={() => history.redo()}><Icon name="redo" size={14} /></button>
                  <span>{rooms.length} {rooms.length === 1 ? 'room' : 'rooms'}</span>
                </div>
              </div>
              {!rooms.length && !drawing && <div className="author-canvas-start"><p>This floor is empty. Choose Draw room or Add room, then rename it in the inspector.</p></div>}
              <CampusMap key={floor.id} authoring viewKey={`floor:${floor.id}`} floor={{ ...floor, rooms: (pendingRoom ? [...rooms, pendingRoom] : rooms).map((entry) => ({
                ...entry, position: { x: entry.x, y: entry.y }, dimensions: { width: entry.width, height: entry.height },
              })) }} selectedId={roomId} onSelect={(entry) => { if (entry.id > 0) setRoomId(entry.id) }}
                onDraw={drawing && !busy ? addRoom : undefined}
                onMove={!drawing && !busy ? (entry, x, y) => { setRoomId(entry.id); geometryChange(entry, { x, y }) } : undefined}
                onResize={!drawing && !busy ? (entry, width, height, x, y) => geometryChange(entry, { ...(Number.isFinite(x) ? { x } : {}), ...(Number.isFinite(y) ? { y } : {}), width, height }) : undefined}
                onRotate={!drawing && !busy ? (entry, rotation) => geometryChange(entry, { rotation }) : undefined} />
            </section>
          ) : floor && !error ? (
            <section className="studio-canvas border rounded-lg overflow-hidden" role="status" aria-label="Loading rooms">
              <div className="creator-sk-canvas" style={{ border: 0, borderRadius: 0 }}><div className="creator-sk-canvas-inner" aria-hidden="true">
                <span className="creator-sk-line tall creator-sk" style={{ width: 'min(280px, 70%)' }} />
                <span className="creator-sk-line creator-sk" style={{ width: 'min(200px, 50%)' }} />
              </div></div>
            </section>
          ) : <section className="author-panel author-empty"><Icon name="building" size={30} />
            {floor && !error
              ? <RoomsLoading label="Loading rooms" />
              : <h2>{floor ? 'Could not load the floor plan' : 'Start with the ground floor'}</h2>}
            {!floor && <p>Create the first floor to start outlining rooms. Set a different number in the floor panel for basements or upper floors.</p>}
            {floor && error && <GhostButton onClick={() => { setError(''); setReloadRooms((value) => value + 1) }}>Retry loading rooms</GhostButton>}
          </section>}
          {rooms.length > 0 && <section className="studio-inspector space-y-3">
            <label className="author-panel author-select">Selected room
              <select value={roomId || ''} onChange={(event) => setRoomId(Number(event.target.value))} disabled={busy} title={room ? room.name : 'Choose a room'}>
                <option value="" disabled>Choose a room</option>
                {[...rooms].sort((a, b) => a.name.localeCompare(b.name)).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </select>
            </label>
            {room && <RoomDetailsPanel key={room.id} room={room} busy={busy || unsettled} layoutBusy={busy} onUpdate={updateRoom} onDelete={removeRoom} onDuplicate={() => duplicateRoom()} onGeometry={geometryChange} onLiveColor={liveColor} />}
          </section>}
        </div>
      )}
    </main>
  )
}
