import { useState } from 'react'
import { GhostButton, Input } from '@/components/ui'

function Measurements({ entry, maxWidth, maxHeight, busy, onSave }) {
  const [draft, setDraft] = useState({ x: entry.x, y: entry.y, width: entry.width, height: entry.height })

  function submit(event) {
    event.preventDefault()
    const width = Math.max(1, Math.min(maxWidth, Number(draft.width)))
    const height = Math.max(1, Math.min(maxHeight, Number(draft.height)))
    onSave(entry, { width, height, x: Math.min(maxWidth - width, Number(draft.x)), y: Math.min(maxHeight - height, Number(draft.y)) })
  }

  return <form className="author-fields" onSubmit={submit}>
    <div className="author-field-pair">
      {[['x', 'Left', 0, maxWidth], ['y', 'Top', 0, maxHeight], ['width', 'Width', 1, maxWidth], ['height', 'Height', 1, maxHeight]].map(([name, label, min, max]) => (
        <Input key={name} name={name} label={label} type="number" min={min} max={max} step="1" required
          value={draft[name]} onChange={(event) => setDraft({ ...draft, [name]: event.target.value })} />
      ))}
    </div>
    <GhostButton type="submit" disabled={busy}>Apply measurements</GhostButton>
  </form>
}

export default function FootprintFields({ entry, ...props }) {
  return <>
    <details className="author-disclosure"><summary>Position and size <span>{props.maxWidth ? `${entry.width} × ${entry.height}` : ''}</span></summary>
      <Measurements key={`${entry.id}:${entry.x}:${entry.y}:${entry.width}:${entry.height}`} entry={entry} {...props} />
    </details>
  </>
}
