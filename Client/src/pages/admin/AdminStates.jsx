import { Icon } from '@/components/layout/Brand'

/**
 * Premium empty / error state for the admin console.
 * Same navy theme. Centered, airy, with icon tile + title + hint + optional action.
 */
export function EmptyState({ icon = 'search', title, hint, action, tone = 'neutral' }) {
  return <div className={`an-empty is-${tone}`} role="status">
    <span className="an-empty-icon" aria-hidden="true"><Icon name={icon} size={22} /></span>
    <div className="an-empty-text"><strong>{title}</strong>{hint && <span>{hint}</span>}</div>
    {action && <div className="an-empty-action">{action}</div>}
  </div>
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, retryLabel = 'Try again' }) {
  return <div className="an-empty is-error" role="alert">
    <span className="an-empty-icon" aria-hidden="true"><Icon name="reset" size={22} /></span>
    <div className="an-empty-text"><strong>{title}</strong><span>{message || 'Please check your connection and try again.'}</span></div>
    {onRetry && <div className="an-empty-action"><button type="button" className="cm-button cm-button-primary" onClick={onRetry}>{retryLabel}</button></div>}
  </div>
}
