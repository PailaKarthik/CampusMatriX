import { useState } from 'react'
import CampusMap from '../viewer/CampusMap'
import useAdminResource from './useAdminResource'
import { EmptyState, ErrorState } from './AdminStates'

const floorName = (floor) => floor.floor_number === 0 ? 'Ground floor' : `Floor ${floor.floor_number}`

function Layout({ campus }) {
  const [blockId, setBlockId] = useState('')
  const [floorId, setFloorId] = useState('')
  const [room, setRoom] = useState(null)
  const block = campus.blocks.find((entry) => String(entry.id) === blockId)
  const floor = block?.floors.find((entry) => String(entry.id) === floorId)
  const floors = campus.blocks.flatMap((entry) => entry.floors)
  const roomCount = floors.reduce((total, entry) => total + entry.rooms.length, 0)

  function selectPlace(id) {
    setBlockId(id)
    setFloorId('')
    setRoom(null)
  }

  return <div className="admin-layout">
    <dl className="admin-layout-counts">
      <div><dt>Mapped places</dt><dd>{campus.blocks.length}</dd></div>
      <div><dt>Floors</dt><dd>{floors.length}</dd></div>
      <div><dt>Rooms</dt><dd>{roomCount}</dd></div>
    </dl>
    {!campus.blocks.length ? <EmptyState icon="map" title="No mapped places yet" hint="This project has no buildings or zones drawn on the campus plan." /> : <>
      <div className="admin-filters">
        <label style={{ flex: '1 1 200px' }}>Map location<select value={blockId} onChange={(event) => selectPlace(event.target.value)}>
          <option value="">Campus plan</option>
          {campus.blocks.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
        </select></label>
        {block?.floors.length > 0 && <label style={{ flex: '1 1 200px' }}>Floor plan<select value={floorId} onChange={(event) => { setFloorId(event.target.value); setRoom(null) }}>
          <option value="">Campus overview</option>
          {block.floors.map((entry) => <option key={entry.id} value={entry.id}>{floorName(entry)}</option>)}
        </select></label>}
      </div>
      {floor ? <CampusMap key={floor.id} floor={floor} selectedId={room?.id} onSelect={setRoom} />
        : <CampusMap key="campus" campus={campus} selectedId={block?.id} onSelect={(place) => selectPlace(String(place.id))} />}
      {(room || block) && <p className="admin-layout-caption">{room ? <><strong>{room.name}</strong> - {room.room_type || 'Room'}{room.branch && ` - ${room.branch}`}</> : <><strong>{block.name}</strong> - {floor ? floorName(floor) : `${block.floors.length} floors`}</>}</p>}
    </>}
  </div>
}

export default function AdminCampusLayout({ id }) {
  const { data, error, loading, reload } = useAdminResource(`/admin/projects/${encodeURIComponent(id)}/layout`)
  if (error) return <ErrorState title="Could not load layout" message={error} onRetry={reload} />
  if (loading) return <div className="admin-skeleton-wrap" role="status" aria-label="Loading campus layout">
    <div className="admin-skeleton" aria-hidden="true" style={{ minHeight: 320 }}>
      <div className="admin-skeleton-line tall" />
      <div className="admin-skeleton-line" />
      <div className="admin-skeleton-line short" />
    </div>
  </div>
  return data && <Layout key={id} campus={data} />
}
