import { Icon } from '@/components/layout/Brand'

function renderTitle(title) {
  if (typeof title !== 'string') return title
  const words = title.trim().split(/\s+/u)
  if (words.length < 2) return title
  const last = words.pop()
  return <>{words.join(' ')} <span>{last}</span></>
}

export default function AdminPageHeading({ title, description, icon, eyebrow, back, children }) {
  return <header className="admin-heading">
    <div className="admin-heading-main">
      <span className="admin-heading-icon" aria-hidden="true"><Icon name={icon} size={22} /></span>
      <div className="admin-heading-copy">
        {back && <div className="admin-back">{back}</div>}
        {eyebrow && <p className="admin-eyebrow">{eyebrow}</p>}
        <h1>{renderTitle(title)}</h1>
        {description && <p className="admin-sub">{description}</p>}
      </div>
    </div>
    {children && <div className="admin-heading-tools">{children}</div>}
  </header>
}
