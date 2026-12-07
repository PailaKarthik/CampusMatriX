import { useState } from 'react'
import { GhostButton, Input, PrimaryButton } from '@/components/ui'
import FootprintFields from '@/components/editor/FootprintFields'
import ColorSwatches from '@/components/editor/ColorSwatches'
import TimetableEditor from './TimetableEditor'
import FacultyEditor from './FacultyEditor'
import RoomPhotoField from './RoomPhotoField'
import { defaultRoomColor } from '@/utils/placeColors'
import { FLOOR_WIDTH, FLOOR_HEIGHT } from '@/pages/viewer/CampusMap'

export const roomTypes = ['Classroom', 'Lab', 'Office', 'Staff', 'Corridor', 'Washroom', 'Stairs', 'Elevator', 'Entrance', 'Lobby', 'Storage', 'Other']

function RoomForm({ room, busy, onUpdate, onDuplicate, onLiveColor }) {
  const [draft, setDraft] = useState(() => ({
    name: room.name, type: room.type, color: room.color || '',
    branch: room.branch, capacity: room.capacity,
    latitude: room.latitude, longitude: room.longitude,
    timeTable: room.timeTable, photoUrl: room.photoUrl || null,
  }))
  function change(event) {
    const { name, value } = event.target
    setDraft((current) => ({ ...current, [name]: value }))
  }
  const dirty = draft.name.trim() !== room.name || draft.type !== room.type
    || (draft.color || null) !== (room.color || null) || draft.branch !== room.branch
    || Number(draft.capacity) !== Number(room.capacity)
    || (draft.latitude ?? '') !== (room.latitude ?? '') || (draft.longitude ?? '') !== (room.longitude ?? '')
    || draft.timeTable !== room.timeTable || (draft.photoUrl || null) !== (room.photoUrl || null)

  return (
    <form className="room-edit" onSubmit={(event) => {
      event.preventDefault()
      onUpdate({ ...room, ...draft, color: draft.color || null, photoUrl: draft.photoUrl || null, name: draft.name.trim() })
    }}>
      <section className="room-sect" aria-label="Room details">
        <Input label="Name" name="name" maxLength={255} value={draft.name} onChange={change} required placeholder="e.g. VDLH-1" />
        <div className="author-field-pair">
          <label className="author-select">Type
            <select name="type" value={draft.type} onChange={change}>
              {[...new Set([...roomTypes, room.type])].map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <Input label="Capacity" type="number" min="0" max="100000" step="1" name="capacity" value={draft.capacity} onChange={change} />
        </div>
        <Input label="Department" name="branch" maxLength={100} value={draft.branch} onChange={change} placeholder="CSE" />
        <div className="author-select"><span id="room-color-label">Fill color</span>
          <ColorSwatches value={draft.color || defaultRoomColor(draft.type)} label="Fill color" disabled={busy}
            onChange={(color) => { setDraft((current) => ({ ...current, color })); if (onLiveColor) onLiveColor(room, color) }} />
        </div>
      </section>

      <section className="room-sect" aria-label="Room photo">
        <h3>Photo</h3>
        <RoomPhotoField value={draft.photoUrl} disabled={busy} onChange={(photoUrl) => setDraft((current) => ({ ...current, photoUrl }))} />
        {(draft.photoUrl || null) !== (room.photoUrl || null) && (
          <p className="tt-note" role="note">Photo picked — press <strong>Save changes</strong> below or it won&apos;t appear in the viewer.</p>
        )}
      </section>

      <details className="room-collapsible"><summary>Location &amp; notes</summary>
        <div className="author-field-pair">
          <Input label="Latitude" name="latitude" type="number" step="0.00000001" min="-90" max="90" value={draft.latitude ?? ''} onChange={change} />
          <Input label="Longitude" name="longitude" type="number" step="0.00000001" min="-180" max="180" value={draft.longitude ?? ''} onChange={change} />
        </div>
        <label className="author-select">Notes<textarea rows="2" name="timeTable" value={draft.timeTable} onChange={change} placeholder="Shown when no timetable grid exists" /></label>
      </details>

      <div className="room-savebar">
        <PrimaryButton type="submit" disabled={busy || !draft.name.trim() || !dirty}>
          {dirty ? 'Save changes' : 'Saved'}
        </PrimaryButton>
        {dirty && <span className="room-dirty" aria-hidden="true" />}
        <button type="button" className="room-dupe" disabled={busy} onClick={onDuplicate} title="Copy size, type and rotation with a 24px offset (Ctrl+D)">
          Duplicate
        </button>
      </div>
    </form>
  )
}

function DeleteRoom({ room, busy, onDelete }) {
  const [armed, setArmed] = useState(false)
  return (
    <details className="room-danger"><summary>Delete room</summary>
      <p>Permanently removes <strong>{room.name}</strong> and its timetable. This can’t be undone.</p>
      <GhostButton color="red" disabled={busy} onClick={() => {
        if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return }
        onDelete(room.id)
      }}>{armed ? 'Confirm delete' : 'Delete room'}</GhostButton>
    </details>
  )
}

export default function RoomDetailsPanel({ room, busy, layoutBusy, onUpdate, onDelete, onDuplicate, onGeometry, onLiveColor }) {
  const isStaff = String(room.type).toLowerCase() === 'staff'
  const isClass = ['classroom', 'lab'].includes(String(room.type).toLowerCase())
  return <section className="author-panel author-inspector room-panel">
    <header className="room-head"><span className="room-type">{room.type}</span><h2>{room.name}</h2></header>
    <RoomForm room={room} busy={busy} onUpdate={onUpdate} onDuplicate={onDuplicate} onLiveColor={onLiveColor} />
    <section className="room-sect" aria-label="Footprint">
      <h3>Footprint</h3>
      <FootprintFields entry={room} maxWidth={FLOOR_WIDTH} maxHeight={FLOOR_HEIGHT} busy={layoutBusy} onSave={onGeometry} />
    </section>
    {(isClass || !isStaff) && (
      <section className="room-sect" aria-label="Weekly timetable">
        <h3>Timetable</h3>
        <TimetableEditor key={`tt-${room.id}`} roomId={room.id} roomName={room.name} />
      </section>
    )}
    {(isStaff || !isClass) && (
      <details className="room-collapsible" open={isStaff}><summary>Faculty</summary>
        <FacultyEditor key={`fa-${room.id}`} roomId={room.id} roomName={room.name} department={room.branch} />
      </details>
    )}
    {isStaff && (
      <section className="room-sect" aria-label="Weekly timetable">
        <h3>Timetable</h3>
        <TimetableEditor key={`tt-${room.id}`} roomId={room.id} roomName={room.name} />
      </section>
    )}
    <DeleteRoom room={room} busy={busy} onDelete={onDelete} />
  </section>
}
