import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bulkSaveEntityRecords, deleteEntityRecord, entityApiKey, fetchEntityRecords } from '../../api.js'
import { uomKind } from '../../plugins/calc/drawingEntry.js'
import { moduleRowValues } from '../../plugins/calc/moduleEntry.js'
import { isBlank, num, round } from '../../plugins/calc/numbers.js'
import { kindSpec } from '../../plugins/drawing/kinds.js'
import { useDrawingLayout } from '../../plugins/drawing/layout.js'
import { recordKey, sectionLabel } from '../../utils/entityRelations.js'
import { friendlyFormError } from '../../utils/friendlyError.js'
import { useConfirm } from '../ConfirmDialog.jsx'
import BomGrid from './BomGrid.jsx'
import { writableFields } from './MarkBomEditor.jsx'
import './DrawingEntry.css'

const MAX_ROWS = 2000
const NO_SECTIONS = []
const NO_INVALID = new Set()

let rowSeq = 0
function newKey() {
  rowSeq += 1
  return `me-${Date.now()}-${rowSeq}`
}

function emptyRow(columns) {
  const row = { key: newKey(), id: '' }
  columns.forEach((col) => {
    row[col.key] = ''
  })
  return row
}

function titleCase(module) {
  const text = String(module || '').toLowerCase()
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : ''
}

function text(value) {
  return value == null ? '' : String(value)
}

/**
 * BITS Pre-Fabricated drawing entry, used for Erection, Alignment, Painting and Pre-Fabricated lines:
 * Drawing Details (Building, Vehicle, Load, LOT) above the entry table; one database row per entry row
 * in the module's own table, with the drawing details copied on every row.
 */
export default function ModuleEntryEditor({
  config,
  dataModule,
  order,
  orderId,
  line,
  lineId,
  lineField = 'lineId',
  orderField = 'orderId',
  entryId = '',
  onBack,
  onSaved,
  onDirtyChange,
  dockToolbar = false,
  toolbarTarget = null,
  backLabel = 'Back',
}) {
  const entityKey = entityApiKey(config)
  const isNew = !entryId
  const uom = String(line?.uom || 'MT').toUpperCase()
  const kind = uomKind(uom)
  const layout = useDrawingLayout(dataModule, kind)
  const allowed = useMemo(() => writableFields(config), [config])
  const headerFields = useMemo(() => layout.header.filter((f) => allowed.has(f.key)), [layout.header, allowed])
  const columns = useMemo(
    () => layout.rows.filter((col) => allowed.has(col.key) || col.computed),
    [layout.rows, allowed],
  )
  const inputCols = useMemo(() => columns.filter((col) => !col.computed), [columns])

  const [loading, setLoading] = useState(!isNew)
  const [header, setHeader] = useState({})
  const [rows, setRows] = useState([])
  const [savedRows, setSavedRows] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [focusRequest, setFocusRequest] = useState(null)
  const [confirm, confirmDialog] = useConfirm()
  const headerRefs = useRef([])
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const columnsRef = useRef(columns)
  columnsRef.current = columns

  const isRowEmpty = useCallback((row) => inputCols.every((col) => isBlank(row[col.key])), [inputCols])

  // A new entry starts with one empty row once the columns are known.
  useEffect(() => {
    if (!isNew || layout.loading) return
    setRows((prev) => (prev.length ? prev : [emptyRow(columns)]))
  }, [isNew, layout.loading, columns])

  useEffect(() => {
    if (isNew || layout.loading) return undefined
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchEntityRecords(entityKey, { force: true, filterField: lineField, filterValue: lineId })
        if (cancelled) return
        const list = Array.isArray(data) ? data : []
        const anchor = list.find((row) => recordKey(row, config) === String(entryId))
        if (!anchor) {
          setError('This entry was not found. It may have been deleted.')
          setRows([])
          return
        }
        // Rows saved together share the same drawing details (Building, Vehicle, Load, LOT).
        const keys = layout.header.map((f) => f.key)
        const group = list
          .filter((row) => keys.every((key) => text(row[key]).trim() === text(anchor[key]).trim()))
          .sort((a, b) => (Number(recordKey(a, config)) || 0) - (Number(recordKey(b, config)) || 0))
        const nextHeader = {}
        keys.forEach((key) => {
          nextHeader[key] = text(anchor[key])
        })
        setHeader(nextHeader)
        setSavedRows(group)
        setRows(
          group.map((row) => {
            const next = { key: newKey(), id: recordKey(row, config) }
            layout.rows.forEach((col) => {
              next[col.key] = text(row[col.key])
            })
            return { ...next, ...moduleRowValues(next) }
          }),
        )
        setDirty(false)
      } catch (err) {
        if (!cancelled) setError(friendlyFormError(err, config, 'Unable to load this entry. Please try again.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [entityKey, lineField, lineId, entryId, isNew, config, layout.loading, layout.header, layout.rows])

  const onDirtyChangeRef = useRef(onDirtyChange)
  onDirtyChangeRef.current = onDirtyChange
  useEffect(() => {
    onDirtyChangeRef.current?.(dirty)
  }, [dirty])
  useEffect(() => () => onDirtyChangeRef.current?.(false), [])

  const filled = useMemo(() => rows.filter((row) => !isRowEmpty(row)), [rows, isRowEmpty])
  const totalCol = columns.find((col) => col.computed)
  const total = useMemo(
    () => round(filled.reduce((sum, row) => sum + num(totalCol ? row[totalCol.key] : 0), 0), 3),
    [filled, totalCol],
  )

  const touch = useCallback(() => {
    setDirty(true)
    setNotice('')
  }, [])

  const onCell = useCallback(
    (rowKey, key, value) => {
      const col = columnsRef.current.find((c) => c.key === key)
      const nextValue = col?.upper ? String(value).toUpperCase() : value
      setRows((prev) =>
        prev.map((row) => (row.key === rowKey ? { ...row, [key]: nextValue, ...moduleRowValues({ ...row, [key]: nextValue }) } : row)),
      )
      touch()
    },
    [touch],
  )

  const addRow = useCallback(() => {
    setRows((prev) => (prev.length >= MAX_ROWS ? prev : [...prev, emptyRow(columnsRef.current)]))
  }, [])

  const onDelete = useCallback(
    async (rowKey) => {
      const index = rowsRef.current.findIndex((item) => item.key === rowKey)
      const row = rowsRef.current[index]
      if (!row) return
      const ok = await confirm({
        title: `Delete row ${index + 1}?`,
        message: row.id
          ? 'This row is already saved. It will be deleted from the database now.'
          : 'This row will be removed from the entry.',
        confirmLabel: 'Delete row',
        danger: true,
      })
      if (!ok) return
      setError('')
      if (row.id) {
        try {
          await deleteEntityRecord(entityKey, row.id)
          setSavedRows((prev) => prev.filter((saved) => recordKey(saved, config) !== row.id))
          setNotice('Row deleted.')
          onSaved?.()
        } catch (err) {
          setError(friendlyFormError(err, config, 'Unable to delete this row. Please try again.'))
          return
        }
      }
      setRows((prev) => {
        const next = prev.filter((item) => item.key !== rowKey)
        return next.length ? next : [emptyRow(columnsRef.current)]
      })
    },
    [entityKey, config, confirm, onSaved],
  )

  function validate() {
    for (const field of headerFields) {
      if (field.required && isBlank(header[field.key])) return `${field.label} is required.`
    }
    if (!filled.length) return 'Please enter at least one row.'
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i]
      if (isRowEmpty(row)) continue
      const missing = inputCols.find((col) => col.required && isBlank(row[col.key]))
      if (missing) return `Row ${i + 1}: ${missing.label} is required.`
    }
    return ''
  }

  function payloads() {
    const module = titleCase(dataModule)
    const base = {
      [lineField]: lineId,
      [orderField]: orderId,
      workOrder: order?.orderNumber ?? '',
      serviceDesc: line?.lineTypeDesc || line?.lineType || '',
      serviceDescription: line?.lineTypeDesc || line?.lineType || '',
      dataModule: module,
      serviceDescContinued: module,
      raNo: 'RA.NO',
      uom,
      paintingContinued: String(dataModule).toUpperCase() === 'PAINTING' ? 'painting' : undefined,
    }
    const headerValues = {}
    headerFields.forEach((field) => {
      headerValues[field.key] = text(header[field.key]).trim()
    })
    const keep = (body) =>
      Object.fromEntries(
        Object.entries(body).filter(([key, value]) => value !== undefined && (key === 'id' || allowed.has(key))),
      )
    const savedById = new Map(savedRows.map((row) => [recordKey(row, config), row]))
    const create = []
    const update = []
    rows.forEach((row) => {
      if (isRowEmpty(row)) return
      const values = {}
      columns.forEach((col) => {
        values[col.key] = col.computed ? row[col.key] : text(row[col.key]).trim()
      })
      const qty = num(values.markQty)
      if (row.id) {
        const saved = savedById.get(row.id) || {}
        const remaining = num(saved.remainingQty) + (qty - num(saved.markQty))
        update.push(keep({ id: row.id, ...base, ...headerValues, ...values, originalMarkQty: qty, remainingQty: round(remaining, 3) }))
      } else {
        create.push(keep({ ...base, ...headerValues, ...values, originalMarkQty: qty, remainingQty: qty, assignedQty: 0 }))
      }
    })
    return { create, update }
  }

  async function handleSave() {
    setError('')
    setNotice('')
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setSaving(true)
    try {
      const { create, update } = payloads()
      await bulkSaveEntityRecords(entityKey, { create, update, clearBlank: true })
      setDirty(false)
      onSaved?.()
      onBack?.(true)
    } catch (err) {
      setError(friendlyFormError(err, config, 'Unable to save. Please check the rows and try again.'))
    } finally {
      setSaving(false)
    }
  }

  async function goBack() {
    if (
      dirty &&
      !(await confirm({
        title: 'Leave without saving?',
        message: 'You have unsaved changes in this entry. They will be lost.',
        confirmLabel: 'Leave',
        danger: true,
      }))
    ) {
      return
    }
    onBack?.()
  }

  function onHeaderKey(event, index) {
    if (event.key !== 'Enter' && !(event.key === 'Tab' && !event.shiftKey)) return
    event.preventDefault()
    if (index < headerFields.length - 1) {
      headerRefs.current[index + 1]?.focus()
      return
    }
    if (!rows.length) addRow()
    setFocusRequest({ row: 0, at: Date.now() })
  }

  const moduleName = titleCase(dataModule)
  const toolbar = (
    <div className={`de-toolbar${dockToolbar ? ' is-docked' : ''}`} role="toolbar" aria-label={`${moduleName} entry actions`}>
      <div className="de-toolbar-group" />
      <div className="de-toolbar-group">
        <span className="de-kind" title={`${moduleName} entry, ${kindSpec(kind).name} (from the line's UOM)`}>
          {moduleName} · UOM {uom}
        </span>
        <button type="button" className="btn primary" onClick={handleSave} disabled={saving || layout.loading || Boolean(layout.error)}>
          {saving ? 'Saving…' : isNew ? 'Save' : 'Save changes'}
        </button>
        <button type="button" className="btn ghost" onClick={goBack} disabled={saving}>
          {backLabel}
        </button>
      </div>
    </div>
  )

  if (loading || layout.loading) return <div className="state de-state">Loading entry…</div>

  return (
    <div className="de">
      {dockToolbar ? (toolbarTarget ? createPortal(toolbar, toolbarTarget) : null) : toolbar}

      {error || layout.error ? (
        <div className="state error de-status" role="alert">
          {error || layout.error}
        </div>
      ) : null}
      {notice ? (
        <div className="state de-status de-notice" role="status">
          {notice}
        </div>
      ) : null}

      <section className="de-card de-mark-card" aria-label={`${sectionLabel(config)} drawing details`}>
        <div className="de-header-grid">
          {headerFields.map((field, index) => (
            <label key={field.key} className="de-field">
              <span>
                {field.label}
                {field.required ? <em className="de-req"> *</em> : null}
              </span>
              <input
                ref={(el) => {
                  headerRefs.current[index] = el
                }}
                className="field-control"
                name={field.key}
                placeholder={field.placeholder || `Enter ${field.label}`}
                type={field.type === 'date' ? 'date' : 'text'}
                inputMode={field.type === 'int' || field.type === 'number' ? 'decimal' : undefined}
                value={header[field.key] ?? ''}
                autoComplete="off"
                onKeyDown={(event) => onHeaderKey(event, index)}
                onChange={(event) => {
                  let value = event.target.value
                  if (field.upper) value = value.toUpperCase()
                  setHeader((prev) => ({ ...prev, [field.key]: value }))
                  touch()
                }}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="de-card de-bom-card" aria-label={`${moduleName} entries`}>
        <div className="de-card-head">
          <h3>
            Entry Table <span className="de-count">{filled.length}</span>
          </h3>
          <div className="de-bom-tools">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                addRow()
                setFocusRequest({ row: rows.length, at: Date.now() })
              }}
              disabled={rows.length >= MAX_ROWS}
            >
              Add Row
            </button>
          </div>
        </div>
        <BomGrid
          columns={columns}
          rows={rows}
          sections={NO_SECTIONS}
          invalidKeys={NO_INVALID}
          onCell={onCell}
          onSection={() => {}}
          onDelete={onDelete}
          onAddRow={addRow}
          onLeaveTop={() => headerRefs.current[headerFields.length - 1]?.focus()}
          isRowEmpty={isRowEmpty}
          focusRequest={focusRequest}
        />
        <div className="de-footer">
          <span>
            {filled.length} {filled.length === 1 ? 'row' : 'rows'}
          </span>
          {totalCol ? (
            <span>
              {totalCol.label}: <strong>{total}</strong>
            </span>
          ) : null}
          <span className="de-hint">Enter / Tab: next field · ↑ ↓: rows</span>
        </div>
      </section>
      {confirmDialog}
    </div>
  )
}
