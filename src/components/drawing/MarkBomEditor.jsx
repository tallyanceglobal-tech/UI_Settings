import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useConfirm } from '../ConfirmDialog.jsx'
import {
  bulkSaveEntityRecords,
  deleteEntityRecord,
  downloadFile,
  entityApiKey,
  fetchEntityRecords,
  uploadFile,
} from '../../api.js'
import { drawingFlag, idOf, markKey, uomKind } from '../../plugins/calc/drawingEntry.js'
import { isBlank, num, round } from '../../plugins/calc/numbers.js'
import { exportTemplate, parseWorkbook } from '../../plugins/drawing/excel.js'
import { entityModule, lineModule, useDrawingLayout, useDrawingSetup } from '../../plugins/drawing/layout.js'
import {
  applySection,
  buildMergePayload,
  buildSavePayload,
  computeRow,
  emptyHeader,
  emptyRow,
  fileFromDbRow,
  fromDbRow,
  groupMarks,
  headerFromDbRow,
  isRowEmpty,
  markTotals,
  rowsFromValues,
  validateMark,
} from '../../plugins/drawing/markModel.js'
import { loadSectionMaster } from '../../plugins/drawing/sectionMaster.js'
import { entityFields, lineLabel, recordKey, sectionLabel } from '../../utils/entityRelations.js'
import { friendlyFormError } from '../../utils/friendlyError.js'
import BomGrid from './BomGrid.jsx'
import { DuplicateMarkModal, FileDropModal, RefMarkModal, formatBytes } from './DrawingModals.jsx'
import './DrawingEntry.css'

const MAX_ATTACH = 50 * 1024 * 1024
const MAX_IMPORT = 10 * 1024 * 1024
const MAX_ROWS = 5000

export function writableFields(config) {
  const set = new Set()
  entityFields(config).forEach((field) => {
    const type = String(field.fieldType || '').toUpperCase()
    if (field.visible === 'N' || field.systemRestrict === 'Y' || type === 'HIDDEN') return
    set.add(field.javaName)
  })
  return set
}

function sortRows(dbRows) {
  return dbRows.slice().sort((a, b) => {
    const ai = num(a.attribute1N)
    const bi = num(b.attribute1N)
    if (ai !== bi) return (ai || Infinity) - (bi || Infinity)
    return (Number(idOf(a)) || 0) - (Number(idOf(b)) || 0)
  })
}

function fmt(value) {
  if (value == null || value === '') return '0'
  return String(round(value, 3))
}

/**
 * Mark + BOM drawing entry, as in BITS: toolbar (Import, Attach, Export, Save, Ref Mark No),
 * the mark header, then the BOM rows. One database row is saved per BOM row with the mark header copied on it.
 */
export default function MarkBomEditor({
  config,
  orderId,
  lineId,
  line,
  lines = [],
  lineConfig = null,
  lineField = 'lineId',
  orderField = 'orderId',
  markRowId = '',
  onBack,
  onSaved,
  onDirtyChange,
  onModuleLine,
  dockToolbar = false,
  toolbarTarget = null,
  backLabel = 'Back to list',
}) {
  const entityKey = entityApiKey(config)
  const isNew = !markRowId
  const fieldsByName = useMemo(() => new Map(entityFields(config).map((f) => [f.javaName, f])), [config])
  const allowed = useMemo(() => writableFields(config), [config])

  const [loading, setLoading] = useState(!isNew)
  const [header, setHeader] = useState(emptyHeader)
  const [rows, setRows] = useState(() => [emptyRow()])
  const [savedRows, setSavedRows] = useState([])
  const [currentLineId, setCurrentLineId] = useState(lineId ? String(lineId) : '')
  const currentLine = useMemo(
    () =>
      lines.find((row) => recordKey(row, lineConfig) === currentLineId) ||
      (String(lineId || '') === currentLineId ? line : null),
    [lines, lineConfig, currentLineId, lineId, line],
  )
  const [uom, setUom] = useState(String(line?.uom || '').toUpperCase())
  const [file, setFile] = useState({ existing: null, pending: null, removed: false })
  const [master, setMaster] = useState({ list: [], byCode: new Map() })
  const [masterError, setMasterError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [imported, setImported] = useState(false)
  const [modal, setModal] = useState(null)
  const [modalBusy, setModalBusy] = useState(false)
  const [modalError, setModalError] = useState('')
  const [duplicates, setDuplicates] = useState([])
  const [refMarks, setRefMarks] = useState({ loading: false, error: '', marks: [], rows: [] })
  const [bomSearch, setBomSearch] = useState('')
  const [focusRequest, setFocusRequest] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [confirm, confirmDialog] = useConfirm()

  // The UOM lookup row gives the kind (columns + formulas) and the BITS flag; the entity's attribute_json
  // dataModule picks the drawing_entry_layout rows.
  const setup = useDrawingSetup()
  const uomsRef = useRef(setup.uoms)
  uomsRef.current = setup.uoms
  const kind = uomKind(uom, setup.uoms)
  const ownModule = entityModule(config)
  const layout = useDrawingLayout(ownModule, kind)
  const flag = drawingFlag(uom, setup.uoms)
  const masterRef = useRef(master)
  masterRef.current = master
  const kindRef = useRef(kind)
  kindRef.current = kind
  const headerRefs = useRef([])
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const savedRowsRef = useRef(savedRows)
  savedRowsRef.current = savedRows

  useEffect(() => {
    if (!isNew) return
    setUom(String(currentLine?.uom || '').toUpperCase())
  }, [currentLine, isNew])

  // A line of another data module (Erection, Alignment, Painting, Pre-Fabricated) has its own entry screen.
  const onModuleLineRef = useRef(onModuleLine)
  onModuleLineRef.current = onModuleLine
  useEffect(() => {
    if (!isNew || !currentLine || !currentLineId) return
    const module = lineModule(currentLine)
    if (module && module !== ownModule) onModuleLineRef.current?.(currentLineId, module)
  }, [currentLine, currentLineId, isNew, ownModule])

  // The line's UOM decides the columns and formulas; recalculate typed rows when it changes.
  useEffect(() => {
    setRows((prev) => prev.map((row) => computeRow(row, kind)))
  }, [kind])

  useEffect(() => {
    let cancelled = false
    loadSectionMaster(fieldsByName.get('lineType'))
      .then((data) => {
        if (!cancelled) setMaster(data)
      })
      .catch((err) => {
        if (!cancelled) setMasterError(err.message || 'Unable to load section codes.')
      })
    return () => {
      cancelled = true
    }
  }, [fieldsByName])

  useEffect(() => {
    if (isNew) return undefined
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchEntityRecords(entityKey, { force: true, filterField: lineField, filterValue: lineId })
        if (cancelled) return
        const list = Array.isArray(data) ? data : []
        const anchor = list.find((row) => idOf(row) === String(markRowId))
        if (!anchor) {
          setError('This mark was not found. It may have been deleted.')
          setSavedRows([])
          setRows([emptyRow()])
          return
        }
        const mark = markKey(anchor.markNo)
        const markRows = sortRows(
          list.filter((row) => markKey(row.markNo) === mark && (row.drawingentryFlag || '') === (anchor.drawingentryFlag || '')),
        )
        const rowUom = String(anchor.uom || line?.uom || '').toUpperCase()
        const rowKind = uomKind(rowUom, uomsRef.current)
        setUom(rowUom)
        setSavedRows(markRows)
        setHeader(headerFromDbRow(anchor))
        setRows(markRows.map((row) => computeRow(fromDbRow(row), rowKind)))
        setFile({ existing: fileFromDbRow(markRows.find((row) => !isBlank(row.fileUrl))), pending: null, removed: false })
        setDirty(false)
        setImported(false)
      } catch (err) {
        if (!cancelled) setError(friendlyFormError(err, config, 'Unable to load this mark. Please try again.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [entityKey, lineField, lineId, markRowId, isNew, config, line, reloadKey])

  const onDirtyChangeRef = useRef(onDirtyChange)
  onDirtyChangeRef.current = onDirtyChange
  useEffect(() => {
    onDirtyChangeRef.current?.(dirty)
  }, [dirty])
  useEffect(() => () => onDirtyChangeRef.current?.(false), [])

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Columns, labels, order and widths: drawing_entry_layout (this entity's data module, this UOM kind).
  const columns = useMemo(
    () => layout.rows.filter((col) => allowed.has(col.key) || (col.computed && fieldsByName.has(col.key))),
    [layout.rows, allowed, fieldsByName],
  )
  const headerFields = useMemo(
    () => layout.header.filter((f) => allowed.has(f.key) || f.computed),
    [layout.header, allowed],
  )
  const editableHeader = headerFields.filter((f) => !f.computed)

  const totals = useMemo(() => markTotals(rows, kind, header.markedQty), [rows, kind, header.markedQty])
  const filledCount = useMemo(() => rows.filter((row) => !isRowEmpty(row, kind)).length, [rows, kind])
  const invalidKeys = useMemo(() => {
    const set = new Set()
    if (!master.byCode.size) return set
    rows.forEach((row) => {
      if (!isBlank(row.lineType) && !master.byCode.has(String(row.lineType).trim().toUpperCase())) set.add(row.key)
    })
    return set
  }, [rows, master])

  const visibleRows = useMemo(() => {
    const text = bomSearch.trim().toUpperCase()
    if (!text) return rows
    const numbered = rows.map((row, index) => ({ ...row, number: index + 1 }))
    return numbered.filter((row) =>
      [row.attribute1N, row.lineType, row.sessionName, row.remarks].some((value) =>
        String(value || '').toUpperCase().includes(text),
      ),
    )
  }, [rows, bomSearch])

  const touch = useCallback(() => {
    setDirty(true)
    setNotice('')
  }, [])

  const onCell = useCallback(
    (rowKey, key, value) => {
      setRows((prev) =>
        prev.map((row) => {
          if (row.key !== rowKey) return row
          let next = { ...row, [key]: value }
          if (key === 'lineType') next = applySection(next, value, masterRef.current.byCode)
          return computeRow(next, kindRef.current)
        }),
      )
      touch()
    },
    [touch],
  )

  const onSection = useCallback((rowKey, code) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== rowKey) return row
        const value = code == null ? row.lineType : code
        const entry = masterRef.current.byCode.get(String(value || '').trim().toUpperCase())
        if (code == null && (!entry || entry.code === row.lineType)) return row
        return computeRow(applySection(row, value, masterRef.current.byCode), kindRef.current)
      }),
    )
  }, [])

  const addRow = useCallback(() => {
    setBomSearch('')
    setRows((prev) => (prev.length >= MAX_ROWS ? prev : [...prev, emptyRow()]))
  }, [])

  const saveMarkTotalsAfterDelete = useCallback(
    async (remainingSaved) => {
      if (!remainingSaved.length) return
      const rowKind = kindRef.current
      const measure = round(
        remainingSaved.reduce((sum, row) => sum + num(rowKind === 'WEIGHT' ? row.totalItemWeight : row.totalLengthMtr), 0),
        3,
      )
      const update = remainingSaved.map((row) => {
        const body = { id: idOf(row), markWeight: measure, totalMarkedWgt: round(measure * num(row.markedQty), 3) }
        if (rowKind !== 'WEIGHT') body.totalItemWeight = measure
        return body
      })
      await bulkSaveEntityRecords(entityKey, { update })
    },
    [entityKey],
  )

  const onDelete = useCallback(
    async (rowKey) => {
      const index = rowsRef.current.findIndex((item) => item.key === rowKey)
      const row = rowsRef.current[index]
      if (!row) return
      const ok = await confirm({
        title: `Delete BOM row ${index + 1}?`,
        message: row.id
          ? 'This row is already saved. It will be deleted from the database now and the mark totals will be updated.'
          : 'This row will be removed from the entry.',
        confirmLabel: 'Delete row',
        danger: true,
      })
      if (!ok) return
      setError('')
      if (row.id) {
        try {
          await deleteEntityRecord(entityKey, row.id)
          const remaining = savedRowsRef.current.filter((saved) => idOf(saved) !== row.id)
          setSavedRows(remaining)
          await saveMarkTotalsAfterDelete(remaining)
          setNotice('Row deleted.')
          onSaved?.()
          if (!remaining.length) {
            onBack?.(true)
            return
          }
        } catch (err) {
          setError(friendlyFormError(err, config, 'Unable to delete this row. Please try again.'))
          return
        }
      }
      setRows((prev) => {
        const next = prev.filter((item) => item.key !== rowKey)
        return next.length ? next : [emptyRow()]
      })
    },
    [entityKey, saveMarkTotalsAfterDelete, config, onSaved, onBack, confirm],
  )

  function setHeaderValue(key, value) {
    setHeader((prev) => ({ ...prev, [key]: value }))
    touch()
  }

  function onHeaderKey(event, index) {
    if (event.key !== 'Enter' && !(event.key === 'Tab' && !event.shiftKey)) return
    event.preventDefault()
    if (index < editableHeader.length - 1) {
      headerRefs.current[index + 1]?.focus()
      return
    }
    if (!rows.length) addRow()
    setBomSearch('')
    setFocusRequest({ row: 0, at: Date.now() })
  }

  function resetForNext(message) {
    setHeader(emptyHeader())
    setRows([emptyRow()])
    setSavedRows([])
    setFile({ existing: null, pending: null, removed: false })
    setDirty(false)
    setImported(false)
    setBomSearch('')
    setNotice(message)
    setTimeout(() => headerRefs.current[0]?.focus(), 0)
  }

  async function fileFields() {
    if (file.pending) {
      const uploaded = await uploadFile(file.pending)
      return {
        fileName: uploaded.fileName,
        fileType: uploaded.fileType,
        attachedFileName: uploaded.originalFileName,
        attachedFilePath: uploaded.filePath || uploaded.fileName,
        fileUrl: uploaded.fileUrl,
      }
    }
    if (file.removed) {
      return { fileName: '', fileType: '', attachedFileName: '', attachedFilePath: '', fileUrl: '' }
    }
    return file.existing || null
  }

  async function saveRows() {
    const base = { [lineField]: currentLineId, [orderField]: orderId, uom }
    const fields = await fileFields()
    const payload = buildSavePayload({
      header,
      rows,
      kind,
      base,
      file: fields,
      allowed,
      flag,
      columns,
      headerKeys: editableHeader.map((f) => f.key),
    })
    if (payload.create.length + payload.update.length > MAX_ROWS) {
      throw new Error(`Please save at most ${MAX_ROWS} rows in one mark.`)
    }
    const result = await bulkSaveEntityRecords(entityKey, {
      create: payload.create,
      update: payload.update,
      clearBlank: true,
    })
    return { ...payload, result }
  }

  async function handleSave() {
    setError('')
    setNotice('')
    const problem = currentLineId
      ? validateMark(header, rows, kind, master.byCode)
      : `Please choose the ${lineConfig ? sectionLabel(lineConfig) : 'line'} for this entry.`
    if (problem) {
      setError(problem)
      return
    }
    setSaving(true)
    try {
      if (isNew) {
        const orderRows = await fetchEntityRecords(entityKey, {
          force: true,
          filterField: orderField,
          filterValue: orderId,
        })
        const mark = markKey(header.markNo)
        const existing = (Array.isArray(orderRows) ? orderRows : []).filter(
          (row) => markKey(row.markNo) === mark && (row.drawingentryFlag || '') === (flag || ''),
        )
        if (existing.length) {
          setDuplicates(existing)
          setModal('duplicate')
          return
        }
        const saved = await saveRows()
        onSaved?.()
        resetForNext(
          `Saved mark ${markKey(header.markNo)} with ${saved.create.length} BOM ${saved.create.length === 1 ? 'row' : 'rows'}. You can enter the next mark.`,
        )
      } else {
        const saved = await saveRows()
        onSaved?.()
        setDirty(false)
        setImported(false)
        setReloadKey((k) => k + 1)
        setNotice(
          `Saved. ${saved.update.length} updated${saved.create.length ? `, ${saved.create.length} added` : ''}.`,
        )
      }
    } catch (err) {
      setError(friendlyFormError(err, config, 'Unable to save. Please check the rows and try again.'))
    } finally {
      setSaving(false)
    }
  }

  async function proceedDuplicate() {
    setModalBusy(true)
    try {
      const update = buildMergePayload({ existing: duplicates, header, newMarkWeight: totals.markWeight, allowed })
      await bulkSaveEntityRecords(entityKey, { update })
      setModal(null)
      onSaved?.()
      resetForNext(
        `Mark ${markKey(header.markNo)} already existed. Added Mark Qty ${header.markedQty} to it (${update.length} rows updated).`,
      )
    } catch (err) {
      setModal(null)
      setError(friendlyFormError(err, config, 'Unable to update the existing mark. Please try again.'))
    } finally {
      setModalBusy(false)
    }
  }

  async function handleImport(picked) {
    setModalBusy(true)
    setModalError('')
    try {
      const parsed = await parseWorkbook(picked, kind)
      if (parsed.rows.length > MAX_ROWS) throw new Error(`The file has ${parsed.rows.length} rows. The limit is ${MAX_ROWS}.`)
      setHeader((prev) => ({
        ...prev,
        ...Object.fromEntries(Object.entries(parsed.header).filter(([key]) => key in prev)),
        markNo: String(parsed.header.markNo || '').toUpperCase(),
      }))
      setRows(rowsFromValues(parsed.rows, kind, master.byCode))
      setImported(true)
      setDirty(true)
      setBomSearch('')
      setModal(null)
      setNotice(`Imported 1 mark and ${parsed.rows.length} BOM rows. Check them and click Save to store.`)
    } catch (err) {
      setModalError(err.message || 'Unable to read this file.')
    } finally {
      setModalBusy(false)
    }
  }

  async function openRefMarks() {
    setModal('ref')
    setRefMarks({ loading: true, error: '', marks: [], rows: [] })
    try {
      const data = await fetchEntityRecords(entityKey, { force: true, filterField: orderField, filterValue: orderId })
      const list = (Array.isArray(data) ? data : []).filter((row) => (row.drawingentryFlag || '') === (flag || ''))
      setRefMarks({ loading: false, error: '', marks: groupMarks(list, kind), rows: list })
    } catch (err) {
      setRefMarks({ loading: false, error: friendlyFormError(err, config, 'Unable to load marks.'), marks: [], rows: [] })
    }
  }

  function copyMark(mark) {
    const source = sortRows(refMarks.rows.filter((row) => markKey(row.markNo) === mark.mark))
    if (!source.length) return
    const first = headerFromDbRow(source[0])
    setHeader((prev) => ({ ...prev, ...first, markNo: '', version: prev.version }))
    setRows(rowsFromValues(source, kind, master.byCode))
    setImported(true)
    setDirty(true)
    setBomSearch('')
    setModal(null)
    setNotice(`Copied ${source.length} BOM rows from mark ${mark.mark}. Enter the new Mark No and click Save.`)
    setTimeout(() => headerRefs.current[editableHeader.findIndex((f) => f.key === 'markNo')]?.focus(), 0)
  }

  async function handleExport() {
    setError('')
    try {
      const filled = rows.filter((row) => !isRowEmpty(row, kind))
      await exportTemplate(kind, filled.length ? { header, rows: filled } : {})
    } catch (err) {
      setError(err.message || 'Unable to create the Excel file.')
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

  const currentFile = file.pending
    ? { name: file.pending.name, size: file.pending.size, pending: true }
    : !file.removed && file.existing
      ? {
          name: file.existing.attachedFileName || file.existing.fileName,
          url: file.existing.fileUrl,
          type: file.existing.fileType,
        }
      : null

  const toolbar = (
    <div className={`de-toolbar${dockToolbar ? ' is-docked' : ''}`} role="toolbar" aria-label="Drawing entry actions">
      <div className="de-toolbar-group">
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            setModalError('')
            setModal('import')
          }}
          disabled={!isNew || saving}
          title={isNew ? 'Import a mark from the Excel template' : 'Import is for new marks'}
        >
          Import
        </button>
        <button type="button" className="btn ghost" onClick={() => setModal('attach')} disabled={saving}>
          Attach
        </button>
        <button type="button" className="btn ghost" onClick={handleExport} disabled={saving}>
          Export
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={openRefMarks}
          disabled={!isNew || saving}
          title={isNew ? 'Copy the BOM of an existing mark' : 'Ref Mark No is for new marks'}
        >
          Ref Mark No
        </button>
      </div>
      <div className="de-toolbar-group">
        <span className="de-kind" title="Columns and formulas follow the selected line's UOM">
          UOM {uom || '—'}
        </span>
        {imported ? (
          <span className="de-imported" role="status">
            Imported · not saved yet
          </span>
        ) : null}
        <button
          type="button"
          className={`btn primary${imported ? ' de-pulse' : ''}`}
          title={imported ? 'Click Save to store the imported data' : undefined}
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? 'Saving…' : isNew ? 'Save' : 'Save changes'}
        </button>
        <button type="button" className="btn ghost" onClick={goBack} disabled={saving}>
          {backLabel}
        </button>
      </div>
    </div>
  )

  if (loading || layout.loading) return <div className="state de-state">Loading mark…</div>

  return (
    <div className="de">
      {dockToolbar ? (toolbarTarget ? createPortal(toolbar, toolbarTarget) : null) : toolbar}

      {error ? (
        <div className="state error de-status" role="alert">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="state de-status de-notice" role="status">
          {notice}
        </div>
      ) : null}
      {masterError ? <div className="state error de-status">{masterError}</div> : null}
      {layout.error ? <div className="state error de-status">{layout.error}</div> : null}

      {currentFile ? (
        <div className={`de-pin${currentFile.pending ? ' is-pending' : ''}`} role="group" aria-label="Attached file">
          <svg className="de-pin-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M21 11.5 12.6 19.9a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
          </svg>
          <div className="de-pin-text">
            <span className="de-pin-label">Attached file</span>
            <strong className="de-pin-name" title={currentFile.name}>
              {currentFile.name}
            </strong>
            <span className="de-pin-meta">
              {currentFile.pending
                ? `${formatBytes(currentFile.size)} · uploads to the server when you save`
                : `${currentFile.type ? `${currentFile.type} · ` : ''}saved on the server`}
            </span>
          </div>
          <div className="de-pin-actions">
            {currentFile.url ? (
              <button
                type="button"
                className="btn ghost"
                onClick={() => downloadFile(currentFile.url, currentFile.name).catch((err) => setError(err.message))}
              >
                Download
              </button>
            ) : null}
            <button type="button" className="btn ghost" onClick={() => setModal('attach')} disabled={saving}>
              Replace
            </button>
            <button
              type="button"
              className="btn ghost de-pin-remove"
              aria-label="Remove attachment"
              disabled={saving}
              onClick={() => {
                setFile((prev) => (prev.pending ? { ...prev, pending: null } : { ...prev, removed: true }))
                touch()
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ) : null}

      <section className="de-card de-mark-card" aria-label={isNew ? `New ${sectionLabel(config)}` : `${sectionLabel(config)} ${header.markNo || ''}`}>
        <div className="de-header-grid">
          {lineConfig ? (
            <label className="de-field">
              <span>
                {sectionLabel(lineConfig)}
                <em className="de-req"> *</em>
              </span>
              <select
                className="field-control"
                name="lineId"
                value={currentLineId}
                disabled={!isNew || saving}
                onChange={(event) => {
                  setCurrentLineId(event.target.value)
                  setError('')
                  touch()
                }}
              >
                <option value="">Select {sectionLabel(lineConfig)}</option>
                {lines.map((row) => {
                  const id = recordKey(row, lineConfig)
                  return (
                    <option key={id} value={id}>
                      {lineLabel(row, lineConfig)}
                      {row.uom ? ` · ${String(row.uom).toUpperCase()}` : ''}
                    </option>
                  )
                })}
              </select>
            </label>
          ) : null}
          {headerFields.map((field) => {
            if (field.computed) {
              const value = field.key === 'markWeight' ? totals.markWeight : totals.totalMarkedWgt
              return (
                <label key={field.key} className="de-field">
                  <span>{field.label}</span>
                  <output className="field-control is-computed">{fmt(value)}</output>
                </label>
              )
            }
            const index = editableHeader.findIndex((f) => f.key === field.key)
            return (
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
                  placeholder={field.type === 'date' ? undefined : `Enter ${field.label}`}
                  type={field.type === 'date' ? 'date' : 'text'}
                  inputMode={field.type === 'int' ? 'numeric' : undefined}
                  value={header[field.key] ?? ''}
                  autoComplete="off"
                  onKeyDown={(event) => onHeaderKey(event, index)}
                  onChange={(event) => {
                    let value = event.target.value
                    if (field.type === 'int') value = value.replace(/[^\d]/g, '')
                    if (field.upper) value = value.toUpperCase()
                    setHeaderValue(field.key, value)
                  }}
                />
              </label>
            )
          })}
        </div>
      </section>

      <section className="de-card de-bom-card" aria-label="BOM entries">
        <div className="de-card-head">
          <h3>
            BOM Entries <span className="de-count">{filledCount}</span>
          </h3>
          <div className="de-bom-tools">
            {rows.length > 8 ? (
              <input
                className="field-control de-bom-search"
                placeholder="Search rows…"
                value={bomSearch}
                onChange={(event) => setBomSearch(event.target.value)}
              />
            ) : null}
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
        {bomSearch && !visibleRows.length ? <p className="de-empty">No BOM rows match “{bomSearch}”.</p> : null}
        <BomGrid
          columns={columns}
          rows={visibleRows}
          sections={master.list}
          invalidKeys={invalidKeys}
          onCell={onCell}
          onSection={onSection}
          onDelete={onDelete}
          onAddRow={addRow}
          onLeaveTop={() => headerRefs.current[editableHeader.length - 1]?.focus()}
          isRowEmpty={(row) => isRowEmpty(row, kind)}
          focusRequest={focusRequest}
        />
        <div className="de-footer">
          <span>
            {filledCount} {filledCount === 1 ? 'row' : 'rows'}
            {bomSearch ? ` · showing ${visibleRows.length}` : ''}
          </span>
          <span>
            {headerFields.find((f) => f.key === 'markWeight')?.label || 'Mark Wgt'}: <strong>{fmt(totals.markWeight)}</strong>
          </span>
          <span>
            {headerFields.find((f) => f.key === 'totalMarkedWgt')?.label || 'Total'}:{' '}
            <strong>{fmt(totals.totalMarkedWgt)}</strong>
          </span>
          <span className="de-hint">
            Enter / Tab: next field · ↑ ↓: rows · {columns.find((c) => c.type === 'section')?.label || 'Code'}: type to
            search
          </span>
        </div>
      </section>

      {modal === 'import' ? (
        <FileDropModal
          title="Upload Files"
          accept=".xlsx,.xls"
          hint={`Excel (.xlsx) made from the Export template, up to ${formatBytes(MAX_IMPORT)}.`}
          maxBytes={MAX_IMPORT}
          actionLabel="Import"
          busy={modalBusy}
          error={modalError}
          onPick={handleImport}
          onClose={() => setModal(null)}
        />
      ) : null}
      {modal === 'attach' ? (
        <FileDropModal
          title="Attach Drawing File"
          accept=""
          hint={`Any file type, up to ${formatBytes(MAX_ATTACH)}. It is uploaded when you save.`}
          maxBytes={MAX_ATTACH}
          actionLabel="Attach"
          onPick={(picked) => {
            setFile((prev) => ({ ...prev, pending: picked, removed: false }))
            touch()
            setModal(null)
            setNotice(`File "${picked.name}" attached. It will be uploaded when you save.`)
          }}
          onClose={() => setModal(null)}
        />
      ) : null}
      {modal === 'duplicate' ? (
        <DuplicateMarkModal
          markNo={markKey(header.markNo)}
          existing={duplicates}
          measureLabel={headerFields.find((f) => f.key === 'markWeight')?.label || 'Mark Wgt'}
          busy={modalBusy}
          onCancel={() => setModal(null)}
          onProceed={proceedDuplicate}
        />
      ) : null}
      {modal === 'ref' ? (
        <RefMarkModal
          marks={refMarks.marks}
          loading={refMarks.loading}
          error={refMarks.error}
          measureLabel={headerFields.find((f) => f.key === 'markWeight')?.label || 'Mark Wgt'}
          onCopy={copyMark}
          onClose={() => setModal(null)}
        />
      ) : null}
      {confirmDialog}
    </div>
  )
}
