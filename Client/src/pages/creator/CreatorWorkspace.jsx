import { useCallback, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { NavLink, Navigate, Outlet } from 'react-router-dom'
import axiosClient from '@/api/axiosClient'
import authApi from '@/api/authApi'
import { logout, setUser } from '@/features/auth/authSlice'
import Brand, { Icon } from '@/components/layout/Brand'

export default function CreatorWorkspace() {
  const dispatch = useDispatch()
  const token = useSelector((state) => state.auth.token)
  const role = useSelector((state) => state.auth.user?.role)
  const [user, setProfile] = useState(null)
  const [university, setUniversity] = useState('')
  const [busy, setBusy] = useState(true)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  const saveProfile = useCallback((profile) => {
    if (!localStorage.getItem('token')) return
    setProfile(profile)
    setUniversity(profile.college || '')
    localStorage.setItem('user', JSON.stringify(profile))
    dispatch(setUser(profile))
  }, [dispatch])

  const refresh = useCallback(async (signal) => {
    setBusy(true)
    setError('')
    try {
      const { data } = await axiosClient.get('/auth/profile', { signal })
      if (!signal?.aborted) saveProfile(data.data.user)
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError.response?.data?.message || requestError.message)
    } finally {
      if (!signal?.aborted) setBusy(false)
    }
  }, [saveProfile])

  useEffect(() => {
    if (!token || role === 'admin') return
    const controller = new AbortController()
    refresh(controller.signal)
    return () => controller.abort()
  }, [token, role, refresh])

  async function apply(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await axiosClient.post('/auth/creator-request', { college: university })
      saveProfile(data.data.user)
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setSigningOut(true)
    await authApi.logout()
    dispatch(logout())
    setProfile(null)
    setSigningOut(false)
  }

  if (!token) return <Navigate to="/login" replace />
  if (role === 'admin') return <Navigate to="/admin/analytics" replace />
  const creatorStatus = user?.creator_status
  const approved = user?.role === 'creator' && creatorStatus === 'approved'
  return (
    <div className="cm-workspace">
      <header className="cm-workspace-nav">
        <Brand to="/creator/projects" />
        <nav aria-label="Workspace">
          {approved && <NavLink to="/creator/projects"><Icon name="map" size={17} />Projects</NavLink>}
        </nav>
        <button type="button" className="cm-button" onClick={signOut} disabled={signingOut}>
          <Icon name="signOut" size={17} />{signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </header>
      {approved ? <Outlet /> : (busy && !user && !error ? <div className="cm-loading" role="status" aria-label="Checking creator access">
        <span className="cm-loading-orbit" aria-hidden="true" />
        <strong>Checking creator access</strong>
        <p>Talking to the campus service…</p>
        <span className="cm-loading-dots" aria-hidden="true"><i /><i /><i /></span>
      </div> : <main className="container-page py-14 max-w-xl cm-enter">
      <div className="card-lg space-y-4">
        <h1 className="text-2xl">
          {creatorStatus === 'pending' ? 'Creator approval pending'
            : creatorStatus === 'declined' ? 'Creator request declined' : 'Campus creator workspace'}
        </h1>
        {busy && user && !error && <p role="status" className="creator-mini"><span className="cm-spinner" />Refreshing status…</p>}
        {error && <p className="text-red-300" role="alert">{error}</p>}
        {creatorStatus === 'pending' && <p>Your request for {user.college} is waiting for an administrator to review it.</p>}
        {(creatorStatus === 'unrequested' || creatorStatus === 'declined') && (
          <form onSubmit={apply} className="grid gap-3">
            <label className="grid gap-1">University
              <input value={university} onChange={(event) => setUniversity(event.target.value)} maxLength={255} required className="bg-page rounded border p-2" />
            </label>
            <button className="bg-blue-primary rounded p-2" disabled={busy || signingOut}>Request creator access</button>
          </form>
        )}
        <button className="cm-button" onClick={() => refresh()} disabled={busy || signingOut}>Refresh status</button>
      </div>
      </main>)}
    </div>
  )
}
