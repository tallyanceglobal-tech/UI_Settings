import { useCallback, useEffect, useState } from 'react'
import { SkeletonTable } from '../Skeleton.jsx'
import { formatCell, productionApi } from '../../plugins/production/productionApi.js'
import LineChips from './LineChips.jsx'
import ProductionGrid from './ProductionGrid.jsx'
import RaNoField from './RaNoField.jsx'

export default function StageProduction({ line, raLabel }) {
  const [pool, setPool] = useState(null)
  const [qty, setQty] = useState({})
  const [raNo, setRaNo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [raVersion, setRaVersion] = useState(0)

  const load = useCallback(async () => {
    try {
      setPool(await productionApi.pool(line.lineId))
    } catch (err) {
      setError(err.message)
    }
  }, [line.lineId])

  useEffect(() => {
    load()
  }, [load])

  const rows = pool?.rows || []
  const entered = rows.filter((row) => Number(qty[row.poolId]) > 0)

  async function submit() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await productionApi.submitStage({
        lineId: line.lineId,
        raNo,
        items: entered.map((row) => ({ poolId: row.poolId, qty: qty[row.poolId] })),
      })
      setNotice(
        `Saved ${formatCell(result.qty)} for ${result.marks} mark(s) to ${result.raNo}.${result.movedTo ? ` Moved to ${result.movedTo}.` : ''}`,
      )
      setQty({})
      setRaVersion((v) => v + 1)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="prod-panel">
      <LineChips line={line} />
      {error ? <div className="state error">{error}</div> : null}
      {notice ? <div className="state prod-notice">{notice}</div> : null}
      <div className="prod-toolbar">
        <span className="prod-muted">{rows.length} mark(s) waiting</span>
        <div className="prod-toolbar-group">
          <button
            type="button"
            className="btn ghost"
            disabled={!rows.length}
            onClick={() => setQty(Object.fromEntries(rows.map((row) => [row.poolId, String(row.remainingQty)])))}
          >
            Fill remaining
          </button>
          <button type="button" className="btn ghost" disabled={!entered.length} onClick={() => setQty({})}>
            Clear
          </button>
        </div>
      </div>
      {pool ? (
        <ProductionGrid
          columns={pool.columns || []}
          rows={rows}
          rowKey={(row) => String(row.poolId)}
          renderCell={(row, col) =>
            col.type === 'input' ? (
              <input
                className={`prod-cell-input${Number(qty[row.poolId]) > Number(row.remainingQty) ? ' is-invalid' : ''}`}
                inputMode="decimal"
                value={qty[row.poolId] ?? ''}
                placeholder="0"
                onChange={(event) => setQty((current) => ({ ...current, [row.poolId]: event.target.value }))}
              />
            ) : (
              formatCell(row[col.field])
            )
          }
          empty={`Nothing is waiting for ${line.moduleName}. Marks arrive here after the previous stage moves them, or from its drawing entry.`}
        />
      ) : (
        <SkeletonTable cols={8} label="Loading marks" />
      )}
      <div className="prod-submit">
        <RaNoField lineId={line.lineId} value={raNo} onChange={setRaNo} label={raLabel} version={raVersion} />
        <div className="prod-submit-actions">
          <button
            type="button"
            className="btn primary"
            disabled={!entered.length || !raNo.trim() || busy}
            onClick={submit}
          >
            {busy ? 'Saving…' : 'Submit'}
          </button>
        </div>
      </div>
    </div>
  )
}
