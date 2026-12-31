import { formatCell } from '../../plugins/production/productionApi.js'

export default function ProductionGrid({
  columns,
  rows,
  rowKey,
  renderCell,
  lead,
  tail,
  empty = 'No records found.',
  footer = null,
  rowClass,
}) {
  if (!rows?.length) {
    return <p className="entity-grid-empty">{empty}</p>
  }
  return (
    <div className="entity-grid-scroll">
      <table className="entity-grid prod-grid">
        <thead>
          <tr>
            {lead ? <th className="prod-grid-lead">{lead.header}</th> : null}
            {columns.map((col) => (
              <th key={col.field} style={col.width ? { minWidth: `${col.width}px` } : undefined}>
                {col.header ?? col.label}
              </th>
            ))}
            {tail ? <th className="prod-grid-tail">{tail.header}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)} className={rowClass ? rowClass(row) : undefined}>
              {lead ? <td className="prod-grid-lead">{lead.cell(row, index)}</td> : null}
              {columns.map((col) => (
                <td key={col.field} className={col.type === 'number' || col.type === 'computed' ? 'is-number' : undefined}>
                  {renderCell ? renderCell(row, col, index) : formatCell(row[col.field])}
                </td>
              ))}
              {tail ? <td className="prod-grid-tail">{tail.cell(row, index)}</td> : null}
            </tr>
          ))}
        </tbody>
        {footer}
      </table>
    </div>
  )
}
