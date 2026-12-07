import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { setSession } from '@/features/auth/authSlice'
import authApi from '@/api/authApi'
import CreatorAuthLayout from './CreatorAuthLayout'

export default function RegisterPage() {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (loading) return
    const { name, email, college, password, confirmPassword } = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if ([...password].length < 15) {
      setError('Use a password with at least 15 characters.')
      return
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError('Use a shorter password. The maximum is 72 bytes.')
      return
    }

    setLoading(true)
    const result = await authApi.register({ name, email, college, password })
    setLoading(false)
    if (result.success && result.data?.token) {
      dispatch(setSession(result.data))
      navigate('/creator/projects', { replace: true })
    } else {
      setError(result.error || result.message || 'Could not create your account. Please try again.')
    }
  }

  return (
    <CreatorAuthLayout>
      <div className="cm-auth-card">
        <header><p className="cm-auth-kicker">Creator access</p><h1>Request <span>access.</span></h1><p className="cm-auth-sub">An administrator will review your request.</p></header>
        {error && <p className="cm-notice" role="alert">{error}</p>}
        <form onSubmit={submit} className="cm-auth-form">
          <label>Full name
            <input className="cm-input" name="name" autoComplete="name" maxLength={255} placeholder="Aarav Sharma" required />
          </label>
          <label>Email address
            <input className="cm-input" name="email" type="email" autoComplete="email" maxLength={255} placeholder="you@university.edu" required />
          </label>
          <label>University
            <input className="cm-input" name="college" autoComplete="organization" maxLength={255} placeholder="Your university" required />
          </label>
          <label>Password
            <input className="cm-input" name="password" type="password" autoComplete="new-password" minLength={15} required />
            <small>Use at least <span className="cm-auth-hl">15 characters</span>.</small>
          </label>
          <label>Confirm password
            <input className="cm-input" name="confirmPassword" type="password" autoComplete="new-password" required />
          </label>
          <button className="cm-button cm-button-primary" type="submit" disabled={loading}>
            {loading && <span className="cm-spinner" />}{loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="cm-auth-footer">Already have an account? <Link className="cm-link" to="/login">Sign in</Link></p>
      </div>
    </CreatorAuthLayout>
  )
}
