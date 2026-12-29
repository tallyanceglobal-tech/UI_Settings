import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  createEntityRecord,
  entityApiKey,
  fetchEntityRecord,
  updateEntityRecord,
} from '../api.js'
import { calculatorFor, lovFillFor } from '../plugins/calc/index.js'
import { pick } from '../plugins/lov/index.js'
import { useConfirm } from './ConfirmDialog.jsx'
import DynamicField from './DynamicField.jsx'
import {
  isBooleanField,
  isDateField,
  fieldDefaultValue,
  isDisabledField,
  isPasswordField,
  toBoolean,
  toDateInputValue,
} from '../utils/fieldTypes.js'
import { clearDependentValues } from '../utils/fieldDependency.js'
import { friendlyFormError } from '../utils/friendlyError.js'
import { validateForm } from '../utils/formValidation.js'
import { moduleLabel } from '../utils/moduleLabel.js'

function visibleFields(config) {
  return (config?.tabs || [])
    .filter((tab) => tab.visible !== 'N')
    .flatMap((tab) => tab.fields || [])
    .filter((field) => field.visible !== 'N' && field.fieldType !== 'HIDDEN' && !isDisabledField(field))
}

function applyFieldDefaults(config, values) {
  const next = { ...(values || {}) }
  for (const field of visibleFields(config)) {
    if (!field.javaName) continue
    const current = next[field.javaName]
    if (current != null && String(current).trim() !== '') continue
    const fallback = fieldDefaultValue(field)
    if (fallback != null) next[field.javaName] = fallback
  }
  return next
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
  context = null,
  onDirtyChange,
  dockActions = false,
  actionsTarget = null,
}) {
  const formId = useId()
  const tabs = useMemo(
    () => (config?.tabs || []).filter((t) => t.visible !== 'N'),
    [config],
  )
  const fieldsByName = useMemo(() => {
    const map = new Map()
    for (const tab of config?.tabs || []) {
      for (const field of tab.fields || []) {
        if (field?.javaName) map.set(field.javaName, field)
      }
    }
    return map
  }, [config])
  const calc = useMemo(() => calculatorFor(config), [config])
  const computedFields = useMemo(() => new Set(calc?.computed || []), [calc])
  const calcDataRef = useRef(null)
  const contextRef = useRef(context)
  contextRef.current = context

  const [activeTab, setActiveTab] = useState(tabs[0]?.tabName || '')
  const [values, setValues] = useState(() =>
    applyFieldDefaults(config, { ...(initialValues || {}), ...(presetValues || {}) }),
  )
  const [selectedId, setSelectedId] = useState(recordId ? String(recordId) : '')
  const [saving, setSaving] = useState(false)
  const [loadingRecord, setLoadingRecord] = useState(Boolean(recordId))
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const onDirtyChangeRef = useRef(onDirtyChange)
  onDirtyChangeRef.current = onDirtyChange

  const isLogin = variant === 'login'
  const entityKey = entityApiKey(config)
  const editing = Boolean(selectedId)
  const presetKey = JSON.stringify(presetValues || null)
  const loadKey = calc?.loadKey ? calc.loadKey(values) : ''

  function withCalc(nextValues, changed = null) {
    if (!calc) return nextValues
    const patch = calc.compute(nextValues, {
      context: contextRef.current,
      data: calcDataRef.current,
      changed,
      recordId: selectedId,
    })
    return { ...nextValues, ...patch }
  }

  useEffect(() => {
    setActiveTab(tabs[0]?.tabName || '')
    const start = { ...(initialValues || {}), ...(presetValues || {}) }
    setValues(recordId ? start : withCalc(applyFieldDefaults(config, start)))
    setSelectedId(recordId ? String(recordId) : '')
    setStatus('')
    setError('')
    setDirty(false)
  }, [config?.configEntityId, tabs, initialValues, recordId, presetKey])

  useEffect(() => {
    if (!isLogin) onDirtyChangeRef.current?.(dirty)
  }, [dirty, isLogin])

  useEffect(() => () => onDirtyChangeRef.current?.(false), [])

  useEffect(() => {
    if (!calc || recordId) return
    setValues((prev) => withCalc(prev))
  }, [context])

  useEffect(() => {
    if (!calc?.load || !loadKey) {
      calcDataRef.current = null
      return undefined
    }
    let cancelled = false
    calc
      .load(values, { config, context: contextRef.current })
      .then((data) => {
        if (!cancelled) calcDataRef.current = data
      })
      .catch(() => {
        if (!cancelled) calcDataRef.current = null
      })
    return () => {
      cancelled = true
    }
  }, [calc, loadKey, config])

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

  function handleChange(javaName, next, option) {
    setDirty(true)
    setValues((prev) => {
      let nextValues = { ...prev, [javaName]: next }
      if (String(prev[javaName] ?? '') !== String(next ?? '')) {
        nextValues = clearDependentValues(nextValues, [...fieldsByName.values()], javaName)
      }
      const fill = option !== undefined ? lovFillFor(fieldsByName.get(javaName)) : null
      if (fill) {
        for (const [target, source] of Object.entries(fill)) {
          const filled = option ? pick(option.raw, source) : undefined
          nextValues[target] = filled ?? ''
        }
      }
      return withCalc(nextValues, javaName)
    })
  }

  async function confirmDiscard(title) {
    if (!dirty || isLogin) return true
    return confirm({
      title,
      message: 'You have unsaved changes in this form. They will be lost.',
      confirmLabel: 'Discard changes',
      danger: true,
    })
  }

  async function handleReset() {
    if (!(await confirmDiscard('Discard your changes?'))) return
    await reloadRecord()
  }

  async function handleBack() {
    if (!(await confirmDiscard('Leave without saving?'))) return
    setDirty(false)
    onBack?.()
  }

  async function reloadRecord() {
    setDirty(false)
    if (!selectedId) {
      setValues(applyFieldDefaults(config, { ...(presetValues || {}) }))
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
      let savedStatus = selectedId ? 'Record updated.' : 'Record saved.'
      if (calc?.afterSave) {
        try {
          await calc.afterSave(saved || body, {
            config,
            context: contextRef.current,
            data: calcDataRef.current,
            recordId: nextId,
          })
        } catch {
          savedStatus = `${savedStatus} Some related rows could not be updated. Please open them and save again.`
        }
      }
      if (calc?.load) {
        calc
          .load(saved || body, { config, context: contextRef.current })
          .then((data) => {
            calcDataRef.current = data
          })
          .catch(() => {})
      }
      setSelectedId(nextId)
      setValues(valuesFromRecord(config, saved || body))
      setDirty(false)
      setStatus(savedStatus)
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
            <button type="button" className="btn ghost" onClick={handleBack}>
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
        <form id={formId} className="entity-form" onSubmit={handleSubmit} noValidate>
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
                  readOnly={computedFields.has(field.javaName)}
                  formValues={values}
                  formFields={[...fieldsByName.values()]}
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

          {dockActions ? null : (
          <footer className="form-actions">
            <button type="submit" className="btn primary" disabled={submitDisabled || saving}>
              {saving ? 'Saving…' : submitLabel}
            </button>
            {showReset ? (
              <button type="button" className="btn ghost" onClick={handleReset}>
                Reset
              </button>
            ) : null}
            {!isLogin && typeof onBack === 'function' ? (
              <button type="button" className="btn ghost" onClick={handleBack}>
                Back
              </button>
            ) : null}
          </footer>
          )}
        </form>
      ) : null}
      {dockActions && actionsTarget
        ? createPortal(
            <div className="form-actions is-docked">
              {showReset ? (
                <button type="button" className="btn ghost" onClick={handleReset} disabled={saving || loadingRecord}>
                  Reset
                </button>
              ) : null}
              <button
                type="submit"
                form={formId}
                className="btn primary"
                disabled={submitDisabled || saving || loadingRecord}
              >
                {saving ? 'Saving…' : submitLabel}
              </button>
            </div>,
            actionsTarget,
          )
        : null}
      {confirmDialog}
    </section>
  )
}
