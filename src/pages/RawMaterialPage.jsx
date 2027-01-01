import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SkeletonTable } from '../components/Skeleton.jsx'
import { useConfirm } from '../components/ConfirmDialog.jsx'
import FilterBar, { filtersReady } from '../components/production/FilterBar.jsx'
import CellInput from '../components/raw-material/CellInput.jsx'
import {
  defaultsFor,
  display,
  fieldAttrs,
  inputProblem,
  isNumberField,
  missingRequired,
  rawMaterialApi,
} from '../components/raw-material/rawMaterialApi.js'
import { getJson } from '../components/reports/reportApi.js'
import { parseAttributeJson } from '../plugins/calc/index.js'
import { clearDependentValues } from '../utils/fieldDependency.js'
import '../components/production/Production.css'
import '../components/raw-material/RawMaterial.css'

function visibleTabs(config) {
  return (config?.tabs || [])
    .filter((tab) => tab.visible !== 'N' && parseAttributeJson(tab.attributeJson).receiptType)
    .slice()
    .sort((a, b) => Number(a.tabSeqNo || 0) - Number(b.tabSeqNo || 0))
}

function fieldsAt(tab, position) {
  return (tab?.fields || [])
    .filter((field) => field?.javaName && field.visible !== 'N' && String(field.fieldPosition || '').toUpperCase() === position)
    .slice()
    .sort((a, b) => Number(a.fieldSeqNo || 0) - Number(b.fieldSeqNo || 0))
}

let rowSeq = 0
function newRow(columns) {
  rowSeq += 1
  return { key: `new-${Date.now()}-${rowSeq}`, values: defaultsFor(columns) }
}

function fillValues(columns, field, item) {
  const out = {}
  const fills = fieldAttrs(field).fills || {}
  Object.entries(fills).forEach(([target, source]) => {
    if (columns.some((col) => col.javaName === target)) out[target] = item?.[source] ?? ''
  })
  return out
}

function sumOf(rows, field) {
  const total = rows.reduce((acc, row) => {
    const value = Number.parseFloat(row?.[field.javaName])
    return Number.isFinite(value) ? acc + value : acc
  }, 0)
  return String(Number(total.toFixed(3)))
}

function PartyField({ field, value, onChange, editTitle }) {
  const attrs = fieldAttrs(field)
  const [typing, setTyping] = useState(false)
  const required = field.required === 'Y'
  const shown = typing ? { ...field, lovApi: null, attributeJson: { ...attrs, placeholder: attrs.textPlaceholder || attrs.placeholder } } : field
  return (
    <div className="field rm-field">
      <span className="field-label">
        {field.prompt}
        {required ? <em aria-hidden="true">*</em> : null}
      </span>
      <div className="rm-party">
        <CellInput field={shown} value={value} onChange={onChange} id={`rm-${field.javaName}`} />
        {attrs.freeText ? (
          <button
            type="button"
            className={`btn ghost rm-icon-btn${typing ? ' is-on' : ''}`}
            title={editTitle}
            aria-label={editTitle}
            aria-pressed={typing}
            onClick={() => {
              setTyping((current) => !current)
              onChange('')
            }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
              <path d="M13.5 6.5l3 3" />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default function RawMaterialPage({ config }) {
  const attrs = parseAttributeJson(config?.attributeJson)
  const api = useMemo(() => rawMaterialApi(attrs.api), [attrs.api])
  const tabs = visibleTabs(config)
  const [tabName, setTabName] = useState(tabs[0]?.tabName || '')
  const tab = tabs.find((item) => item.tabName === tabName) || tabs[0] || null
  const type = parseAttributeJson(tab?.attributeJson).receiptType || ''
  const filterFields = fieldsAt(tab, 'FILTER')
  const headerFields = fieldsAt(tab, 'HEADER')
  const columns = fieldsAt(tab, 'COLUMN')
  const listColumns = [...columns, ...headerFields]
  const totalField = columns.find((field) => fieldAttrs(field).total && isNumberField(field)) || null
  const sectionField = columns.find((field) => fieldAttrs(field).picker === 'section') || null

  const [filters, setFilters] = useState({})
  const [header, setHeader] = useState({})
  const [mode, setMode] = useState('idle')
  const [records, setRecords] = useState([])
  const [rows, setRows] = useState([])
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [sections, setSections] = useState([])
  const [confirm, confirmDialog] = useConfirm()
  const entryRef = useRef(null)
  const ready = filtersReady(filterFields, filters)

  useEffect(() => {
    if (!sectionField?.lovApi) return undefined
    let cancelled = false
    getJson(sectionField.lovApi, { size: 5000 })
      .then((body) => {
        if (!cancelled) setSections(Array.isArray(body?.data) ? body.data : [])
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [sectionField?.lovApi])

  function flash(message) {
    setError('')
    setNotice(message)
  }

  function fail(message) {
    setNotice('')
    setError(message)
  }

  function resetWork() {
    setRecords([])
    setRows([])
    setEditing(null)
    setMode('idle')
    setError('')
    setNotice('')
  }

  function changeTab(name) {
    if (name === tabName) return
    setTabName(name)
    setHeader({})
    resetWork()
  }

  function changeFilter(name, next) {
    setFilters((current) => clearDependentValues({ ...current, [name]: next }, filterFields, name))
    resetWork()
  }

  function guarded(field, value, apply) {
    const problem = inputProblem(field, value)
    if (problem) {
      fail(problem)
      return
    }
    if (error) setError('')
    apply(value)
  }

  const search = useCallback(
    async (quiet = false) => {
      setLoading(true)
      setEditing(null)
      if (!quiet) {
        setError('')
        setNotice('')
      }
      try {
        const data = await api.records(type, filters)
        const list = Array.isArray(data?.rows) ? data.rows : []
        setRecords(list)
        setMode('list')
        if (!quiet) {
          if (list.length) flash(String(attrs.foundText || '').replace('{count}', list.length))
          else setNotice('')
        }
      } catch (err) {
        setRecords([])
        fail(err.message)
      } finally {
        setLoading(false)
      }
    },
    [api, type, filters, attrs.foundText],
  )

  function startEntry() {
    setError('')
    setNotice('')
    setEditing(null)
    setMode('entry')
    setRows((current) => [...current, newRow(columns)])
    window.setTimeout(() => {
      const inputs = entryRef.current?.querySelectorAll('tbody tr:last-child [data-field] input, tbody tr:last-child [data-field] button')
      inputs?.[0]?.focus()
    }, 50)
  }

  function setRowValue(key, patch) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, values: { ...row.values, ...patch } } : row)))
  }

  function entryKeyDown(event, rowIndex, field) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    const editable = columns.filter((col) => !fieldAttrs(col).disabled)
    const last = editable[editable.length - 1]
    if (field.javaName === last?.javaName && rowIndex === rows.length - 1) {
      startEntry()
    }
  }

  async function saveEntries() {
    const lines = rows.map((row) => row.values)
    const missing = missingRequired(headerFields, header)
    if (missing.length) {
      fail(`Please fill in ${missing.map((field) => field.prompt).join(', ')}`)
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await api.save({ type, values: { ...filters, ...header }, lines })
      setRows([])
      await search(true)
      flash(attrs.savedText || 'Saved')
    } catch (err) {
      fail(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeRow(row) {
    const ok = await confirm({
      title: attrs.deleteTitle,
      message: attrs.deleteMessage,
      confirmLabel: attrs.deleteLabel || 'Delete',
      danger: true,
    })
    if (!ok) return
    setRows((current) => current.filter((item) => item.key !== row.key))
    flash(attrs.removedText || '')
  }

  async function deleteRecord(record) {
    const ok = await confirm({
      title: attrs.deleteTitle,
      message: attrs.deleteMessage,
      confirmLabel: attrs.deleteLabel || 'Delete',
      danger: true,
    })
    if (!ok) return
    try {
      await api.remove(record.id, type)
      await search(true)
      flash(attrs.deletedText || '')
    } catch (err) {
      fail(err.message)
    }
  }

  async function saveEdit() {
    if (!editing) return
    setSaving(true)
    try {
      await api.update(editing.id, { type, values: editing.values })
      await search(true)
      flash(attrs.updatedText || '')
    } catch (err) {
      fail(err.message)
    } finally {
      setSaving(false)
    }
  }

  const entryTotal = totalField ? sumOf(rows.map((row) => row.values), totalField) : null
  const listTotal = totalField ? sumOf(records, totalField) : null

  return (
    <section className="prod rm">
      <header className="workspace-header prod-header">
        <div>
          <p className="workspace-kicker">{config?.name}</p>
          <h1>{tab?.prompt || tab?.tabName || config?.name}</h1>
        </div>
      </header>

      <div className="prod-body">
        {tabs.length > 1 ? (
          <div className="tab-bar rm-tabs" role="tablist">
            {tabs.map((item) => (
              <button
                key={item.tabName}
                type="button"
                role="tab"
                aria-selected={item.tabName === tab?.tabName}
                className={`tab${item.tabName === tab?.tabName ? ' active' : ''}`}
                onClick={() => changeTab(item.tabName)}
              >
                {item.prompt || item.tabName}
              </button>
            ))}
          </div>
        ) : null}

        <FilterBar
          fields={filterFields}
          values={filters}
          onChange={changeFilter}
          onSearch={() => search(false)}
          searchLabel={attrs.searchLabel || 'Search'}
          busy={loading}
        >
          <button type="button" className="btn primary" onClick={startEntry} disabled={!ready || saving}>
            {attrs.addLabel || 'New'}
          </button>
          <button
            type="button"
            className="btn primary rm-save"
            onClick={saveEntries}
            disabled={!ready || saving || mode !== 'entry' || !rows.length}
          >
            {saving && mode === 'entry' ? 'Saving…' : attrs.saveLabel || 'Save'}
          </button>
        </FilterBar>

        {headerFields.length ? (
          <div className="prod-panel rm-header">
            {headerFields.map((field) =>
              fieldAttrs(field).freeText ? (
                <PartyField
                  key={`${tab?.tabName}-${field.javaName}`}
                  field={field}
                  value={header[field.javaName] ?? ''}
                  editTitle={attrs.editTitle}
                  onChange={(next) => guarded(field, next, (value) => setHeader((cur) => ({ ...cur, [field.javaName]: value })))}
                />
              ) : (
                <label key={field.javaName} className="field rm-field" htmlFor={`rm-${field.javaName}`}>
                  <span className="field-label">
                    {field.prompt}
                    {field.required === 'Y' ? <em aria-hidden="true">*</em> : null}
                  </span>
                  <CellInput
                    id={`rm-${field.javaName}`}
                    field={field}
                    value={header[field.javaName] ?? ''}
                    onChange={(next) => guarded(field, next, (value) => setHeader((cur) => ({ ...cur, [field.javaName]: value })))}
                  />
                </label>
              ),
            )}
          </div>
        ) : null}

        {error ? <div className="state error" role="alert">{error}</div> : null}
        {notice ? <div className="state prod-notice" role="status">{notice}</div> : null}

        {mode === 'idle' && !loading ? <p className="prod-muted rm-hint">{attrs.emptyText}</p> : null}

        {mode === 'entry' ? (
          <div className="prod-panel" ref={entryRef}>
            <div className="prod-toolbar">
              <strong>{attrs.entryTitle}</strong>
            </div>
            <div className="entity-grid-scroll">
              <table className="entity-grid prod-grid rm-grid">
                <thead>
                  <tr>
                    {columns.map((field) => (
                      <th key={field.javaName}>
                        {field.prompt}
                        {field.required === 'Y' && !fieldAttrs(field).disabled ? <em className="rm-req">*</em> : null}
                      </th>
                    ))}
                    <th className="prod-grid-tail">{attrs.actionsLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={row.key} data-row={rowIndex}>
                      {columns.map((field) => (
                        <td key={field.javaName} className={isNumberField(field) ? 'is-number' : undefined}>
                          <CellInput
                            field={field}
                            value={row.values[field.javaName]}
                            sections={sections}
                            onChange={(next) => guarded(field, next, (value) => setRowValue(row.key, { [field.javaName]: value }))}
                            onPick={(item) =>
                              setRowValue(row.key, { [field.javaName]: item.code, ...fillValues(columns, field, item) })
                            }
                            onKeyDown={(event) => entryKeyDown(event, rowIndex, field)}
                          />
                        </td>
                      ))}
                      <td className="prod-grid-tail">
                        <button type="button" className="btn ghost rm-danger" onClick={() => removeRow(row)}>
                          {attrs.removeLabel || 'Remove'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {totalField && rows.length ? (
                  <tfoot>
                    <tr>
                      {columns.map((field, index) => (
                        <td key={field.javaName} className={field === totalField ? 'is-number' : undefined}>
                          {field === totalField ? entryTotal : index === 0 ? attrs.totalLabel : ''}
                        </td>
                      ))}
                      <td />
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
          </div>
        ) : null}

        {loading ? <SkeletonTable cols={listColumns.length || 6} label="Loading entries" /> : null}

        {mode === 'list' && !loading ? (
          <div className="prod-panel">
            <div className="prod-toolbar">
              <strong>{attrs.listTitle}</strong>
            </div>
            {records.length ? (
              <div className="entity-grid-scroll">
                <table className="entity-grid prod-grid rm-grid">
                  <thead>
                    <tr>
                      {listColumns.map((field) => (
                        <th key={field.javaName}>{field.prompt}</th>
                      ))}
                      <th className="prod-grid-tail">{attrs.actionsLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => {
                      const isEditing = editing?.id === record.id
                      return (
                        <tr key={record.id} className={isEditing ? 'rm-editing' : undefined}>
                          {listColumns.map((field) => (
                            <td key={field.javaName} className={isNumberField(field) ? 'is-number' : undefined}>
                              {isEditing ? (
                                <CellInput
                                  field={field}
                                  value={editing.values[field.javaName]}
                                  sections={sections}
                                  onChange={(next) =>
                                    guarded(field, next, (value) =>
                                      setEditing((cur) => ({ ...cur, values: { ...cur.values, [field.javaName]: value } })),
                                    )
                                  }
                                  onPick={(item) =>
                                    setEditing((cur) => ({
                                      ...cur,
                                      values: { ...cur.values, [field.javaName]: item.code, ...fillValues(columns, field, item) },
                                    }))
                                  }
                                />
                              ) : (
                                display(field, record[field.javaName])
                              )}
                            </td>
                          ))}
                          <td className="prod-grid-tail">
                            <div className="rm-actions">
                              {isEditing ? (
                                <>
                                  <button type="button" className="btn primary" onClick={saveEdit} disabled={saving}>
                                    {saving ? 'Saving…' : attrs.updateLabel || 'Save'}
                                  </button>
                                  <button type="button" className="btn ghost" onClick={() => setEditing(null)} disabled={saving}>
                                    {attrs.cancelLabel || 'Cancel'}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="btn ghost"
                                    onClick={() => setEditing({ id: record.id, values: { ...record } })}
                                  >
                                    {attrs.editLabel || 'Edit'}
                                  </button>
                                  <button type="button" className="btn ghost rm-danger" onClick={() => deleteRecord(record)}>
                                    {attrs.deleteLabel || 'Delete'}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  {totalField ? (
                    <tfoot>
                      <tr>
                        {listColumns.map((field, index) => (
                          <td key={field.javaName} className={field === totalField ? 'is-number' : undefined}>
                            {field === totalField ? listTotal : index === 0 ? attrs.totalLabel : ''}
                          </td>
                        ))}
                        <td />
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </div>
            ) : (
              <p className="entity-grid-empty">{attrs.noRecords}</p>
            )}
          </div>
        ) : null}
      </div>
      {confirmDialog}
    </section>
  )
}
