import { useMemo, useState } from 'react'
import { bulkSaveEntityRecords, downloadFile, entityApiKey } from '../../api.js'
import { uomKind } from '../../plugins/calc/drawingEntry.js'
import { parseAttributeJson } from '../../plugins/calc/index.js'
import { round } from '../../plugins/calc/numbers.js'
import { entityModule, useDrawingLayout, useDrawingSetup } from '../../plugins/drawing/layout.js'
import { groupMarks } from '../../plugins/drawing/markModel.js'
import { entityFields, sectionLabel } from '../../utils/entityRelations.js'
import { friendlyFormError } from '../../utils/friendlyError.js'
import './DrawingEntry.css'

const PAGE = 25

/** One line per mark (not per BOM row), so a line with thousands of BOM rows stays readable. */
export default function DrawingMarksList({ config, line, rows, loading, onNew, newLabel = '', onOpen, markHref, onChanged }) {
  const setup = useDrawingSetup()
  const uom = String(line?.uom || rows?.[0]?.uom || '').toUpperCase()
  const kind = uomKind(uom, setup.uoms)
  const allowDelete = Boolean(parseAttributeJson(config?.attributeJson).allowDelete)
  const layout = useDrawingLayout(entityModule(config), kind)
  const label = (key) => layout.header.find((f) => f.key === key)?.label || entityFields(config).find((f) => f.javaName === key)?.prompt || ''
  const title = sectionLabel(config)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const marks = useMemo(() => groupMarks(rows, kind), [rows, kind])
  const filtered = useMemo(() => {
    const text = query.trim().toUpperCase()
    if (!text) return marks
    return marks.filter((mark) =>
      [mark.mark, mark.drawingNo, mark.building].some((value) => String(value || '').toUpperCase().includes(text)),
    )
  }, [marks, query])
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const current = Math.min(page, pages)
  const shown = filtered.slice((current - 1) * PAGE, current * PAGE)
  const summary = useMemo(
    () => ({
      bom: marks.reduce((sum, mark) => sum + mark.items, 0),
      qty: marks.reduce((sum, mark) => sum + mark.markedQty, 0),
      total: round(marks.reduce((sum, mark) => sum + mark.totalMarkedWgt, 0), 3),
    }),
    [marks],
  )

  async function deleteMark(mark) {
    if (!window.confirm(`Delete mark ${mark.mark} and its ${mark.items} BOM rows? This cannot be undone.`)) return
    setBusy(mark.mark)
    setError('')
    try {
      await bulkSaveEntityRecords(entityApiKey(config), { delete: mark.rowIds })
      onChanged?.()
    } catch (err) {
      setError(friendlyFormError(err, config, 'Unable to delete this mark. Please try again.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="de">
      <div className="de-summary">
        <div>
          <span>Marks</span>
          <strong>{marks.length}</strong>
        </div>
        <div>
          <span>BOM rows</span>
          <strong>{summary.bom}</strong>
        </div>
        <div>
          <span>{label('markedQty')}</span>
          <strong>{summary.qty}</strong>
        </div>
        <div>
          <span>{label('totalMarkedWgt')}</span>
          <strong>
            {summary.total} <small>{uom}</small>
          </strong>
        </div>
      </div>

      <div className="de-list-bar">
        <input
          className="field-control"
          placeholder="Search Mark No, Drawing No or Building"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(1)
          }}
        />
        {onNew ? (
          <button type="button" className="btn primary" onClick={onNew}>
            {newLabel || `New ${title}`}
          </button>
        ) : null}
      </div>

      {error ? <div className="state error de-status">{error}</div> : null}
      {loading ? <div className="state de-status">Loading marks…</div> : null}

      {!loading && !marks.length ? (
        <div className="de-empty-card">
          <strong>No marks yet for this line.</strong>
          <span>Click New {title} to enter a drawing, or use Import with the Excel template.</span>
        </div>
      ) : null}

      {!loading && marks.length ? (
        <div className="de-table-wrap">
          <table className="de-table">
            <thead>
              <tr>
                <th>{label('markNo')}</th>
                <th>{label('drawingNo')}</th>
                <th>{label('attribute2V')}</th>
                <th className="num">Items</th>
                <th className="num">{label('markedQty')}</th>
                <th className="num">{label('markWeight')}</th>
                <th className="num">{label('totalMarkedWgt')}</th>
                <th>{label('drawingReceivedDate')}</th>
                <th>{label('targetDate')}</th>
                <th>File</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((mark) => (
                <tr key={mark.mark} onClick={() => onOpen(mark.openId)} className="is-clickable">
                  <td onClick={(event) => event.stopPropagation()}>
                    <a
                      href={markHref ? markHref(mark.openId) : '#'}
                      className="de-mark-link"
                      title={`Open mark ${mark.mark}`}
                      onClick={(event) => {
                        // Ctrl / Shift / middle click: let the browser open the mark in a new tab.
                        if (markHref && (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1)) return
                        event.preventDefault()
                        onOpen(mark.openId)
                      }}
                    >
                      {mark.mark}
                    </a>
                  </td>
                  <td>{mark.drawingNo || '—'}</td>
                  <td>{mark.building || '—'}</td>
                  <td className="num">{mark.items}</td>
                  <td className="num">{mark.markedQty}</td>
                  <td className="num">{mark.markWeight}</td>
                  <td className="num">{mark.totalMarkedWgt}</td>
                  <td>{mark.receivedDate || '—'}</td>
                  <td>{mark.targetDate || '—'}</td>
                  <td onClick={(event) => event.stopPropagation()}>
                    {mark.file ? (
                      <button
                        type="button"
                        className="de-link"
                        onClick={() =>
                          downloadFile(mark.file.fileUrl, mark.file.attachedFileName || mark.file.fileName).catch(
                            (err) => setError(err.message),
                          )
                        }
                      >
                        {mark.file.attachedFileName || 'Download'}
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="de-row-actions" onClick={(event) => event.stopPropagation()}>
                    <button type="button" className="btn ghost" onClick={() => onOpen(mark.openId)}>
                      Open
                    </button>
                    {allowDelete ? (
                      <button
                        type="button"
                        className="btn ghost de-danger"
                        onClick={() => deleteMark(mark)}
                        disabled={busy === mark.mark}
                      >
                        {busy === mark.mark ? 'Deleting…' : 'Delete'}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pages > 1 ? (
            <div className="de-pager">
              <span>
                {(current - 1) * PAGE + 1}–{Math.min(current * PAGE, filtered.length)} of {filtered.length} marks
              </span>
              <button type="button" className="btn ghost" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                Previous
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={current >= pages}
                onClick={() => setPage(current + 1)}
              >
                Next
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
