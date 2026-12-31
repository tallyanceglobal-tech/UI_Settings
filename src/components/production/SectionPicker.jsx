import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatCell } from '../../plugins/production/productionApi.js'

export default function SectionPicker({ value, sections, onPick, edited, title, label }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [pos, setPos] = useState(null)
  const buttonRef = useRef(null)
  const panelRef = useRef(null)

  useLayoutEffect(() => {
    if (!open) return undefined
    const place = () => {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.max(rect.width, 300)
      const left = Math.min(rect.left, window.innerWidth - width - 8)
      const below = window.innerHeight - rect.bottom
      const top = below < 300 && rect.top > below ? Math.max(8, rect.top - 304) : rect.bottom + 4
      setPos({ top, left: Math.max(8, left), width })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (buttonRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return
      setOpen(false)
    }
    const escape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase()
    const list = text
      ? sections.filter(
          (item) =>
            String(item.code || '').toLowerCase().includes(text) ||
            String(item.name || '').toLowerCase().includes(text),
        )
      : sections
    return list.slice(0, 200)
  }, [sections, query])

  function pick(item) {
    setOpen(false)
    setQuery('')
    onPick(item)
  }

  return (
    <>
      <button
        type="button"
        ref={buttonRef}
        className={`prod-cell-input prod-section-btn${edited ? ' is-edited' : ''}`}
        title={title}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{value || 'Select code'}</span>
        <span aria-hidden="true" className="prod-section-caret">▾</span>
      </button>
      {open && pos
        ? createPortal(
            <div
              ref={panelRef}
              className="prod-section-panel"
              style={{ top: pos.top, left: pos.left, width: pos.width }}
              role="dialog"
              aria-label={label}
            >
              <input
                className="field-control"
                autoFocus
                placeholder="Search code or name"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && visible.length) {
                    event.preventDefault()
                    pick(visible[0])
                  }
                }}
              />
              <div className="prod-section-list" role="listbox">
                {visible.length ? (
                  visible.map((item) => (
                    <button
                      type="button"
                      key={item.code}
                      role="option"
                      aria-selected={item.code === value}
                      className={`prod-section-option${item.code === value ? ' is-current' : ''}`}
                      onClick={() => pick(item)}
                    >
                      <strong>{item.code}</strong>
                      <span>{item.name}</span>
                      <em>{formatCell(item.wgt)}</em>
                    </button>
                  ))
                ) : (
                  <div className="prod-muted prod-section-empty">No section codes match.</div>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
