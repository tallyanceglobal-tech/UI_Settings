import { useEffect, useState } from 'react'
import { fetchUiConfig } from './api.js'
import DynamicEntityForm from './components/DynamicEntityForm.jsx'
import './App.css'

export default function App() {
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
        const list = Array.isArray(data) ? data : [data]
        setEntities(list)
        setSelectedId(list[0] ? String(list[0].configEntityId) : '')
      } catch (err) {
        if (!cancelled) {
          setEntities([])
          setSelectedId('')
          setError(err.message || 'Failed to load UI config')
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

  const selected =
    entities.find((e) => String(e.configEntityId) === String(selectedId)) || null

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">Q</span>
          <div>
            <strong>QBILL</strong>
            <small>UI Settings</small>
          </div>
        </div>

        <label className="entity-menu">
          <span>Entity menu</span>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={loading || entities.length === 0}
            aria-label="Select UI config entity"
          >
            {entities.length === 0 ? (
              <option value="">No entities loaded</option>
            ) : (
              entities.map((entity) => (
                <option key={entity.configEntityId} value={String(entity.configEntityId)}>
                  {entity.entityName || entity.name || entity.prompt} (#{entity.configEntityId})
                </option>
              ))
            )}
          </select>
        </label>

        <p className="topbar-note">
          All {entities.length || 0} entities from <code>{import.meta.env.VITE_API_BASE}</code>
        </p>
      </header>

      <main className="main">
        {loading ? <div className="state">Loading all UI configs…</div> : null}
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
