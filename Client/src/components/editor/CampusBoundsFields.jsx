import { useState } from 'react'
import { Input } from '@/components/ui'
import { readBounds } from '@/utils/campusSetup'

const fields = [
  ['top_left_lat', 'Top-left latitude', 90],
  ['top_left_lng', 'Top-left longitude', 180],
  ['bottom_right_lat', 'Bottom-right latitude', 90],
  ['bottom_right_lng', 'Bottom-right longitude', 180],
]

export default function CampusBoundsFields({ values, onChange, disabled, onPasteBounds }) {
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')
  function useCoordinates() {
    const parts = paste.trim().split(/[,;\s]+/)
    const bounds = parts.length === 4 ? readBounds(Object.fromEntries(fields.map(([key], index) => [key, parts[index]]))) : null
    if (!bounds) {
      setError('Paste two valid pairs in top-left, bottom-right order.')
      return
    }
    if (onPasteBounds) onPasteBounds(bounds)
    else for (const [name, value] of Object.entries(bounds)) onChange({ target: { name, value } })
    setPaste('')
    setError('')
  }

  return (
    <fieldset className="studio-bounds space-y-3" disabled={disabled}>
      <legend className="text-sm font-semibold">Map reference</legend>
      <div className="space-y-2">
        <Input label="Paste two coordinate pairs" value={paste} onChange={(event) => { setPaste(event.target.value); setError('') }}
          placeholder="18.295796, 83.823421; 18.286098, 83.830201" error={error} />
        <button className="cm-button" type="button" onClick={useCoordinates} disabled={!paste.trim()}>Use coordinates</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(([name, label, scale]) => <Input key={name} name={name} label={label} type="number" step="any"
          min={-scale} max={scale} value={values[name] ?? ''} onChange={onChange} required />)}
      </div>
    </fieldset>
  )
}
