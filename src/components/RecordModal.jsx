export default function RecordModal({ title, onClose, children, wide = false }) {
  return (
    <div className="record-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className={`record-modal${wide ? ' is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="record-modal-header">
          <h2>{title}</h2>
          <button type="button" className="btn ghost" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="record-modal-body">{children}</div>
      </div>
    </div>
  )
}
