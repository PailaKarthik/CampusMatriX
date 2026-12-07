import { useRef, useState } from 'react'
import { projectApi } from '@/api'
import { Icon } from '@/components/layout/Brand'
import Dialog from './Dialog'

export default function PublishModal({ projectId, projectName, onClose, onPublished }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [publicLink, setPublicLink] = useState('')
  const [copied, setCopied] = useState('')
  const [showEmbed, setShowEmbed] = useState(false)
  const linkInput = useRef(null)
  const embedInput = useRef(null)
  const embed = `<iframe src="${publicLink}" title="Campus map" width="100%" height="600" allowfullscreen></iframe>`

  async function publish() {
    if (loading || publicLink) return
    setLoading(true)
    setError('')
    const result = await projectApi.publishProject(projectId)
    setLoading(false)
    if (result.success && result.data?.token) {
      setPublicLink(`${window.location.origin}/view/${encodeURIComponent(result.data.token)}`)
      onPublished?.(result.data.token)
    } else {
      setError(result.error || 'The campus map could not be published. Please try again.')
    }
  }

  async function copy(kind, value, field) {
    setError('')
    setCopied('')
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
    } catch {
      field.current?.focus()
      field.current?.select()
      setError('Automatic copy is unavailable. Copy the selected text manually.')
    }
  }

  const emailLink = `mailto:?subject=${encodeURIComponent(projectName)}&body=${encodeURIComponent(`Campus map for ${projectName}\n\n${publicLink}`)}`
  return (
    <Dialog title="Publish campus map" onClose={onClose} busy={loading}>
      <div className="cm-publish">
        <p><strong>{projectName}</strong></p>
        {error && <p className="cm-notice" role="alert">{error}</p>}
        {!publicLink ? <>
          <p>Publish this map so anyone with the link can view it.</p>
          <button type="button" className="cm-button cm-button-primary" onClick={publish} disabled={loading}>
            {loading ? 'Publishing…' : 'Generate public link'}
          </button>
        </> : <>
          <p role="status">Your map is published.</p>
          <label className="cm-publish-field">Public link
            <input ref={linkInput} className="cm-input" value={publicLink} readOnly onFocus={(event) => event.target.select()} />
          </label>
          <div className="cm-publish-actions">
            <a className="cm-button cm-button-primary" href={publicLink} target="_blank" rel="noreferrer">Open campus map <Icon name="external" size={15} /></a>
            <button className="cm-button" onClick={() => copy('link', publicLink, linkInput)}>{copied === 'link' ? 'Copied' : 'Copy link'}</button>
            <a className="cm-button" href={emailLink}>Share via email</a>
            <button className="cm-button" aria-expanded={showEmbed} onClick={() => setShowEmbed((value) => !value)}>Embed code</button>
          </div>
          {showEmbed && <>
            <label className="cm-publish-field">Embed code
              <textarea ref={embedInput} className="cm-input" rows={3} value={embed} readOnly onFocus={(event) => event.target.select()} />
            </label>
            <button className="cm-button" onClick={() => copy('embed', embed, embedInput)}>{copied === 'embed' ? 'Copied' : 'Copy embed code'}</button>
          </>}
        </>}
      </div>
    </Dialog>
  )
}
