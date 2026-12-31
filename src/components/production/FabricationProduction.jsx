import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SkeletonTable } from '../Skeleton.jsx'
import { useConfirm } from '../ConfirmDialog.jsx'
import { formatCell, productionApi } from '../../plugins/production/productionApi.js'
import LineChips from './LineChips.jsx'
import ProductionGrid from './ProductionGrid.jsx'
import RaNoField from './RaNoField.jsx'
import SectionPicker from './SectionPicker.jsx'

function markId(row) {
  return `${row.drawingNo || ''}|${row.markNo || ''}`
}

function toMarkState(body) {
  return {
    key: markId(body.mark),
    mark: body.mark,
    qty: String(body.mark?.remainingQty ?? ''),
    rows: (body.rows || []).map((row) => ({ entryId: row.entryId, original: row, values: {}, computed: {}, stages: {}, remarks: '' })),
    preview: null,
  }
}

function previewSignature(item) {
  return JSON.stringify([item.qty, item.rows.map((row) => [row.entryId, row.values])])
}

function hasEdits(item) {
  return item.rows.some((row) => Object.keys(row.values).length > 0)
}

function sameValue(left, right) {
  const a = left == null ? '' : String(left).trim()
  const b = right == null ? '' : String(right).trim()
  if (a === b) return true
  const na = Number(a)
  const nb = Number(b)
  return a !== '' && b !== '' && Number.isFinite(na) && Number.isFinite(nb) && na === nb
}

export default function FabricationProduction({ line, raLabel }) {
  const [marks, setMarks] = useState(null)
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [open, setOpen] = useState([])
  const [columns, setColumns] = useState([])
  const [stages, setStages] = useState([])
  const [raNo, setRaNo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [raVersion, setRaVersion] = useState(0)
  const [confirm, confirmDialog] = useConfirm()
  const [sections, setSections] = useState([])
  const previewed = useRef(new Map())

  useEffect(() => {
    let cancelled = false
    productionApi
      .sections(line.lineId)
      .then((body) => {
        if (!cancelled) setSections(body?.data || [])
      })
      .catch(() => {
        if (!cancelled) setSections([])
      })
    return () => {
      cancelled = true
    }
  }, [line.lineId])

  useEffect(() => {
    const pending = open.filter((item) => previewed.current.get(item.key) !== previewSignature(item))
    if (!pending.length) return undefined
    const timer = setTimeout(() => {
      pending.forEach(async (item) => {
        const signature = previewSignature(item)
        previewed.current.set(item.key, signature)
        if (!hasEdits(item)) {
          setOpen((current) =>
            current.map((m) =>
              m.key === item.key && previewSignature(m) === signature
                ? { ...m, preview: null, rows: m.rows.map((r) => ({ ...r, computed: {} })) }
                : m,
            ),
          )
          return
        }
        try {
          const result = await productionApi.preview({
            lineId: line.lineId,
            drawingNo: item.mark.drawingNo,
            markNo: item.mark.markNo,
            qty: item.qty,
            rows: item.rows.map((row) => ({ entryId: row.entryId, values: row.values })),
          })
          const byId = new Map((result.rows || []).map((row) => [String(row.entryId), row]))
          setOpen((current) =>
            current.map((m) =>
              m.key === item.key && previewSignature(m) === signature
                ? {
                    ...m,
                    preview: { markWeight: result.markWeight, totalWeight: result.totalWeight },
                    rows: m.rows.map((r) => ({ ...r, computed: byId.get(String(r.entryId)) || {} })),
                  }
                : m,
            ),
          )
          setError('')
        } catch (err) {
          previewed.current.delete(item.key)
          setError(err.message)
        }
      })
    }, 350)
    return () => clearTimeout(timer)
  }, [open, line.lineId])

  const loadMarks = useCallback(async () => {
    try {
      setMarks(await productionApi.marks(line.lineId))
    } catch (err) {
      setError(err.message)
    }
  }, [line.lineId])

  useEffect(() => {
    loadMarks()
  }, [loadMarks])

  const visibleMarks = useMemo(() => {
    const query = filter.trim().toLowerCase()
    const rows = marks?.rows || []
    if (!query) return rows
    return rows.filter((row) =>
      ['buildingName', 'drawingNo', 'markNo'].some((key) => String(row[key] ?? '').toLowerCase().includes(query)),
    )
  }, [marks, filter])

  function toggle(row) {
    setSelected((current) => {
      const next = new Set(current)
      const id = markId(row)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function openSelected() {
    const picked = (marks?.rows || []).filter((row) => selected.has(markId(row)))
    if (!picked.length) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const bodies = await Promise.all(picked.map((row) => productionApi.bom(line.lineId, row.drawingNo, row.markNo)))
      setColumns(bodies[0]?.columns || [])
      setStages(bodies[0]?.stages || [])
      previewed.current = new Map()
      const states = bodies.map(toMarkState)
      states.forEach((state) => previewed.current.set(state.key, previewSignature(state)))
      setOpen(states)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function updateMark(key, change) {
    setOpen((current) => current.map((item) => (item.key === key ? change(item) : item)))
  }

  function updateRow(key, entryId, change) {
    updateMark(key, (item) => ({
      ...item,
      rows: item.rows.map((row) => (row.entryId === entryId ? change(row) : row)),
    }))
  }

  function tickStage(row, code, checked) {
    const index = stages.findIndex((stage) => stage.code === code)
    const next = { ...row.stages }
    stages.forEach((stage, i) => {
      if (checked && i <= index) next[stage.code] = true
      if (!checked && i >= index) next[stage.code] = false
    })
    return { ...row, stages: next }
  }

  async function deleteRow(item, row) {
    const ok = await confirm({
      title: 'Delete BOM row',
      message: `Delete this row of mark ${item.mark.markNo} from the drawing entry? The mark weight is recalculated.`,
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    setError('')
    try {
      await productionApi.deleteBomRow(line.lineId, row.entryId)
      const body = await productionApi.bom(line.lineId, item.mark.drawingNo, item.mark.markNo)
      updateMark(item.key, (current) => {
        const fresh = toMarkState(body)
        const kept = new Map(current.rows.map((r) => [r.entryId, r]))
        previewed.current.delete(current.key)
        return {
          ...fresh,
          qty: current.qty,
          rows: fresh.rows.map((r) => (kept.has(r.entryId) ? { ...kept.get(r.entryId), original: r.original } : r)),
        }
      })
      setNotice('BOM row deleted.')
      loadMarks()
    } catch (err) {
      setError(err.message)
      if (/no drawing entry rows/i.test(err.message)) {
        setOpen((current) => current.filter((m) => m.key !== item.key))
        loadMarks()
      }
    }
  }

  async function submit() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await productionApi.submitFabrication({
        lineId: line.lineId,
        raNo,
        marks: open.map((item) => ({
          drawingNo: item.mark.drawingNo,
          markNo: item.mark.markNo,
          qty: item.qty,
          rows: item.rows.map((row) => ({
            entryId: row.entryId,
            values: row.values,
            stages: row.stages,
            remarks: row.remarks,
          })),
        })),
      })
      setNotice(
        `Saved ${result.marks} mark(s) to ${result.raNo}.${result.movedTo ? ` Moved to ${result.movedTo}.` : ''}`,
      )
      setOpen([])
      setSelected(new Set())
      setRaVersion((v) => v + 1)
      loadMarks()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function shown(row, field) {
    return Object.prototype.hasOwnProperty.call(row.computed, field) ? row.computed[field] : row.original[field]
  }

  function pickSection(item, row, col, section) {
    updateRow(item.key, row.entryId, (r) => {
      const previousName = shown(r, 'sessionName')
      const values = { ...r.values, [col.field]: section.code }
      delete values.sessionName
      delete values.sessionWeight
      if (sameValue(section.code, r.original[col.field])) delete values[col.field]
      const changed = previousName && !sameValue(previousName, section.name)
      return { ...r, values, remarks: changed ? String(previousName) : r.remarks }
    })
  }

  function renderBomCell(item, row, col) {
    if (col.field === 'remarks') {
      return (
        <input
          className="prod-cell-input is-wide"
          value={row.remarks}
          placeholder={row.original.remarks || ''}
          onChange={(event) => updateRow(item.key, row.entryId, (r) => ({ ...r, remarks: event.target.value }))}
        />
      )
    }
    const original = row.original[col.field]
    if (!col.editable) {
      const value = shown(row, col.field)
      const changed = !sameValue(value, original)
      return changed ? (
        <span className="prod-cell-changed" title={`Was ${formatCell(original) || 'blank'}`}>
          {formatCell(value)}
        </span>
      ) : (
        formatCell(value)
      )
    }
    const current = Object.prototype.hasOwnProperty.call(row.values, col.field)
      ? row.values[col.field]
      : shown(row, col.field) ?? ''
    const edited = !sameValue(current, original)
    if (col.type === 'section' && sections.length) {
      return (
        <SectionPicker
          value={current == null ? '' : String(current)}
          sections={sections}
          edited={edited}
          label={col.label}
          title={edited ? `Was ${formatCell(original) || 'blank'}` : undefined}
          onPick={(section) => pickSection(item, row, col, section)}
        />
      )
    }
    return (
      <input
        className={`prod-cell-input${edited ? ' is-edited' : ''}`}
        value={current ?? ''}
        title={edited ? `Was ${formatCell(original) || 'blank'}` : undefined}
        inputMode={col.type === 'text' || col.type === 'section' ? undefined : 'decimal'}
        onChange={(event) =>
          updateRow(item.key, row.entryId, (r) => ({ ...r, values: { ...r.values, [col.field]: event.target.value } }))
        }
      />
    )
  }

  const bomColumns = useMemo(
    () => [
      ...columns.filter((col) => col.field !== 'remarks'),
      ...stages.map((stage) => ({ field: `stage:${stage.code}`, label: stage.label, type: 'stage', stage })),
      ...columns.filter((col) => col.field === 'remarks'),
    ],
    [columns, stages],
  )

  const canSubmit = open.length > 0 && raNo.trim() !== '' && !busy

  return (
    <div className="prod-panel">
      <LineChips line={line} />
      {error ? <div className="state error">{error}</div> : null}
      {notice ? <div className="state prod-notice">{notice}</div> : null}

      {!open.length ? (
        <>
          <div className="prod-toolbar">
            <input
              type="search"
              className="field-control prod-search"
              placeholder="Filter by building, drawing or mark"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            <button type="button" className="btn primary" disabled={!selected.size || busy} onClick={openSelected}>
              {busy ? 'Loading…' : `Open selected (${selected.size})`}
            </button>
          </div>
          {busy ? (
            <SkeletonTable cols={9} rows={4} label="Opening BOM" />
          ) : marks ? (
            <ProductionGrid
              columns={marks.columns || []}
              rows={visibleMarks}
              rowKey={markId}
              rowClass={(row) => (Number(row.remainingQty) > 0 ? undefined : 'is-done')}
              lead={{
                header: (
                  <input
                    type="checkbox"
                    aria-label="Select all marks"
                    checked={visibleMarks.length > 0 && visibleMarks.filter((r) => Number(r.remainingQty) > 0).every((r) => selected.has(markId(r)))}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? new Set(visibleMarks.filter((r) => Number(r.remainingQty) > 0).map(markId))
                          : new Set(),
                      )
                    }
                  />
                ),
                cell: (row) => (
                  <input
                    type="checkbox"
                    aria-label={`Select mark ${row.markNo}`}
                    disabled={!(Number(row.remainingQty) > 0)}
                    checked={selected.has(markId(row))}
                    onChange={() => toggle(row)}
                  />
                ),
              }}
              empty="No marks in the drawing entry of this service."
            />
          ) : (
            <SkeletonTable cols={8} label="Loading marks" />
          )}
        </>
      ) : (
        <>
          {open.map((item) => (
            <section key={item.key} className="prod-mark">
              <header className="prod-mark-head">
                <div className="prod-mark-facts">
                  {item.mark.buildingName ? <span>{item.mark.buildingName}</span> : null}
                  <span>{item.mark.drawingNo || '—'}</span>
                  <strong>{item.mark.markNo}</strong>
                  <span>
                    {formatCell(item.mark.producedQty)} / {formatCell(item.mark.markedQty)} done
                  </span>
                  {item.preview ? (
                    <span className="prod-cell-changed">
                      Mark weight {formatCell(item.mark.markWeight)} → {formatCell(item.preview.markWeight)}
                    </span>
                  ) : null}
                </div>
                <label className="prod-qty">
                  <span className="field-label">Qty now (max {formatCell(item.mark.remainingQty)})</span>
                  <input
                    className="field-control"
                    inputMode="decimal"
                    value={item.qty}
                    onChange={(event) => updateMark(item.key, (m) => ({ ...m, qty: event.target.value }))}
                  />
                </label>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setOpen((current) => current.filter((m) => m.key !== item.key))}
                >
                  Remove
                </button>
              </header>
              <ProductionGrid
                columns={bomColumns.map((col) =>
                  col.type === 'stage'
                    ? {
                        ...col,
                        header: (
                          <label className="prod-stage-head">
                            <input
                              type="checkbox"
                              checked={item.rows.length > 0 && item.rows.every((r) => r.stages[col.stage.code])}
                              onChange={(event) =>
                                updateMark(item.key, (m) => ({
                                  ...m,
                                  rows: m.rows.map((r) => tickStage(r, col.stage.code, event.target.checked)),
                                }))
                              }
                            />
                            {col.label}
                          </label>
                        ),
                      }
                    : col,
                )}
                rows={item.rows}
                rowKey={(row) => String(row.entryId)}
                renderCell={(row, col) =>
                  col.type === 'stage' ? (
                    <input
                      type="checkbox"
                      aria-label={col.label}
                      checked={Boolean(row.stages[col.stage.code])}
                      onChange={(event) =>
                        updateRow(item.key, row.entryId, (r) => tickStage(r, col.stage.code, event.target.checked))
                      }
                    />
                  ) : (
                    renderBomCell(item, row, col)
                  )
                }
                tail={{
                  header: 'Actions',
                  cell: (row) => (
                    <button type="button" className="btn ghost prod-danger" onClick={() => deleteRow(item, row)}>
                      Delete
                    </button>
                  ),
                }}
              />
            </section>
          ))}
          <div className="prod-submit">
            <RaNoField lineId={line.lineId} value={raNo} onChange={setRaNo} label={raLabel} version={raVersion} />
            <div className="prod-submit-actions">
              <button type="button" className="btn ghost" onClick={() => setOpen([])} disabled={busy}>
                Back to marks
              </button>
              <button type="button" className="btn primary" disabled={!canSubmit} onClick={submit}>
                {busy ? 'Saving…' : 'Submit'}
              </button>
            </div>
          </div>
        </>
      )}
      {confirmDialog}
    </div>
  )
}
