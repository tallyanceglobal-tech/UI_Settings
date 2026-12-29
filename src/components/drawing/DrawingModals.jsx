import { useMemo, useRef, useState } from 'react'
import RecordModal from '../RecordModal.jsx'

export function formatBytes(bytes) {
  if (!bytes) return '0 KB'
  const units = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${Number((bytes / 1024 ** i).toFixed(2))} ${units[i]}`
}

/** Drag-and-drop file picker used by Import and Attach (BITS "Upload Files" / "Attach Drawing File"). */
export function FileDropModal({ title, accept, hint, maxBytes, actionLabel, busy, error, onPick, onClose }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState('')

  function choose(next) {
    setLocalError('')
    if (!next) return
    if (maxBytes && next.size > maxBytes) {
      setFile(null)
      setLocalError(`The file must be ${formatBytes(maxBytes)} or smaller.`)
      return
    }
    setFile(next)
  }

  return (
    <RecordModal title={title} onClose={busy ? () => {} : onClose}>
      <div className="dz-body">
        <div
          className={`dz-drop${dragging ? ' is-dragging' : ''}${file ? ' has-file' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click()
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            choose(event.dataTransfer.files?.[0])
          }}
        >
          <strong>{file ? file.name : 'Drag & drop a file here'}</strong>
          <span>{file ? formatBytes(file.size) : 'or click to choose a file'}</span>
          <small>{hint}</small>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          hidden
          onChange={(event) => {
            choose(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        {localError || error ? <div className="state error">{localError || error}</div> : null}
        <div className="dz-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn primary" disabled={!file || busy} onClick={() => onPick(file)}>
            {busy ? 'Please wait…' : actionLabel}
          </button>
        </div>
      </div>
    </RecordModal>
  )
}

/** BITS "Duplicate Mark Number Detected": the mark already exists in this order. */
export function DuplicateMarkModal({ markNo, existing, measureLabel, busy, onCancel, onProceed }) {
  const groups = []
  const seen = new Map()
  existing.forEach((row) => {
    const key = [row.lineId, row.drawingNo, row.attribute2V, row.markWeight, row.markedQty].join('|')
    if (seen.has(key)) seen.get(key).rows += 1
    else {
      const group = { ...row, rows: 1 }
      seen.set(key, group)
      groups.push(group)
    }
  })
  return (
    <RecordModal title="Duplicate Mark Number Detected" onClose={busy ? () => {} : onCancel}>
      <div className="dz-body">
        <p className="de-modal-text">
          Mark No <strong>{markNo}</strong> already exists in this order ({existing.length}{' '}
          {existing.length === 1 ? 'row' : 'rows'}). <strong>Proceed Anyway</strong> adds this Mark Qty to the
          existing mark and updates its drawing details. No new BOM rows are added.
        </p>
        <div className="de-mini-table">
          <div className="de-mini-head">
            <span>Drawing No</span>
            <span>Building</span>
            <span>{measureLabel} | Qty</span>
            <span>BOM rows</span>
          </div>
          {groups.slice(0, 6).map((row, index) => (
            <div key={index} className="de-mini-row">
              <span>{row.drawingNo || '—'}</span>
              <span>{row.attribute2V || '—'}</span>
              <span>
                {row.markWeight ?? '—'} | {row.markedQty ?? '—'}
              </span>
              <span>{row.rows}</span>
            </div>
          ))}
        </div>
        <div className="dz-actions">
          <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={onProceed} disabled={busy}>
            {busy ? 'Saving…' : 'Proceed Anyway'}
          </button>
        </div>
      </div>
    </RecordModal>
  )
}

/** BITS "Copy Mark" (Ref Mark No): pick an existing mark of this order and copy its BOM. */
export function RefMarkModal({ marks, loading, error, measureLabel, onCopy, onClose }) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const text = query.trim().toUpperCase()
    if (!text) return marks
    return marks.filter((mark) =>
      [mark.mark, mark.drawingNo, mark.building].some((value) => String(value || '').toUpperCase().includes(text)),
    )
  }, [marks, query])

  return (
    <RecordModal title="Copy Mark" onClose={onClose}>
      <div className="dz-body">
        <input
          className="field-control"
          placeholder="Search Mark No, Drawing No or Building"
          value={query}
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
        />
        {loading ? <div className="state">Loading marks…</div> : null}
        {error ? <div className="state error">{error}</div> : null}
        {!loading && !error && !filtered.length ? <p className="de-modal-text">No marks found.</p> : null}
        <div className="de-ref-list">
          {filtered.slice(0, 200).map((mark) => (
            <button key={mark.mark} type="button" className="de-ref-item" onClick={() => onCopy(mark)}>
              <strong>{mark.mark}</strong>
              <span>
                {mark.drawingNo || 'No drawing'} · {mark.items} {mark.items === 1 ? 'item' : 'items'} · {measureLabel}{' '}
                {mark.markWeight}
              </span>
            </button>
          ))}
        </div>
      </div>
    </RecordModal>
  )
}
