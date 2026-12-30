import { useMemo, useState } from 'react'
import { bulkSaveEntityRecords, entityApiKey } from '../../api.js'
import { uomKind } from '../../plugins/calc/drawingEntry.js'
import { parseAttributeJson } from '../../plugins/calc/index.js'
import { num, round } from '../../plugins/calc/numbers.js'
import { useDrawingLayout, useDrawingSetup } from '../../plugins/drawing/layout.js'
import { recordKey, sectionLabel } from '../../utils/entityRelations.js'
import { friendlyFormError } from '../../utils/friendlyError.js'
import { useConfirm } from '../ConfirmDialog.jsx'
import './DrawingEntry.css'

const PAGE = 25

function show(value) {
  return value == null || value === '' ? '—' : String(value)
}

/**
 * Saved entries of an Erection / Alignment / Painting / Pre-Fabricated line.
 * The columns are the module's drawing_entry_layout (header fields, then the entry columns).
 */
export default function ModuleEntryList({ config, dataModule, line, rows, loading, onNew, newLabel = '', onOpen, entryHref, onChanged }) {
  const setup = useDrawingSetup()
  const uom = String(line?.uom || '').toUpperCase()
  const kind = uomKind(uom, setup.uoms)
  const layout = useDrawingLayout(dataModule, kind)
  const allowDelete = Boolean(parseAttributeJson(config?.attributeJson).allowDelete)
  const title = sectionLabel(config)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirm, confirmDialog] = useConfirm()

  const columns = useMemo(() => [...layout.header, ...layout.rows], [layout.header, layout.rows])
  const markCol = layout.rows.find((col) => col.key === 'markNo') || layout.rows[0]
  const totalCol = layout.rows.find((col) => col.computed)
  const qtyCol = layout.rows.find((col) => col.key === 'markQty')

  const filtered = useMemo(() => {
    const text = query.trim().toUpperCase()
    const list = (rows || []).slice().sort((a, b) => (Number(recordKey(b, config)) || 0) - (Number(recordKey(a, config)) || 0))
    if (!text) return list
    return list.filter((row) => columns.some((col) => String(row[col.key] ?? '').toUpperCase().includes(text)))
  }, [rows, query, columns, config])
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const current = Math.min(page, pages)
  const shown = filtered.slice((current - 1) * PAGE, current * PAGE)
  const summary = useMemo(
    () => ({
      qty: round((rows || []).reduce((sum, row) => sum + num(qtyCol ? row[qtyCol.key] : 0), 0), 3),
      total: round((rows || []).reduce((sum, row) => sum + num(totalCol ? row[totalCol.key] : 0), 0), 3),
    }),
    [rows, qtyCol, totalCol],
  )

  async function deleteRow(row) {
    const id = recordKey(row, config)
    const ok = await confirm({
      title: `Delete ${markCol?.label || 'entry'} ${row[markCol?.key] || ''}?`,
      message: 'This entry will be deleted from the database. This cannot be undone.',
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    setBusy(id)
    setError('')
    try {
      await bulkSaveEntityRecords(entityApiKey(config), { delete: [id] })
      onChanged?.()
    } catch (err) {
      setError(friendlyFormError(err, config, 'Unable to delete this entry. Please try again.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="de">
      <div className="de-summary">
        <div>
          <span>Entries</span>
          <strong>{(rows || []).length}</strong>
        </div>
        {qtyCol ? (
          <div>
            <span>{qtyCol.label}</span>
            <strong>{summary.qty}</strong>
          </div>
        ) : null}
        {totalCol ? (
          <div>
            <span>{totalCol.label}</span>
            <strong>
              {summary.total} <small>{uom}</small>
            </strong>
          </div>
        ) : null}
      </div>

      <div className="de-list-bar">
        <input
          className="field-control"
          placeholder={`Search ${columns.slice(0, 3).map((col) => col.label).join(', ')}`}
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

      {error || layout.error ? <div className="state error de-status">{error || layout.error}</div> : null}
      {loading || layout.loading ? <div className="state de-status">Loading entries…</div> : null}

      {!loading && !layout.loading && !filtered.length ? (
        <div className="de-empty-card">
          <strong>{query ? `No entries match “${query}”.` : 'No entries yet for this line.'}</strong>
          {query ? null : <span>Click New {title} to enter one.</span>}
        </div>
      ) : null}

      {!loading && !layout.loading && filtered.length ? (
        <div className="de-table-wrap">
          <table className="de-table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={`${col.section}-${col.key}`} className={col.type === 'number' || col.type === 'int' ? 'num' : undefined}>
                    {col.label}
                  </th>
                ))}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const id = recordKey(row, config)
                return (
                  <tr key={id} onClick={() => onOpen(id)} className="is-clickable">
                    {columns.map((col) =>
                      col.key === markCol?.key && col.section === markCol.section ? (
                        <td key={`${col.section}-${col.key}`} onClick={(event) => event.stopPropagation()}>
                          <a
                            href={entryHref ? entryHref(id) : '#'}
                            className="de-mark-link"
                            title={`Open ${col.label} ${row[col.key] || ''}`}
                            onClick={(event) => {
                              if (entryHref && (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1)) return
                              event.preventDefault()
                              onOpen(id)
                            }}
                          >
                            {show(row[col.key])}
                          </a>
                        </td>
                      ) : (
                        <td key={`${col.section}-${col.key}`} className={col.type === 'number' || col.type === 'int' ? 'num' : undefined}>
                          {show(row[col.key])}
                        </td>
                      ),
                    )}
                    <td className="de-row-actions" onClick={(event) => event.stopPropagation()}>
                      <button type="button" className="btn ghost" onClick={() => onOpen(id)}>
                        Open
                      </button>
                      {allowDelete ? (
                        <button type="button" className="btn ghost de-danger" onClick={() => deleteRow(row)} disabled={busy === id}>
                          {busy === id ? 'Deleting…' : 'Delete'}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {pages > 1 ? (
            <div className="de-pager">
              <span>
                {(current - 1) * PAGE + 1}–{Math.min(current * PAGE, filtered.length)} of {filtered.length} entries
              </span>
              <button type="button" className="btn ghost" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                Previous
              </button>
              <button type="button" className="btn ghost" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                Next
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      {confirmDialog}
    </div>
  )
}
