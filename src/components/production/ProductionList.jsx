import { useState } from 'react'
import { SkeletonTable } from '../Skeleton.jsx'
import { useConfirm } from '../ConfirmDialog.jsx'
import { formatCell, productionApi } from '../../plugins/production/productionApi.js'
import FilterBar from './FilterBar.jsx'
import LineChips from './LineChips.jsx'
import ProductionGrid from './ProductionGrid.jsx'

export default function ProductionList({ fields, values, onChange }) {
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirm, confirmDialog] = useConfirm()

  async function load(next = values) {
    setBusy(true)
    setError('')
    try {
      setData(await productionApi.records(next.lineId, next.raNo))
    } catch (err) {
      setData(null)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(row) {
    const moveTo = data?.line?.moveTo?.label
    const ok = await confirm({
      title: 'Delete production',
      message: `Delete mark ${row.markNo} from ${row.raNo}?${moveTo ? ` It is also removed from ${moveTo}.` : ''}`,
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    setError('')
    setNotice('')
    try {
      await productionApi.deleteRecord({
        lineId: values.lineId,
        raNo: row.raNo,
        drawingNo: row.drawingNo,
        markNo: row.markNo,
      })
      setNotice(`Mark ${row.markNo} deleted from ${row.raNo}.`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const columns = data?.columns || []
  const totals = data?.totals

  return (
    <div className="prod-body">
      <FilterBar
        fields={fields}
        values={values}
        onChange={(name, next) => {
          onChange(name, next)
          setData(null)
          setNotice('')
        }}
        onSearch={() => load()}
        busy={busy}
      />
      {error ? <div className="state error">{error}</div> : null}
      {notice ? <div className="state prod-notice">{notice}</div> : null}
      {busy && !data ? <SkeletonTable cols={9} label="Loading production" /> : null}
      {data ? (
        <div className="prod-panel">
          <LineChips line={data.line} />
          <ProductionGrid
            columns={columns}
            rows={data.rows}
            rowKey={(row) => `${row.raNo}|${row.drawingNo}|${row.markNo}`}
            tail={{
              header: 'Actions',
              cell: (row) => (
                <button type="button" className="btn ghost prod-danger" onClick={() => remove(row)}>
                  Delete
                </button>
              ),
            }}
            empty="No production for this selection yet."
            footer={
              totals && data.rows.length ? (
                <tfoot>
                  <tr>
                    {columns.map((col, index) => (
                      <td key={col.field} className={col.field === 'qty' || col.field === 'totalWeight' ? 'is-number' : undefined}>
                        {index === 0 ? `Total (${totals.marks})` : col.field === 'qty' ? formatCell(totals.qty) : col.field === 'totalWeight' ? formatCell(totals.totalWeight) : ''}
                      </td>
                    ))}
                    <td />
                  </tr>
                </tfoot>
              ) : null
            }
          />
        </div>
      ) : null}
      {confirmDialog}
    </div>
  )
}
