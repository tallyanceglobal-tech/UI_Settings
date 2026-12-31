export default function LineChips({ line }) {
  if (!line) return null
  return (
    <div className="prod-chips">
      <span className="prod-chip is-brand">{line.moduleName}</span>
      {line.uom ? <span className="prod-chip">UOM {line.uom}</span> : null}
      <span className="prod-chip">{line.label}</span>
      {line.moveTo ? (
        <span className={`prod-chip ${line.moveTo.allowed ? 'is-ok' : 'is-warn'}`}>
          Move To {line.moveTo.label}
        </span>
      ) : (
        <span className="prod-chip is-muted">Move To not set</span>
      )}
    </div>
  )
}
