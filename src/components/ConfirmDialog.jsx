import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './ConfirmDialog.css'

/** In-app confirmation dialog. Enter confirms, Escape or a click outside cancels. */
export function ConfirmDialog({ title, message, confirmLabel = 'Yes', cancelLabel = 'Cancel', danger = false, onClose }) {
  const confirmRef = useRef(null)

  useEffect(() => {
    confirmRef.current?.focus()
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return createPortal(
    <div className="confirm-backdrop" role="presentation" onMouseDown={() => onClose(false)}>
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title">{title}</h2>
        {message ? <p id="confirm-message">{message}</p> : null}
        <div className="confirm-actions">
          <button type="button" className="btn ghost" onClick={() => onClose(false)}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={`btn primary${danger ? ' confirm-danger' : ''}`}
            onClick={() => onClose(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * const [confirm, confirmDialog] = useConfirm()
 * if (!(await confirm({ title, message, confirmLabel, danger }))) return
 * Render {confirmDialog} somewhere in the component.
 */
export function useConfirm() {
  const [request, setRequest] = useState(null)
  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setRequest({ ...options, resolve })
      }),
    [],
  )
  const close = useCallback(
    (ok) => {
      setRequest((current) => {
        current?.resolve(Boolean(ok))
        return null
      })
    },
    [],
  )
  const dialog = request ? (
    <ConfirmDialog
      title={request.title}
      message={request.message}
      confirmLabel={request.confirmLabel}
      cancelLabel={request.cancelLabel}
      danger={request.danger}
      onClose={close}
    />
  ) : null
  return [confirm, dialog]
}
