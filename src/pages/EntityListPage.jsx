import { useEffect, useState } from 'react'
import { entityApiKey, fetchEntityRecords } from '../api.js'
import EntityRecordsGrid from '../components/EntityRecordsGrid.jsx'
import { navigateHash } from '../hooks/useHashRoute.js'
import { friendlyFormError } from '../utils/friendlyError.js'
import { moduleLabel } from '../utils/moduleLabel.js'

export default function EntityListPage({ config, menuId, firstTabOnly = false }) {
  const entityKey = entityApiKey(config)
  const [records, setRecords] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!entityKey) return undefined
    let cancelled = false
    async function loadRecords() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchEntityRecords(entityKey)
        if (!cancelled) setRecords(Array.isArray(data) ? data : [])
      } catch (err) {
        if (!cancelled) {
          setRecords([])
          setError(friendlyFormError(err, config, 'Unable to load records. Please try again.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadRecords()
    return () => {
      cancelled = true
    }
  }, [entityKey])

  function openAdd() {
    navigateHash(`/menu/${menuId}/new`)
  }

  function openRecord(id) {
    if (!id) return
    navigateHash(`/menu/${menuId}/${encodeURIComponent(id)}`)
  }

  if (!config) return null

  return (
    <section className="entity-panel">
      <header className="entity-header">
        <div>
          <h1>{moduleLabel(config)}</h1>
        </div>
      </header>

      {loading ? <div className="state entity-grid-status">Loading records…</div> : null}
      {!loading ? (
        <EntityRecordsGrid
          config={config}
          records={records}
          selectedId=""
          search={search}
          onSearchChange={setSearch}
          onAdd={openAdd}
          addLabel={`Add ${moduleLabel(config)}`}
          onOpen={openRecord}
          firstTabOnly={firstTabOnly}
        />
      ) : null}
      {error ? <div className="state error entity-grid-status">{error}</div> : null}
    </section>
  )
}
