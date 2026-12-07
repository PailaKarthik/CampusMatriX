import { PLACE_COLORS } from '@/utils/placeColors'

export default function ColorSwatches({ value, onChange, disabled, label = 'Color' }) {
  return (
    <span className="place-colors" role="group" aria-label={label}>
      {PLACE_COLORS.map((color) => (
        <button key={color} type="button" className="place-color" data-active={value === color}
          style={{ '--swatch': color }} title={color} aria-label={`Use ${color}`}
          aria-pressed={value === color} disabled={disabled}
          onClick={() => onChange(color)} />
      ))}
      <label className="place-color-custom" title="Custom color">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#4f74ff'}
          disabled={disabled} aria-label="Custom color"
          onChange={(event) => onChange(event.target.value)} />
        <span aria-hidden="true">+</span>
      </label>
    </span>
  )
}
