import { useEffect, useMemo, useState } from 'react'
import { fetchUiConfig } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import useHashRoute from '../hooks/useHashRoute.js'
import DynamicEntityForm from '../components/DynamicEntityForm.jsx'
import HomePage from '../pages/HomePage.jsx'
import Sidebar from './Sidebar.jsx'
import { moduleLabel } from '../utils/moduleLabel.js'
import './AppShell.css'

const LOGIN_ENTITY =
  import.meta.env.VITE_LOGIN_ENTITY_NAME || 'USER_LOGIN'

export default function AppShell() {
  const { user, logout } = useAuth()
  const route = useHashRoute()
  const [entities, setEntities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadAll() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchUiConfig()
        if (cancelled) return
        const list = (Array.isArray(data) ? data : [data]).filter(
          (e) => String(e?.entityName || '').toUpperCase() !== LOGIN_ENTITY.toUpperCase(),
        )
        setEntities(list)
      } catch (err) {
        if (!cancelled) {
          setEntities([])
          setError(err.message || 'Failed to load workspace')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadAll()
    return () => {
      cancelled = true
    }
  }, [])

  const selected = useMemo(() => {
    if (route.view !== 'entity') return null
    return entities.find((e) => String(e.configEntityId) === String(route.entityId)) || null
  }, [entities, route])

  return (
    <div className="app-frame">
      <Sidebar
        entities={entities}
        route={route}
        query={query}
        onQueryChange={setQuery}
        collapsed={collapsed}
        onToggle={() => setCollapsed((v) => !v)}
      />

      <div className="app-main">
        <header className="app-topbar">
          <div>
            <p className="app-topbar-kicker">Workspace</p>
            <h1 className="app-topbar-title">
              {route.view === 'home'
                ? 'Home'
                : selected
                  ? moduleLabel(selected)
                  : 'Module'}
            </h1>
          </div>

          <div className="app-topbar-right">
            <p className="app-topbar-note">
              {entities.length} {entities.length === 1 ? 'module' : 'modules'}
            </p>
            <div className="topbar-user" tabIndex={0}>
              <span className="topbar-user-avatar" aria-hidden="true">
                {(user?.username || 'U').slice(0, 1).toUpperCase()}
              </span>
              <div className="topbar-user-panel" role="menu" aria-label="Account menu">
                <div className="topbar-user-meta">
                  <strong>{user?.username || 'User'}</strong>
                  <small>Signed in</small>
                </div>
                <button
                  type="button"
                  className="btn ghost topbar-logout"
                  role="menuitem"
                  onClick={logout}
                >
                  Log out
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="app-content">
          {loading ? <div className="state">Loading workspace…</div> : null}
          {!loading && error ? <div className="state error">{error}</div> : null}

          {!loading && !error && route.view === 'home' ? (
            <HomePage entities={entities} user={user} />
          ) : null}

          {!loading && !error && route.view === 'entity' && selected ? (
            <DynamicEntityForm key={selected.configEntityId} config={selected} />
          ) : null}

          {!loading && !error && route.view === 'entity' && !selected ? (
            <div className="state">Module not found. Choose another item from the side menu.</div>
          ) : null}
        </main>
      </div>
    </div>
  )
}
