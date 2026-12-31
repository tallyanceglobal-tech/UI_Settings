import { formatCell, isNumeric, totalsLead, valueAt } from './reportColumns.js'

function rowClass(row) {
  const names = []
  if (row?._type === 'subtotal') names.push('report-subtotal')
  if (row?._changed) names.push('report-changed')
  return names.length ? names.join(' ') : undefined
}

function cellClass(col) {
  const names = []
  if (isNumeric(col)) names.push('is-number')
  if (col.highlight) names.push('is-highlight')
  return names.length ? names.join(' ') : undefined
}

export default function ReportTable({ headerRows, leaves, rows, totals, totalLabel, emptyText, tableClass, offset = 0 }) {
  const lead = totalsLead(leaves, totals)
  return (
    <table className={tableClass}>
      <thead>
        {headerRows.map((cells, level) => (
          <tr key={level} className={level === headerRows.length - 1 ? 'report-head-last' : 'report-head-group'}>
            {cells.map((cell) => (
              <th
                key={cell.id}
                colSpan={cell.colSpan > 1 ? cell.colSpan : undefined}
                rowSpan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
                scope={cell.group ? 'colgroup' : 'col'}
                className={[cell.group ? 'is-group' : '', cell.leaf && isNumeric(cell.leaf) ? 'is-number' : ''].join(' ').trim() || undefined}
              >
                {cell.label}
              </th>
            ))}
          </tr>
        ))}
      </thead>
      <tbody>
        {rows.length ? (
          rows.map((row, index) => (
            <tr key={offset + index} className={rowClass(row)}>
              {leaves.map((col) => (
                <td key={col.id} className={cellClass(col)}>
                  {formatCell(col, valueAt(row, col.path), row)}
                </td>
              ))}
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={Math.max(leaves.length, 1)} className="prod-muted report-empty">
              {emptyText}
            </td>
          </tr>
        )}
      </tbody>
      {rows.length && totals ? (
        <tfoot>
          <tr className="report-total">
            <td colSpan={lead > 1 ? lead : undefined}>{totalLabel}</td>
            {leaves.slice(lead).map((col) => (
              <td key={col.id} className={isNumeric(col) ? 'is-number' : undefined}>
                {formatCell(col, valueAt(totals, col.path), { _type: 'total' })}
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  )
}
