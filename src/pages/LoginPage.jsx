import { useEffect, useState } from 'react'
import { fetchUiConfig } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import BrandLogo from '../components/BrandLogo.jsx'
import DynamicEntityForm from '../components/DynamicEntityForm.jsx'
import './LoginPage.css'

const LOGIN_ENTITY =
  import.meta.env.VITE_LOGIN_ENTITY_NAME || 'USER_LOGIN'

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth()
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadLogin() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchUiConfig({ entityName: LOGIN_ENTITY })
        if (cancelled) return
        const entity = Array.isArray(data) ? data[0] : data
        if (!entity) {
          throw new Error('Login form is not available right now.')
        }
        setConfig(entity)
      } catch (err) {
        if (!cancelled) {
          setConfig(null)
          const raw = err.message || ''
          const friendly =
            /entityName=|404|not found/i.test(raw)
              ? 'Login form is not available right now.'
              : raw || 'Failed to load the login form.'
          setError(friendly)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadLogin()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLoginSubmit(values) {
    setSubmitError('')
    setSubmitting(true)
    try {
      await login(values)
    } catch (err) {
      setSubmitError(err.message || 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  if (isAuthenticated) {
    return null
  }

  return (
    <div className="login-shell">
      <img
        className="login-bg"
        src={`${import.meta.env.BASE_URL}brand/login-bg.jpg`}
        alt=""
        aria-hidden="true"
      />

      <div className="login-card">
        <BrandLogo variant="full" className="brand-logo-login" />
        <p className="login-brand-tag">Sign in to continue</p>

        {loading ? <div className="state">Loading login form…</div> : null}
        {!loading && error ? <div className="state error">{error}</div> : null}
        {!loading && !error && config ? (
          <>
            <DynamicEntityForm
              config={config}
              variant="login"
              submitLabel={submitting ? 'Signing in…' : 'Sign in'}
              showReset={false}
              onSubmit={handleLoginSubmit}
            />
            {submitError ? (
              <div className="state error login-submit-error">{submitError}</div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}
