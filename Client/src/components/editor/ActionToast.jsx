export default function ActionToast({ label, working }) {
  if (!working) return null
  return (
    <div className="author-action-toast" role="status" aria-live="polite">
      <span className="author-action-spinner" aria-hidden="true" />
      <span>{label || 'Working…'}</span>
    </div>
  )
}
