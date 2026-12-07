import { Link } from 'react-router-dom'
import Brand from '@/components/layout/Brand'

export default function CreatorAuthLayout({ children }) {
  return (
    <main className="cm-auth">
      <section className="cm-auth-side">
        <header><Brand /><Link className="cm-link" to="/">Explore campuses</Link></header>
        <div className="cm-auth-content cm-enter">{children}</div>
      </section>
    </main>
  )
}
