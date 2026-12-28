import { useEffect, useMemo, useState } from 'react'
import {
  createEntityRecord,
  entityApiKey,
  fetchEntityRecord,
  updateEntityRecord,
} from '../api.js'
import DynamicField from './DynamicField.jsx'
import {
  isBooleanField,
  isDateField,
  isDisabledField,
  isPasswordField,
  toBoolean,
  toDateInputValue,
} from '../utils/fieldTypes.js'
import { friendlyFormError } from '../utils/friendlyError.js'
import { validateForm } from '../utils/formValidation.js'
import { moduleLabel } from '../utils/moduleLabel.js'

function visibleFields(config) {
  return (config?.tabs || [])
    .filter((tab) => tab.visible !== 'N')
    .flatMap((tab) => tab.fields || [])
    .filter((field) => field.visible !== 'N' && field.fieldType !== 'HIDDEN' && !isDisabledField(field))
}

function recordIdOf(record, config) {
  if (!record) return ''
  if (record.id != null && record.id !== '') return String(record.id)
  const idField = visibleFields(config).find((field) =>
    String(field.javaName || '').toLowerCase().endsWith('id'),
  )
  if (idField && record[idField.javaName] != null) return String(record[idField.javaName])
  return ''
}

function payloadFromValues(config, values) {
  const body = {}
  for (const field of visibleFields(config)) {
    if (!field.javaName) continue
    if (isBooleanField(field)) {
      body[field.javaName] = toBoolean(values[field.javaName])
      continue
    }
    if (isDateField(field) && Object.prototype.hasOwnProperty.call(values, field.javaName)) {
      const dateValue = toDateInputValue(values[field.javaName])
      if (dateValue) body[field.javaName] = dateValue
      continue
    }
    if (isPasswordField(field)) {
      const passwordValue = values[field.javaName]
      if (passwordValue != null && String(passwordValue).trim() !== '') {
        body[field.javaName] = passwordValue
      }
      continue
    }
    if (Object.prototype.hasOwnProperty.call(values, field.javaName)) {
      body[field.javaName] = values[field.javaName]
    }
  }
  return body
}

function valuesFromRecord(config, record) {
  const next = { ...(record || {}) }
  for (const field of visibleFields(config)) {
    if (!field.javaName) continue
    if (isBooleanField(field)) {
      next[field.javaName] = toBoolean(record?.[field.javaName])
    } else if (isDateField(field)) {
      next[field.javaName] = toDateInputValue(record?.[field.javaName])
    } else if (isPasswordField(field)) {
      next[field.javaName] = ''
    }
  }
  return next
}

export default function DynamicEntityForm({
  config,
  variant = 'default',
  submitLabel = 'Save',
  showReset = true,
  onSubmit,
  submitDisabled = false,
  initialValues,
  rememberMe = false,
  onRememberMeChange,
  recordId = '',
  onBack,
  onSaved,
  presetValues = null,
  embedded = false,
}) {
  const tabs = useMemo(
    () => (config?.tabs || []).filter((t) => t.visible !== 'N'),
    [config],
  )

  const [activeTab, setActiveTab] = useState(tabs[0]?.tabName || '')
  const [values, setValues] = useState(() => ({ ...(initialValues || {}), ...(presetValues || {}) }))
  const [selectedId, setSelectedId] = useState(recordId ? String(recordId) : '')
  const [saving, setSaving] = useState(false)
  const [loadingRecord, setLoadingRecord] = useState(Boolean(recordId))
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const isLogin = variant === 'login'
  const entityKey = entityApiKey(config)
  const editing = Boolean(selectedId)
  const presetKey = JSON.stringify(presetValues || null)

  useEffect(() => {
    setActiveTab(tabs[0]?.tabName || '')
    setValues({ ...(initialValues || {}), ...(presetValues || {}) })
    setSelectedId(recordId ? String(recordId) : '')
    setStatus('')
    setError('')
  }, [config?.configEntityId, tabs, initialValues, recordId, presetKey])

  useEffect(() => {
    if (isLogin || !entityKey || !recordId) {
      setLoadingRecord(false)
      return undefined
    }
    let cancelled = false
    async function loadRecord() {
      setLoadingRecord(true)
      setError('')
      setStatus('')
      try {
        const record = await fetchEntityRecord(entityKey, recordId)
        if (!cancelled) {
          setSelectedId(String(recordId))
          setValues(valuesFromRecord(config, record))
        }
      } catch (err) {
        if (!cancelled) {
          setError(friendlyFormError(err, config, 'Unable to load this record. Please try again.'))
        }
      } finally {
        if (!cancelled) setLoadingRecord(false)
      }
    }
    loadRecord()
    return () => {
      cancelled = true
    }
  }, [entityKey, isLogin, recordId])

  const currentTab = tabs.find((t) => t.tabName === activeTab) || tabs[0]
  const showTabBar = !isLogin && tabs.length > 1

  function handleChange(javaName, next) {
    setValues((prev) => ({ ...prev, [javaName]: next }))
  }

  async function reloadRecord() {
    if (!selectedId) {
      setValues({})
      setStatus('')
      setError('')
      return
    }
    const record = await fetchEntityRecord(entityKey, selectedId, { force: true })
    setValues(valuesFromRecord(config, record))
    setStatus('')
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const validationError = validateForm(config, values, { editing })
    if (validationError) {
      setError(validationError)
      setStatus('')
      return
    }
    if (typeof onSubmit === 'function') {
      onSubmit(values)
      return
    }
    if (isLogin) return

    setSaving(true)
    setError('')
    setStatus('')
    try {
      const body = { ...payloadFromValues(config, values), ...(presetValues || {}) }
      const saved = selectedId
        ? await updateEntityRecord(entityKey, selectedId, body)
        : await createEntityRecord(entityKey, body)
      const nextId = recordIdOf(saved, config)
      setSelectedId(nextId)
      setValues(valuesFromRecord(config, saved || body))
      setStatus(selectedId ? 'Record updated.' : 'Record saved.')
      onSaved?.(nextId, saved)
    } catch (err) {
      setError(friendlyFormError(err, config, 'Please check the form and try again.'))
    } finally {
      setSaving(false)
    }
  }

  if (!config) return null

  return (
    <section className={`entity-panel${isLogin ? ' entity-panel-login' : ''}${embedded ? ' entity-panel-embedded' : ''}`}>
      {embedded ? null : (
      <header className="entity-header">
        <div className="entity-header-row">
          <h1>
            {isLogin
              ? config.prompt || 'Login'
              : editing
                ? `Edit ${moduleLabel(config)}`
                : `Add ${moduleLabel(config)}`}
          </h1>
          {!isLogin && typeof onBack === 'function' ? (
            <button type="button" className="btn ghost" onClick={onBack}>
              Back
            </button>
          ) : null}
        </div>
      </header>
      )}

      {showTabBar ? (
        <div className="tab-bar" role="tablist" aria-label="Entity tabs">
          {tabs.map((tab, index) => {
            const selected = (currentTab?.tabName || '') === tab.tabName
            const tabLabel = tab.prompt || `Section ${index + 1}`
            return (
              <button
                key={tab.tabName || tabLabel}
                type="button"
                role="tab"
                aria-selected={selected}
                className={selected ? 'tab active' : 'tab'}
                onClick={() => setActiveTab(tab.tabName)}
              >
                {tabLabel}
              </button>
            )
          })}
        </div>
      ) : null}

      {loadingRecord ? <div className="state entity-grid-status">Loading record…</div> : null}

      {!loadingRecord ? (
        <form className="entity-form" onSubmit={handleSubmit} noValidate>
          <div className="fields-grid">
            {(currentTab?.fields || [])
              .filter((f) => f.visible !== 'N')
              .slice()
              .sort((a, b) => Number(a.fieldSeqNo || 0) - Number(b.fieldSeqNo || 0))
              .map((field) => (
                <DynamicField
                  key={field.configDetailsId || field.javaName}
                  field={field}
                  value={values[field.javaName]}
                  onChange={handleChange}
                  variant={isLogin ? 'login' : 'default'}
                  editing={editing}
                />
              ))}
          </div>

          {isLogin ? (
            <label className="login-remember">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => onRememberMeChange?.(e.target.checked)}
              />
              Remember me
            </label>
          ) : null}

          {error ? <div className="state error entity-form-status">{error}</div> : null}
          {status ? <div className="state entity-form-status">{status}</div> : null}

          <footer className="form-actions">
            <button type="submit" className="btn primary" disabled={submitDisabled || saving}>
              {saving ? 'Saving…' : submitLabel}
            </button>
            {showReset ? (
              <button type="button" className="btn ghost" onClick={() => reloadRecord()}>
                Reset
              </button>
            ) : null}
            {!isLogin && typeof onBack === 'function' ? (
              <button type="button" className="btn ghost" onClick={onBack}>
                Back
              </button>
            ) : null}
          </footer>
        </form>
      ) : null}
    </section>
  )
}
