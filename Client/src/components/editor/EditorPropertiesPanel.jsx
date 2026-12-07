import { useState } from 'react'
import { Icon } from '@/components/layout/Brand'
import { Input, GhostButton, PrimaryButton } from '@/components/ui'
import Dialog from '@/components/modals/Dialog'
import ColorSwatches from './ColorSwatches'
import FootprintFields from './FootprintFields'
import { defaultPlaceColor } from '@/utils/placeColors'

const types = { building: 'Building', block: 'Building', line: 'Road', zone: 'Outdoor area', ground: 'Ground', path: 'Path' }
const shapes = { rectangle: 'Rectangle', circle: 'Ellipse', diamond: 'Diamond', triangle: 'Triangle', hexagon: 'Hexagon', line: 'Road line' }

export default function EditorPropertiesPanel({ block, blocks, busy, unsettled, onUpdate, onDelete, onDuplicate, onSelectBlock, onOpenInnerView, onGeometry, onLiveColor, canvasWidth, canvasHeight }) {
  const [draft, setDraft] = useState({ name: block?.name ?? '', shape: block?.shape ?? 'rectangle', color: block?.color || '' })
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const isBuilding = block && ['building', 'block'].includes(block.type)
  function change(event) {
    const { name, value } = event.target
    setDraft((current) => ({ ...current, [name]: value }))
  }

  return (
    <section className="author-panel author-inspector">
      <h2>Place inspector</h2>
      <label className="author-select">Campus places
        <select value={block?.id || ''} disabled={!blocks.length || busy} onChange={(event) => onSelectBlock(blocks.find((entry) => entry.id === Number(event.target.value)))}>
          <option value="" disabled>{blocks.length ? 'Choose a place' : 'No places added'}</option>
          {blocks.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>
      {block ? <>
        <div className="author-inspector-place"><span><Icon name={isBuilding ? 'building' : 'pin'} size={17} />{types[block.type] || block.type}</span><h3>{block.name}</h3></div>
        {isBuilding && <button type="button" className="author-interiors" onClick={onOpenInnerView} disabled={busy || unsettled}>
          <Icon name="room" size={20} /><span><strong>Edit floors and rooms</strong><small>Open the building’s indoor plans</small></span><Icon name="arrow" size={16} />
        </button>}
        <form className="author-fields" onSubmit={(event) => { event.preventDefault(); onUpdate({ ...block, ...draft, color: draft.color || null, name: draft.name.trim() }) }}>
          <Input label="Place name" name="name" maxLength={255} value={draft.name} onChange={change} required />
          <label className="author-select">Footprint shape
            <select name="shape" value={draft.shape} onChange={change}>
              {Object.entries(shapes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <div className="author-select"><span id="place-color-label">Fill color</span>
            <ColorSwatches value={draft.color || defaultPlaceColor(draft.shape, block?.type)} label="Fill color" disabled={busy || unsettled}
              onChange={(color) => { setDraft((current) => ({ ...current, color })); if (block && onLiveColor) onLiveColor(block, color) }} />
          </div>
          <PrimaryButton type="submit" disabled={busy || unsettled || !draft.name.trim() || (draft.name === block.name && draft.shape === block.shape && (draft.color || null) === (block.color || null))}>Save place</PrimaryButton>
        </form>
        <GhostButton disabled={busy || unsettled} onClick={onDuplicate}><Icon name="copy" size={16} />Duplicate place</GhostButton>
        <p className="author-subtitle">Duplicate copies size, shape, rotation{block.shape === 'line' ? ' and bend' : ''} with a 24px offset — or press Ctrl+D.</p>
        <FootprintFields entry={block} maxWidth={canvasWidth} maxHeight={canvasHeight} busy={busy} onSave={onGeometry} />
        <GhostButton color="red" disabled={busy || unsettled} onClick={() => setConfirmingDelete(true)}><Icon name="trash" size={16} />Delete place</GhostButton>
        {confirmingDelete && <Dialog title={`Delete ${block.name}?`} onClose={() => { if (!busy) setConfirmingDelete(false) }} busy={busy}>
          <div className="p-6 space-y-4">
            <p>This removes <strong>{block.name}</strong> from the site plan{isBuilding ? ' along with all of its floors and rooms' : ''}.</p>
            <div className="flex gap-2">
              <GhostButton onClick={() => setConfirmingDelete(false)} disabled={busy}>Keep place</GhostButton>
              <GhostButton color="red" disabled={busy || unsettled} onClick={() => { setConfirmingDelete(false); onDelete() }}>Delete</GhostButton>
            </div>
          </div>
        </Dialog>}
      </> : <p className="author-subtitle">Draw a place or select one on the map to give it a name and edit its footprint.</p>}
    </section>
  )
}
