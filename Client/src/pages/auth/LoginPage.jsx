import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { setSession } from '@/features/auth/authSlice'
import authApi from '@/api/authApi'
import CreatorAuthLayout from './CreatorAuthLayout'

export default function LoginPage() {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (loading) return
    const fields = new FormData(event.currentTarget)
    setError('')
    setLoading(true)
    const result = await authApi.login({ email: fields.get('email'), password: fields.get('password') })
    setLoading(false)
    if (result.success && result.data?.token) {
      dispatch(setSession(result.data))
      navigate(result.data.user?.role === 'admin' ? '/admin/analytics' : '/creator/projects', { replace: true })
    } else {
      setError(result.error || result.message || 'Could not sign in. Please try again.')
    }
  }

  return (
    <CreatorAuthLayout>
      <div className="cm-auth-card">
        <header><p className="cm-auth-kicker">Welcome back</p><h1>Sign <span>in.</span></h1><p className="cm-auth-sub">Open your Campus Matrix workspace.</p></header>
        {error && <p className="cm-notice" role="alert">{error}</p>}
        <form onSubmit={submit} className="cm-auth-form">
          <label>Email address
            <input className="cm-input" name="email" type="email" autoComplete="email" placeholder="you@university.edu" required />
          </label>
          <label>Password
            <input className="cm-input" name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="cm-button cm-button-primary" type="submit" disabled={loading}>
            {loading && <span className="cm-spinner" />}{loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="cm-auth-footer">New to the workspace? <Link className="cm-link" to="/register">Request creator access</Link></p>
      </div>
    </CreatorAuthLayout>
  )
}
