import { useEffect, useMemo, useState } from 'react'
import { fetchUiConfig } from '../api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import BrandLogo from '../components/BrandLogo.jsx'
import DynamicEntityForm from '../components/DynamicEntityForm.jsx'

const LOGIN_ENTITY =
  import.meta.env.VITE_LOGIN_ENTITY_NAME || 'USER_LOGIN'

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const [entities, setEntities] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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
        setSelectedId(list[0] ? String(list[0].configEntityId) : '')
      } catch (err) {
        if (!cancelled) {
          setEntities([])
          setSelectedId('')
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

  const selected = useMemo(
    () => entities.find((e) => String(e.configEntityId) === String(selectedId)) || null,
    [entities, selectedId],
  )

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <BrandLogo variant="full" />
        </div>

        <label className="entity-menu">
          <span>Entity menu</span>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={loading || entities.length === 0}
            aria-label="Select module"
          >
            {entities.length === 0 ? (
              <option value="">No entities loaded</option>
            ) : (
              entities.map((entity) => (
                <option key={entity.configEntityId} value={String(entity.configEntityId)}>
                  {entity.prompt || entity.name || 'Module'}
                </option>
              ))
            )}
          </select>
        </label>

        <div className="topbar-actions">
          <p className="topbar-note">
            {user?.username ? (
              <>
                Signed in as <strong>{user.username}</strong>
              </>
            ) : (
              <>
                {entities.length || 0} modules
              </>
            )}
          </p>
          <button type="button" className="btn ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className="main">
        {loading ? <div className="state">Loading workspace…</div> : null}
        {!loading && error ? <div className="state error">{error}</div> : null}
        {!loading && !error && selected ? (
          <DynamicEntityForm key={selected.configEntityId} config={selected} />
        ) : null}
        {!loading && !error && !selected ? (
          <div className="state">Select an entity from the menu.</div>
        ) : null}
      </main>
    </div>
  )
}
