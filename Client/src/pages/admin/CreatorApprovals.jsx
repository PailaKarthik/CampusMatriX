import { useRef, useState } from 'react'
import axiosClient from '@/api/axiosClient'
import Dialog from '@/components/modals/Dialog'
import { Icon } from '@/components/layout/Brand'
import AdminPageHeading from './AdminPageHeading'
import useAdminResource from './useAdminResource'
import { EmptyState, ErrorState } from './AdminStates'

const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const statusLabels = { pending: 'Pending', approved: 'Approved', declined: 'Declined' }
const eventLabels = { creator_requested: 'Access requested', creator_approved: 'Approved', creator_declined: 'Declined', creator_reopened: 'Decline undone - returned to pending' }
const confirmLabels = { decline: 'Decline this creator request?', reopen: 'Return this creator to pending review?' }
const actionLabels = { approve: 'Approve access', decline: 'Decline request', reopen: 'Undo decline' }
const emptyCopy = {
  pending: { icon: 'people', title: 'No pending requests', hint: 'New creator access requests will show up here for review.' },
  approved: { icon: 'check', title: 'No approved creators yet', hint: 'Approved creators will be listed here with their campus counts.' },
  declined: { icon: 'trash', title: 'No declined requests', hint: 'Declined requests will be listed here in case you want to revisit them.' },
}

function EventDate({ value }) {
  return value ? <time dateTime={value}>{date.format(new Date(value))} IST</time> : 'Date not recorded'
}

function ReviewDialog({ creator, onClose, onChange }) {
  const path = `/admin/creator-requests/${creator.id}`
  const { data, error, loading, reload } = useAdminResource(path)
  const [saved, setSaved] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState(null)
  const [confirm, setConfirm] = useState('')
  const submitting = useRef(false)
  const review = saved || data
  const requested = review?.history.find((event) => event.action === 'creator_requested')
  const decisionAction = { approved: 'creator_approved', declined: 'creator_declined' }[review?.status]
  const decision = review?.history.find((event) => event.action === decisionAction)

  function reloadHistory() {
    setSaved(null)
    setActionError(null)
    setConfirm('')
    reload()
    onChange()
  }

  async function decide(action) {
    if (submitting.current || !review) return
    submitting.current = true
    setBusy(true)
    setActionError(null)
    setNotice('')
    try {
      const { data: result } = await axiosClient.patch(path, { action, expectedEventId: review.history[0]?.id ?? null })
      setSaved(result.data)
      setConfirm('')
      setNotice(action === 'reopen' ? 'Request returned to pending review.' : `Request ${result.data.status}.`)
      onChange()
    } catch (failure) {
      setActionError({ message: failure.response?.data?.message || failure.message, stale: failure.response?.status === 409 })
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return <Dialog title={creator.name} className="admin-review-dialog" onClose={onClose} busy={busy}>
    <div className="admin-dialog-body rv">
      {loading && <div className="rv-loading" role="status"><span className="rv-loading-bar" aria-hidden="true" /><p>Loading request history...</p></div>}
      {error && <ErrorState title="Could not load request" message={error} onRetry={reloadHistory} />}
      {review && <>
        <div className="rv-statusrow"><span className="admin-badge" data-status={review.status}>{statusLabels[review.status]}</span><span className="rv-requested">Requested <EventDate value={requested?.created_at} /></span></div>
        <dl className="rv-fields">
          <div className="rv-field"><dt>College</dt><dd>{review.college || 'University not provided'}</dd></div>
          <div className="rv-field"><dt>Email</dt><dd><a className="admin-link rv-mail" href={`mailto:${review.email}`}>{review.email}</a></dd></div>
          {decisionAction && <div className="rv-field"><dt>{review.status === 'approved' ? 'Accepted' : 'Declined'}</dt><dd><EventDate value={decision?.created_at} /></dd></div>}
          {review.status === 'approved' && <div className="rv-field"><dt>Campus projects</dt><dd>{review.campus_count}</dd></div>}
        </dl>
        <section className="rv-section"><h3>Review history</h3>
          {review.history.length ? <ol className="rv-timeline">
            {review.history.map((event) => <li key={event.id} data-event={event.action}><span className="rv-dot" aria-hidden="true" /><div className="rv-event"><strong>{eventLabels[event.action]}</strong><small><EventDate value={event.created_at} />{event.actor && ` - ${event.actor}`}</small></div></li>)}
          </ol> : <EmptyState icon="people" title="No history recorded" hint="No request or decision dates were recorded for this account." />}
        </section>
        {notice && <p role="status" className="creator-review-notice">{notice}</p>}
        {actionError && <ErrorState title="Action failed" message={actionError.message} onRetry={actionError.stale ? reloadHistory : undefined} />}
        {!actionError?.stale && (confirm ? <div className="creator-review-confirm"><p>{confirmLabels[confirm]}</p>
          {confirm === 'reopen' && <small style={{ color: 'var(--admin-muted)' }}>Approval will still be required before publishing access is granted.</small>}
          <div className="rv-actions"><button type="button" disabled={busy} className="cm-button cm-button-primary" onClick={() => decide(confirm)}>{actionLabels[confirm]}</button>
            <button type="button" disabled={busy} className="cm-button" onClick={() => setConfirm('')}>Cancel</button></div>
        </div> : <div className="rv-actions">
          {review.status === 'pending' && <><button type="button" className="cm-button cm-button-primary" disabled={busy} onClick={() => decide('approve')}>Approve access</button>
            <button type="button" className="cm-button" disabled={busy} onClick={() => setConfirm('decline')}>Decline...</button></>}
          {review.status === 'declined' && <button type="button" className="cm-button" disabled={busy} onClick={() => setConfirm('reopen')}>Undo decline...</button>}
        </div>)}
      </>}
    </div>
  </Dialog>
}

export default function CreatorApprovals() {
  const [tab, setTab] = useState('pending')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const { data, loading, error, reload } = useAdminResource(`/admin/creator-requests?status=${tab}`)
  const searchWords = search.trim().toLowerCase().split(/\s+/)
  const matches = data?.filter(({ name, email, college }) => searchWords.every((word) => `${name} ${email} ${college || ''}`.toLowerCase().includes(word)))
  const copy = emptyCopy[tab]

  return <main className="admin-page admin-creators">
    <AdminPageHeading
      title="Creator requests"
      icon="people"
      description="Review publishing access and see the history behind each decision."
    >
      <div className="admin-filters"><label style={{ flex: '1 1 200px' }}>Find creators
        <span className="admin-search-wrap"><Icon name="search" size={15} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email or university" /></span>
      </label></div>
    </AdminPageHeading>

    <div className="creator-review-toolbar admin-filter-bar">
      <div className="admin-segmented" role="group" aria-label="Creator status">
        {Object.entries(statusLabels).map(([key, label]) => <button key={key} type="button" className="cm-button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
      </div>
      <span className="admin-count">{matches ? `${matches.length} ${matches.length === 1 ? 'result' : 'results'}` : '-'}</span>
    </div>

    {loading && <div className="admin-skeleton-wrap" role="status" aria-label="Loading creator requests">
      <div className="admin-skeleton-list" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => <span key={index} />)}
      </div>
    </div>}
    {error && <ErrorState title="Could not load creator requests" message={error} onRetry={reload} />}
    {matches?.length ? <ul className="creator-review-grid" aria-label={`${statusLabels[tab]} creators`}>
      {matches.map((creator, index) => <li key={creator.id} style={{ '--i': index }}><button type="button" className="creator-review-card" data-status={creator.status} aria-haspopup="dialog" onClick={() => setSelected(creator)}>
        <span className="creator-review-avatar" aria-hidden="true">{creator.name.trim().split(/\s+/u).slice(0, 2).map((word) => Array.from(word)[0]).join('')}</span>
        <span className="creator-review-identity"><strong>{creator.name}</strong><span>{creator.college || creator.email}</span></span>
        <span className="admin-badge" data-status={creator.status}>{statusLabels[creator.status]}</span>
        <span className="creator-review-date">Requested <EventDate value={creator.requested_at} /></span>
        <span className="creator-review-open">View request <Icon name="arrow" size={16} /></span>
      </button></li>)}
    </ul> : data && (data.length
      ? <EmptyState icon="search" tone="search" title="No matching creators" hint="No creators match your current search. Try a different name, email or university." action={<button type="button" className="cm-button" onClick={() => setSearch('')}>Clear search</button>} />
      : <EmptyState icon={copy.icon} title={copy.title} hint={copy.hint} />)}
    {selected && <ReviewDialog key={selected.id} creator={selected} onClose={() => setSelected(null)} onChange={reload} />}
  </main>
}
