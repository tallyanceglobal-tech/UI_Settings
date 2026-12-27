import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchUiConfig } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import BrandLogo from '../components/BrandLogo.jsx'
import DynamicEntityForm from '../components/DynamicEntityForm.jsx'
import { friendlyErrorMessage } from '../utils/friendlyError.js'
import './LoginPage.css'

const LOGIN_ENTITY =
  import.meta.env.VITE_LOGIN_ENTITY_NAME || 'USER_LOGIN'
const REMEMBER_KEY = 'tallyance.login.rememberedUsername'
const FEATURE_ROTATE_MS = 6000

const FEATURE_SLIDES = [
  {
    id: 'role-menus',
    heading: 'Role-based menus for your workspace',
    description:
      'Tallyance opens the menus assigned to the signed-in role, so each user sees the options configured for them.',
    cards: [
      { items: ['Assigned menus', 'Role access', 'Tenant setup'] },
      { items: ['Signed-in user', 'Role', 'Permissions'], featured: true },
      { items: ['Workspace', 'Catalog', 'Sequence'] },
    ],
  },
  {
    id: 'settings-catalog',
    heading: 'Settings catalog from tenant configuration',
    description:
      'After sign-in, groups and items come from the tenant catalog in the configured sequence.',
    cards: [
      { items: ['Catalog groups', 'Catalog items', 'Role checks'] },
      { items: ['Tenant setup', 'Lookups', 'Preferences'], featured: true },
      { items: ['Menus', 'Settings', 'Workspace'] },
    ],
  },
  {
    id: 'orders-billing',
    heading: 'Operational records in one workspace',
    description:
      'Teams can review commercial setup and related records from the menus assigned to their role.',
    cards: [
      { items: ['Service details', 'Customer source', 'Status'] },
      { items: ['Billing cycle', 'Invoice rules', 'Payment terms'], featured: true },
      { items: ['Customer class', 'Product', 'Price list'] },
    ],
  },
]

function FeatureCheck() {
  return (
    <span className="login-feature-check" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
        <path
          d="M3.2 8.2 6.4 11.3 12.8 4.6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

function LoginFeatureShowcase() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const slide = FEATURE_SLIDES[index]

  useEffect(() => {
    if (paused) return undefined
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return undefined

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % FEATURE_SLIDES.length)
    }, FEATURE_ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [paused])

  return (
    <div
      className="login-feature"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="login-feature-cards" aria-hidden="true">
        {slide.cards.map((card, cardIndex) => (
          <div
            key={`${slide.id}-${cardIndex}`}
            className={`login-feature-card${card.featured ? ' is-featured' : ''}`}
          >
            {card.featured || cardIndex === 0 ? <FeatureCheck /> : null}
            <ul>
              {card.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {!card.featured && cardIndex === 2 ? <FeatureCheck /> : null}
          </div>
        ))}
      </div>

      <div className="login-feature-copy">
        <h2>{slide.heading}</h2>
        <p>{slide.description}</p>
      </div>

      <div className="login-feature-dots" role="tablist" aria-label="Tallyance features">
        {FEATURE_SLIDES.map((item, dotIndex) => {
          const selected = dotIndex === index
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={item.heading}
              className={`login-feature-dot${selected ? ' is-active' : ''}`}
              onClick={() => setIndex(dotIndex)}
            />
          )
        })}
      </div>
    </div>
  )
}

function readRememberedUsername() {
  try {
    return localStorage.getItem(REMEMBER_KEY) || ''
  } catch {
    return ''
  }
}

function writeRememberedUsername(username) {
  try {
    if (username) localStorage.setItem(REMEMBER_KEY, username)
    else localStorage.removeItem(REMEMBER_KEY)
  } catch {
    // Ignore storage failures; login still proceeds.
  }
}

function pickUsername(values) {
  const keys = ['username', 'userName', 'user_name', 'email', 'loginId', 'login_id']
  for (const key of keys) {
    const value = values?.[key]
    if (value != null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth()
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const rememberedUsername = useMemo(() => readRememberedUsername(), [])
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedUsername))
  const submitLock = useRef(false)

  const initialValues = useMemo(
    () => (rememberedUsername ? { username: rememberedUsername } : {}),
    [rememberedUsername],
  )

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
    if (submitLock.current) return
    submitLock.current = true
    setSubmitError('')
    setSubmitting(true)
    try {
      await login(values)
      writeRememberedUsername(rememberMe ? pickUsername(values) : '')
    } catch (err) {
      setSubmitError(friendlyErrorMessage(err, 'Login failed. Please try again.'))
    } finally {
      submitLock.current = false
      setSubmitting(false)
    }
  }

  if (isAuthenticated) {
    return null
  }

  const heading =
    config?.tabs?.find((tab) => tab.visible !== 'N')?.prompt ||
    config?.prompt ||
    'Sign In'

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-panel">
          <BrandLogo variant="full" className="brand-logo-login" />
          <h1 className="login-heading">{heading}</h1>

          {loading ? <div className="state">Loading login form…</div> : null}
          {!loading && error ? <div className="state error">{error}</div> : null}
          {!loading && !error && config ? (
            <>
              <DynamicEntityForm
                config={config}
                variant="login"
                submitLabel={submitting ? 'Signing in…' : 'Sign In'}
                showReset={false}
                submitDisabled={submitting}
                initialValues={initialValues}
                rememberMe={rememberMe}
                onRememberMeChange={setRememberMe}
                onSubmit={handleLoginSubmit}
              />
              {submitError ? (
                <div className="state error login-submit-error">{submitError}</div>
              ) : null}
            </>
          ) : null}

          <p className="login-copyright">© {new Date().getFullYear()} Tallyance Global. All rights reserved.</p>
        </div>

        <div className="login-hero">
          <img
            className="login-hero-image"
            src={`${import.meta.env.BASE_URL}brand/login-bg.jpg`}
            alt=""
          />
          <LoginFeatureShowcase />
        </div>
      </div>
    </div>
  )
}
