import { useEffect, useMemo, useState } from 'react'
import {
  createLookupType,
  createLookupValue,
  fetchLookupTypes,
  fetchLookupValues,
  updateLookupValue,
} from '../api.js'
import RecordModal from '../components/RecordModal.jsx'
import { isPermissionReadOnly } from '../dao/sessionBootstrap.js'
import { navigateHash } from '../hooks/useHashRoute.js'
import {
  LANGUAGE_OPTIONS,
  flagValue,
  formatLookupDate,
  isEnabledFlag,
} from '../utils/coreLookup.js'
import { friendlyErrorMessage } from '../utils/friendlyError.js'
import './WorkspacePage.css'
import './CoreLookupPage.css'

const EMPTY_FORM = {
  lookupCode: '',
  meaning: '',
  description: '',
  enabledFlag: true,
  language: '',
  applicationId: '',
  attribute1: '',
  attribute2: '',
  attribute3: '',
  attribute4: '',
  attribute5: '',
  attribute6: '',
  attribute7: '',
  attribute8: '',
  attribute9: '',
  attribute10: '',
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 20h4.2L19.4 8.8a1.8 1.8 0 0 0 0-2.5l-1.7-1.7a1.8 1.8 0 0 0-2.5 0L4 15.8V20z" />
      <path d="M13.8 6.2 17.8 10.2" />
    </svg>
  )
}

function formFromRecord(record) {
  return {
    lookupCode: record?.lookupCode || '',
    meaning: record?.meaning || '',
    description: record?.description || record?.meaning || '',
    enabledFlag: isEnabledFlag(record?.enabledFlag ?? 'Y'),
    language: record?.language || '',
    applicationId: record?.applicationId ?? record?.viewApplicationId ?? '',
    attribute1: record?.attribute1 || '',
    attribute2: record?.attribute2 || '',
    attribute3: record?.attribute3 || '',
    attribute4: record?.attribute4 || '',
    attribute5: record?.attribute5 || '',
    attribute6: record?.attribute6 || '',
    attribute7: record?.attribute7 || '',
    attribute8: record?.attribute8 || '',
    attribute9: record?.attribute9 || '',
    attribute10: record?.attribute10 || '',
  }
}

function validateForm(values) {
  if (!String(values.lookupCode || '').trim()) return 'Lookup Code is required.'
  if (!String(values.meaning || '').trim()) return 'Meaning is required.'
  if (!String(values.description || '').trim()) return 'Description is required.'
  if (!String(values.language || '').trim()) return 'Language is required.'
  if (String(values.applicationId ?? '').trim() !== '' && !Number.isFinite(Number(values.applicationId))) {
    return 'Application ID must be a number.'
  }
  return ''
}

function payloadFromForm(values, lookupType) {
  return {
    lookupType,
    lookupCode: String(values.lookupCode || '').trim(),
    meaning: String(values.meaning || '').trim(),
    description: String(values.description || '').trim(),
    enabledFlag: flagValue(values.enabledFlag),
    language: String(values.language || '').trim(),
    applicationId: String(values.applicationId ?? '').trim() === '' ? null : Number(values.applicationId),
    attribute1: String(values.attribute1 || '').trim(),
    attribute2: String(values.attribute2 || '').trim(),
    attribute3: String(values.attribute3 || '').trim(),
    attribute4: String(values.attribute4 || '').trim(),
    attribute5: String(values.attribute5 || '').trim(),
    attribute6: String(values.attribute6 || '').trim(),
    attribute7: String(values.attribute7 || '').trim(),
    attribute8: String(values.attribute8 || '').trim(),
    attribute9: String(values.attribute9 || '').trim(),
    attribute10: String(values.attribute10 || '').trim(),
  }
}

export default function CoreLookupPage({ menuId, lookupType = null, perName = null }) {
  const canWrite = !isPermissionReadOnly(perName)
  const typeKey = lookupType ? String(lookupType) : ''

  if (typeKey) {
    return <LookupValuesView menuId={menuId} lookupType={typeKey} canWrite={canWrite} />
  }
  return <LookupTypesView menuId={menuId} canWrite={canWrite} />
}

function LookupTypesView({ menuId, canWrite }) {
  const [types, setTypes] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function loadTypes() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchLookupTypes({ force: reloadToken > 0 })
        if (!cancelled) setTypes(Array.isArray(data?.data) ? data.data : [])
      } catch (err) {
        if (!cancelled) {
          setTypes([])
          setError(friendlyErrorMessage(err, 'Unable to load lookup types. Please try again.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadTypes()
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  const query = search.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!query) return types
    return types.filter((row) =>
      [row.lookupType, row.lookupName, row.purpose]
        .some((value) => String(value || '').toLowerCase().includes(query)),
    )
  }, [types, query])

  function openType(type) {
    if (!type) return
    navigateHash(`/menu/${menuId}/${encodeURIComponent(type)}`)
  }

  return (
    <section className="entity-panel core-lookup-page">
      <header className="entity-header">
        <div className="entity-header-row">
          <h1>Manage Lookups</h1>
          {canWrite ? (
            <button type="button" className="btn primary" onClick={() => setCreating(true)}>
              Add Lookup Type
            </button>
          ) : null}
        </div>
      </header>

      <div className="entity-grid-panel">
        <div className="core-lookup-search-block">
          <p className="core-lookup-search-label">Search Lookup Type</p>
          <form
            className="entity-grid-toolbar"
            onSubmit={(event) => {
              event.preventDefault()
            }}
          >
            <div className="entity-grid-search">
              <label>
                <span className="sr-only">Lookup Type</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Lookup Type"
                  aria-label="Lookup Type"
                />
              </label>
              <button type="submit" className="btn ghost entity-grid-search-btn" aria-label="Search" title="Search">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <circle cx="11" cy="11" r="6.2" />
                  <path d="M16 16.2 20 20.2" />
                </svg>
              </button>
            </div>
          </form>
        </div>

        {loading ? <div className="state entity-grid-status">Loading lookup types…</div> : null}
        {error ? <div className="state error entity-grid-status">{error}</div> : null}

        {!loading && !error ? (
          filtered.length === 0 ? (
            <p className="entity-grid-empty">
              {types.length === 0 ? 'No lookup types found.' : 'No lookup types match your search.'}
            </p>
          ) : (
            <div className="entity-grid-scroll">
              <table className="entity-grid">
                <thead>
                  <tr>
                    <th className="entity-grid-actions">Actions</th>
                    <th>Lookup Type</th>
                    <th>Lookup Name</th>
                    <th>Purpose</th>
                    <th>Values</th>
                    <th>Editable</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.lookupType}>
                      <td className="entity-grid-actions">
                        {row.editable ? (
                          <button
                            type="button"
                            className="core-lookup-icon-btn"
                            aria-label={`Open ${row.lookupType}`}
                            title="Open"
                            onClick={() => openType(row.lookupType)}
                          >
                            <PencilIcon />
                          </button>
                        ) : null}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="entity-grid-link"
                          onClick={() => openType(row.lookupType)}
                        >
                          {row.lookupType}
                        </button>
                      </td>
                      <td>{row.lookupName || ''}</td>
                      <td>{row.purpose || ''}</td>
                      <td>{row.valueCount ?? 0}</td>
                      <td>
                        <input type="checkbox" checked={Boolean(row.editable)} readOnly aria-label="Editable" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : null}
      </div>

      {creating ? (
        <LookupTypeEditor
          onClose={() => setCreating(false)}
          onSaved={(created) => {
            setCreating(false)
            setReloadToken((value) => value + 1)
            if (created?.lookupType) openType(created.lookupType)
          }}
        />
      ) : null}
    </section>
  )
}

function LookupValuesView({ menuId, lookupType, canWrite }) {
  const [typeInfo, setTypeInfo] = useState(null)
  const [records, setRecords] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function loadValues() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchLookupValues(lookupType, { force: reloadToken > 0 })
        if (!cancelled) {
          setRecords(Array.isArray(data?.data) ? data.data : [])
          setTypeInfo({
            lookupType: data?.lookupType || lookupType,
            lookupName: data?.lookupName || lookupType,
            editable: data?.editable !== false,
            valueCount: data?.valueCount ?? data?.totalElements ?? (Array.isArray(data?.data) ? data.data.length : 0),
          })
        }
      } catch (err) {
        if (!cancelled) {
          setRecords([])
          setError(friendlyErrorMessage(err, 'Unable to load lookup values. Please try again.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadValues()
    return () => {
      cancelled = true
    }
  }, [lookupType, reloadToken])

  const query = search.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!query) return records
    return records.filter((row) =>
      [row.lookupCode, row.meaning, row.description]
        .some((value) => String(value || '').toLowerCase().includes(query)),
    )
  }, [records, query])

  const typeEditable = typeInfo?.editable !== false
  const allowWrite = canWrite && typeEditable

  function goBack() {
    navigateHash(`/menu/${menuId}`)
  }

  function openAdd() {
    setEditor({ mode: 'add', record: null })
  }

  function openEdit(record) {
    setEditor({ mode: 'edit', record })
  }

  return (
    <section className="entity-panel core-lookup-page">
      <header className="entity-header">
        <div className="entity-header-row">
          <h1>{lookupType}</h1>
          <div className="core-lookup-header-actions">
            {allowWrite ? (
              <button type="button" className="btn primary" onClick={openAdd}>
                Add
              </button>
            ) : null}
            <button type="button" className="btn ghost" onClick={goBack}>
              Cancel
            </button>
          </div>
        </div>
        {typeInfo ? (
          <p className="meta">
            <span>{typeInfo.valueCount} lookup value{typeInfo.valueCount === 1 ? '' : 's'}</span>
          </p>
        ) : null}
      </header>

      <div className="entity-grid-panel">
        <div className="core-lookup-search-block">
          <p className="core-lookup-search-label">Search Lookup Values</p>
          <form className="entity-grid-toolbar" onSubmit={(event) => event.preventDefault()}>
            <div className="entity-grid-search">
              <label>
                <span className="sr-only">Lookup Code, Meaning, Description</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Lookup Code, Meaning, Description"
                  aria-label="Lookup Code, Meaning, Description"
                />
              </label>
              <button type="submit" className="btn ghost entity-grid-search-btn" aria-label="Search" title="Search">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <circle cx="11" cy="11" r="6.2" />
                  <path d="M16 16.2 20 20.2" />
                </svg>
              </button>
            </div>
          </form>
        </div>

        {loading ? <div className="state entity-grid-status">Loading lookup values…</div> : null}
        {error ? <div className="state error entity-grid-status">{error}</div> : null}

        {!loading && !error ? (
          filtered.length === 0 ? (
            <p className="entity-grid-empty">
              {records.length === 0 ? 'No lookup values found.' : 'No lookup values match your search.'}
            </p>
          ) : (
            <div className="entity-grid-scroll">
              <table className="entity-grid">
                <thead>
                  <tr>
                    <th>Lookup Code</th>
                    <th>Meaning</th>
                    <th>Description</th>
                    <th>Enabled Flag</th>
                    <th>Active Start Date</th>
                    <th>Active End Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.lookupValueId || row.lookupCode}>
                      <td>
                        {allowWrite ? (
                          <button
                            type="button"
                            className="entity-grid-link"
                            onClick={() => openEdit(row)}
                          >
                            {row.lookupCode}
                          </button>
                        ) : (
                          row.lookupCode
                        )}
                      </td>
                      <td>{row.meaning || ''}</td>
                      <td>{row.description || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          checked={isEnabledFlag(row.enabledFlag)}
                          readOnly
                          aria-label="Enabled Flag"
                        />
                      </td>
                      <td>{formatLookupDate(row.startDateActive)}</td>
                      <td>{formatLookupDate(row.endDateActive)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : null}
      </div>

      {editor ? (
        <LookupValueEditor
          mode={editor.mode}
          lookupType={lookupType}
          record={editor.record}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null)
            setReloadToken((value) => value + 1)
          }}
        />
      ) : null}
    </section>
  )
}

function LookupValueEditor({ mode, lookupType, record, onClose, onSaved }) {
  const [values, setValues] = useState(() => (mode === 'edit' ? formFromRecord(record) : { ...EMPTY_FORM, enabledFlag: true }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const title = mode === 'edit' ? (record?.lookupCode || 'Lookup Value') : 'New Code Value'

  function updateField(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function onSubmit(event) {
    event.preventDefault()
    const message = validateForm(values)
    if (message) {
      setError(message)
      return
    }
    setSaving(true)
    setError('')
    try {
      const body = payloadFromForm(values, lookupType)
      if (mode === 'edit') {
        await updateLookupValue(record.lookupValueId, body)
      } else {
        await createLookupValue(body)
      }
      onSaved()
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Unable to save the lookup value. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  const languageOptions = LANGUAGE_OPTIONS.some((option) => option.value === values.language) || !values.language
    ? LANGUAGE_OPTIONS
    : [...LANGUAGE_OPTIONS, { value: values.language, label: values.language }]

  return (
    <RecordModal title={title} onClose={onClose} extraWide className="is-lookup-dialog">
      <form className="entity-form core-lookup-form" onSubmit={onSubmit}>
        <div className="fields-grid">
          <label className="field">
            <span className="field-label">Lookup Code<em>*</em></span>
            <input
              className="field-control"
              value={values.lookupCode}
              onChange={(event) => updateField('lookupCode', event.target.value)}
              placeholder="Lookup Code"
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Description<em>*</em></span>
            <input
              className="field-control"
              value={values.description}
              onChange={(event) => updateField('description', event.target.value)}
              placeholder="Description"
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Meaning<em>*</em></span>
            <input
              className="field-control"
              value={values.meaning}
              onChange={(event) => updateField('meaning', event.target.value)}
              placeholder="Meaning"
              required
            />
          </label>
          <label className="field field-boolean">
            <span className="field-label">Enabled Flag</span>
            <input
              className="field-checkbox"
              type="checkbox"
              checked={Boolean(values.enabledFlag)}
              onChange={(event) => updateField('enabledFlag', event.target.checked)}
            />
          </label>
          <label className="field">
            <span className="field-label">Language<em>*</em></span>
            <select
              className="field-control"
              value={values.language}
              onChange={(event) => updateField('language', event.target.value)}
              required
            >
              <option value="">Please Select</option>
              {languageOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Application ID</span>
            <input
              className="field-control"
              value={values.applicationId}
              onChange={(event) => updateField('applicationId', event.target.value)}
              placeholder="Application ID"
            />
          </label>
          {Array.from({ length: 10 }, (_, index) => {
            const name = `attribute${index + 1}`
            return (
              <label className="field" key={name}>
                <span className="field-label">Attribute{index + 1}</span>
                <input
                  className="field-control"
                  value={values[name]}
                  onChange={(event) => updateField(name, event.target.value)}
                  placeholder={`Attribute${index + 1}`}
                />
              </label>
            )
          })}
        </div>

        {error ? <div className="state error entity-form-status">{error}</div> : null}

        <div className="form-actions">
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </RecordModal>
  )
}

function LookupTypeEditor({ onClose, onSaved }) {
  const [values, setValues] = useState({ lookupType: '', lookupName: '', purpose: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function updateField(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function onSubmit(event) {
    event.preventDefault()
    const lookupType = String(values.lookupType || '').trim()
    if (!lookupType) {
      setError('Lookup Type is required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const created = await createLookupType({
        lookupType,
        lookupName: String(values.lookupName || '').trim() || lookupType,
        purpose: String(values.purpose || '').trim() || String(values.lookupName || '').trim() || lookupType,
        language: 'US',
      })
      onSaved(created)
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Unable to save the lookup type. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <RecordModal title="New Lookup Type" onClose={onClose} className="is-lookup-type-dialog">
      <form className="entity-form core-lookup-form" onSubmit={onSubmit}>
        <div className="fields-grid">
          <label className="field">
            <span className="field-label">Lookup Type<em>*</em></span>
            <input
              className="field-control"
              value={values.lookupType}
              onChange={(event) => updateField('lookupType', event.target.value)}
              placeholder="Lookup Type"
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Lookup Name</span>
            <input
              className="field-control"
              value={values.lookupName}
              onChange={(event) => updateField('lookupName', event.target.value)}
              placeholder="Lookup Name"
            />
          </label>
          <label className="field">
            <span className="field-label">Purpose</span>
            <input
              className="field-control"
              value={values.purpose}
              onChange={(event) => updateField('purpose', event.target.value)}
              placeholder="Purpose"
            />
          </label>
        </div>

        {error ? <div className="state error entity-form-status">{error}</div> : null}

        <div className="form-actions">
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </RecordModal>
  )
}
