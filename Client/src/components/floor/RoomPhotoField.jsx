import { useRef, useState } from 'react'
import { storageEnabled, uploadPhoto } from '@/api/storageApi'

const MAX_BYTES = 4_500_000 // stay under the 5MB server cap after base64 overhead

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read that image'))
    reader.readAsDataURL(file)
  })
}

function shrinkImage(dataUrl, maxSide = 1280, quality = 0.82) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
      if (scale >= 1) return resolve(dataUrl)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}

/** Room photo: one clean dropzone, preview with hover actions, URL tucked away. */
export default function RoomPhotoField({ value, disabled, onChange }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState(value?.startsWith('http') ? value : '')
  const fileRef = useRef(null)

  async function onFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (!file.type.startsWith('image/')) { setError('Choose an image file (PNG, JPG or WebP)'); return }
    setBusy(true)
    try {
      // Prefer object storage when the server has it (Neon bucket): the file
      // goes straight to storage and only a short https URL is saved.
      if (await storageEnabled()) {
        try {
          onChange(await uploadPhoto(file))
          return
        } catch (storageError) {
          const status = storageError?.response?.status
          const notConfigured = status === 503 || storageError?.code === 'ERR_NETWORK'
          // Storage raced offline / never configured: fall through to the
          // inline data-URL path. Any other error (too big, rejected PUT)
          // is real feedback — show it instead of silently downgrading.
          if (!notConfigured) { setError(storageError?.response?.data?.message || storageError?.message || 'Could not upload that image'); return }
        }
      }
      let dataUrl = await readAsDataUrl(file)
      if (dataUrl.length > MAX_BYTES) dataUrl = await shrinkImage(dataUrl)
      if (dataUrl.length > 5_000_000) { setError('Too large even after shrinking — try a smaller photo'); return }
      onChange(dataUrl)
    } catch {
      setError('Could not read that image — try another file')
    } finally {
      setBusy(false)
    }
  }

  function applyUrl() {
    const trimmed = url.trim()
    if (!trimmed) return
    if (!/^https?:\/\/.{1,2000}$/.test(trimmed)) { setError('Paste a full https URL'); return }
    setError(''); onChange(trimmed)
  }

  return (
    <div className="room-photo" aria-label="Room photo">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={onFile} disabled={disabled || busy} />
      {value ? (
        <figure className="room-photo-has">
          <img src={value} alt="Room preview" />
          <figcaption>
            <button type="button" disabled={disabled || busy} onClick={() => fileRef.current?.click()}>{busy ? 'Reading…' : 'Replace'}</button>
            <button type="button" className="room-photo-remove" disabled={disabled || busy} onClick={() => { setUrl(''); onChange(null) }}>Remove</button>
          </figcaption>
        </figure>
      ) : (
        <button type="button" className="room-photo-empty" disabled={disabled || busy} onClick={() => fileRef.current?.click()}>
          <span className="room-photo-plus" aria-hidden="true">+</span>
          <span><strong>{busy ? 'Reading…' : 'Add room photo'}</strong><small>PNG · JPG · WebP — auto-shrunk</small></span>
        </button>
      )}
      <details className="room-photo-url">
        <summary>Use an image link instead</summary>
        <div className="room-photo-url-row">
          <input className="tt-input" type="url" inputMode="url" placeholder="https://…" value={url}
            disabled={disabled || busy} onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyUrl() } }} />
          <button type="button" disabled={disabled || busy || !url.trim()} onClick={applyUrl}>Apply</button>
        </div>
      </details>
      {error && <p role="alert" className="text-red-300 tt-note">{error}</p>}
    </div>
  )
}
