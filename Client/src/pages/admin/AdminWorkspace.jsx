import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import axiosClient from '@/api/axiosClient'
import authApi from '@/api/authApi'
import { logout } from '@/features/auth/authSlice'
import Brand, { Icon } from '@/components/layout/Brand'
import { adminRoutes } from '@/routes'
import './adminWorkspace.css'

const NAV_META = {
  '/admin/analytics': { hint: 'Traffic & usage' },
  '/admin/projects': { hint: 'Maps & layouts' },
  '/admin/approvals': { hint: 'Access reviews' },
}

export default function AdminWorkspace() {
  const dispatch = useDispatch()
  const { pathname } = useLocation()
  const token = useSelector((state) => state.auth.token)
  const role = useSelector((state) => state.auth.user?.role)
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => { window.scrollTo(0, 0); setMenuOpen(false) }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  useEffect(() => {
    if (!token || (role && role !== 'admin')) return
    const controller = new AbortController()
    axiosClient.get('/auth/profile', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setProfile({ token, user: data.data.user })
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.response?.data?.message || failure.message)
    })
    return () => controller.abort()
  }, [token, role, attempt])

  async function signOut() {
    setSigningOut(true)
    await authApi.logout()
    dispatch(logout())
  }

  if (!token) return <Navigate to="/login" replace />
  if ((role && role !== 'admin') || (profile?.token === token && profile.user.role !== 'admin')) return <Navigate to="/creator/projects" replace />
  if (profile?.token !== token) return <main className="cm-loading admin-boot">
    <div className="admin-boot-card">
      {error ? <>
        <span className="admin-boot-icon" aria-hidden="true">!</span>
        <p role="alert">{error}</p>
        <button className="cm-button cm-button-primary" onClick={() => { setError(''); setAttempt(attempt + 1) }}>Retry</button>
      </> : <>
        <span className="admin-spinner" aria-hidden="true" />
        <strong>Opening admin console</strong>
        <p role="status">Fetching your workspace…</p>
        <span className="admin-loading-dots" aria-hidden="true"><i /><i /><i /></span>
      </>}
    </div>
  </main>

  const visibleRoutes = adminRoutes.filter((route) => route.label)
  const activeRoute = [...visibleRoutes].reverse().find((route) => pathname.startsWith(route.path)) || visibleRoutes[0]
  const initials = profile.user.name.trim().split(/\s+/u).slice(0, 2).map((word) => Array.from(word)[0]).join('').toUpperCase()

  return <div className="admin-shell">
    <aside className="admin-rail" aria-label="Admin sidebar">
      <div className="admin-brand-row">
        <Brand to="/admin/analytics" />
        <span className="admin-env-badge">Admin</span>
      </div>

      <p className="admin-nav-label">Console</p>
      <nav aria-label="Admin console" id="admin-nav" data-open={menuOpen || undefined}>
        {visibleRoutes.map(({ path, label, icon }) => (
          <NavLink key={path} to={path} title={label} onClick={() => setMenuOpen(false)} className={({ isActive }) => (isActive || (path === '/admin/analytics' && pathname.startsWith('/admin/analytics')) ? 'is-active' : undefined)}>
            <span className="admin-nav-icon" aria-hidden="true"><Icon name={icon} size={18} /></span>
            <span className="admin-nav-text"><span className="admin-nav-title">{label}</span><span className="admin-nav-hint">{NAV_META[path]?.hint}</span></span>
            <span className="admin-nav-active-dot" aria-hidden="true" />
          </NavLink>
        ))}
      </nav>
      <button type="button" className="admin-menu-btn" aria-expanded={menuOpen} aria-controls="admin-nav" aria-label={menuOpen ? 'Close admin menu' : 'Open admin menu'} onClick={() => setMenuOpen((open) => !open)}>
        <span aria-hidden="true"><i /><i /><i /></span>
      </button>
      {menuOpen && <button type="button" className="admin-menu-backdrop" aria-label="Close admin menu" onClick={() => setMenuOpen(false)} />}

      <div className="admin-user-card">
        <span className="admin-avatar" aria-hidden="true">{initials}</span>
        <div className="admin-user-meta"><strong>{profile.user.name}</strong><small>Administrator</small></div>
        <button type="button" className="admin-signout" disabled={signingOut} onClick={signOut} title="Sign out" aria-label="Sign out">
          <Icon name="signOut" size={17} />
        </button>
      </div>
    </aside>

    <div className="admin-content">
      <header className="admin-topbar">
        <div className="admin-crumb">
          <span>Campus Matrix / Admin</span>
          <strong>{activeRoute?.label}</strong>
        </div>
      </header>
      <div className="admin-scroll-area"><Outlet /></div>
    </div>
  </div>
}
