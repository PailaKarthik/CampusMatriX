/**
 * Not Found Page (404) — landing editorial style.
 */

import { Link } from 'react-router-dom'
import Brand from '@/components/layout/Brand'

function NotFoundPage() {
  return (
    <main className="cm-error-screen cm-enter">
      <Brand />
      <p className="cm-error-code" aria-hidden="true">404</p>
      <p className="cm-error-kicker">Off the map</p>
      <h1>Lost on <span>campus?</span></h1>
      <p className="cm-error-sub">This page doesn't exist. Head back to the directory or your workspace.</p>
      <div className="cm-error-actions">
        <Link className="cm-button cm-button-primary" to="/">Campus directory</Link>
        <Link className="cm-button" to="/creator/projects">Creator workspace</Link>
      </div>
    </main>
  )
}

export default NotFoundPage
