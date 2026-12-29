import { createPortal } from 'react-dom'

export default function RecordModal({ title, onClose, children, wide = false, extraWide = false, className = '', actionsRef = null }) {
  return createPortal(
    <div className="record-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className={`record-modal${wide ? ' is-wide' : ''}${extraWide ? ' is-extra-wide' : ''}${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="record-modal-header">
          <h2>{title}</h2>
          <div className="record-modal-actions">
            {actionsRef ? <div className="record-modal-slot" ref={actionsRef} /> : null}
            <button type="button" className="btn ghost" onClick={onClose}>
              Close
            </button>
          </div>
        </header>
        <div className="record-modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
