export default function LayoutSaveStatus({ layout, busy }) {
  if (layout.error) return <div className="author-save author-save-error" role="alert">
    <span>Layout changes aren’t saved yet. {layout.error}</span>
    <button className="cm-button" onClick={layout.retry}>Retry saving layout</button>
  </div>
  return <p className="author-save" role="status" data-saving={busy || layout.pending}>
    <span aria-hidden="true" />{busy || layout.pending ? 'Saving changes…' : layout.changed ? 'Layout saved' : 'Changes saved to this draft'}
  </p>
}
