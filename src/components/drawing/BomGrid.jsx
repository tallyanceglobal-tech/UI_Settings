import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

// Only the rows in view are drawn, so a mark with hundreds or thousands of BOM rows stays fast.
export const ROW_H = 42
const HEAD_H = 38
const OVERSCAN = 8

function cleanInput(type, value) {
  if (type === 'int') return value.replace(/[^\d]/g, '')
  if (type === 'number') {
    const cleaned = value.replace(/[^\d.]/g, '')
    const dot = cleaned.indexOf('.')
    return dot === -1 ? cleaned : cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '')
  }
  return value
}

function display(value, computed) {
  if (value == null || value === '') return ''
  if (!computed) return String(value)
  const n = Number(value)
  return Number.isFinite(n) ? String(Number(n.toFixed(3))) : String(value)
}

const BomRow = memo(function BomRow({
  row,
  number,
  vIndex,
  top,
  columns,
  template,
  invalidSection,
  onCell,
  onSectionFocus,
  onSectionBlur,
  onDelete,
}) {
  return (
    <div className={`bom-row${vIndex % 2 ? ' is-alt' : ''}`} role="row" style={{ top, gridTemplateColumns: template }}>
      <span className="bom-num" role="cell">
        {number}
      </span>
      {columns.map((col, c) => {
        if (col.computed) {
          return (
            <span
              key={col.key}
              className={`bom-cell is-computed${col.text ? ' is-text' : ''}`}
              role="cell"
              title={col.text ? String(row[col.key] ?? '') : 'Calculated automatically'}
            >
              {row[col.key] == null || row[col.key] === '' ? (
                <span className="bom-auto">{col.text ? '—' : 'Auto'}</span>
              ) : (
                display(row[col.key], !col.text)
              )}
            </span>
          )
        }
        const isSection = col.type === 'section'
        return (
          <span key={col.key} className="bom-cell" role="cell">
            <input
              className={`bom-input${isSection && invalidSection ? ' is-invalid' : ''}`}
              value={row[col.key] ?? ''}
              placeholder={
                isSection
                  ? `Search ${col.label}`
                  : col.placeholder
                    ? `${col.label} (${col.placeholder})`
                    : col.label
              }
              title={col.label}
              inputMode={col.type === 'int' ? 'numeric' : col.type === 'number' ? 'decimal' : undefined}
              autoComplete="off"
              spellCheck={false}
              data-row={vIndex}
              data-col={c}
              aria-label={`${col.label} row ${number}`}
              onChange={(event) => onCell(row.key, col.key, cleanInput(col.type, event.target.value), event.target)}
              onFocus={isSection ? (event) => onSectionFocus(row.key, vIndex, c, event.target) : undefined}
              onBlur={isSection ? () => onSectionBlur(row.key) : undefined}
            />
          </span>
        )
      })}
      <span className="bom-cell bom-actions" role="cell">
        <button
          type="button"
          className="bom-delete"
          title="Delete row"
          aria-label={`Delete row ${number}`}
          tabIndex={-1}
          onClick={() => onDelete(row.key)}
        >
          ×
        </button>
      </span>
    </div>
  )
})

/**
 * Virtualised BOM grid with BITS keyboard flow:
 * Enter / Tab / → go to the next field, then the next row (a new row is added after a filled last row);
 * ↑ ↓ move between rows; the Section Code field opens a searchable list.
 */
export default function BomGrid({
  columns,
  rows,
  sections,
  invalidKeys,
  onCell,
  onSection,
  onDelete,
  onAddRow,
  onLeaveTop,
  isRowEmpty,
  focusRequest,
  maxHeight = 520,
}) {
  const scrollerRef = useRef(null)
  const pending = useRef(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewport, setViewport] = useState(maxHeight)
  const [picker, setPicker] = useState(null)
  const [, setTick] = useState(0)

  const editable = useMemo(
    () => columns.map((col, index) => (col.computed ? -1 : index)).filter((index) => index >= 0),
    [columns],
  )
  const template = useMemo(
    () => `48px ${columns.map((col) => `minmax(${col.width || 110}px, 1fr)`).join(' ')} 44px`,
    [columns],
  )
  const minWidth = useMemo(() => 92 + columns.reduce((sum, col) => sum + (col.width || 110), 0), [columns])

  const focusCell = useCallback((r, c) => {
    const scroller = scrollerRef.current
    if (!scroller) return
    pending.current = { r, c }
    const top = r * ROW_H
    const bottom = top + ROW_H
    const visibleH = scroller.clientHeight - HEAD_H
    if (top < scroller.scrollTop) scroller.scrollTop = top
    else if (bottom > scroller.scrollTop + visibleH) scroller.scrollTop = bottom - visibleH
    setScrollTop(scroller.scrollTop)
    setTick((t) => t + 1)
  }, [])

  // Parent asks for focus (e.g. first BOM cell after the header, or after Add Row).
  const lastRequest = useRef(null)
  if (focusRequest && focusRequest !== lastRequest.current) {
    lastRequest.current = focusRequest
    pending.current = { r: focusRequest.row, c: focusRequest.col ?? editable[0], scroll: true }
  }

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    if (scroller.clientHeight && scroller.clientHeight !== viewport) setViewport(scroller.clientHeight)
    const want = pending.current
    if (!want) return
    if (want.scroll) {
      want.scroll = false
      const top = want.r * ROW_H
      const visibleH = scroller.clientHeight - HEAD_H
      if (top < scroller.scrollTop || top + ROW_H > scroller.scrollTop + visibleH) {
        scroller.scrollTop = Math.max(0, top - visibleH / 2)
        setScrollTop(scroller.scrollTop)
        return
      }
    }
    const el = scroller.querySelector(`[data-row="${want.r}"][data-col="${want.c}"]`)
    if (el) {
      pending.current = null
      el.focus()
      el.select?.()
    }
  })

  const options = useMemo(() => {
    if (!picker) return []
    const query = String(rows.find((row) => row.key === picker.rowKey)?.[columns[picker.c]?.key] ?? '')
      .trim()
      .toUpperCase()
    const list = sections || []
    if (!query) return list.slice(0, 60)
    const starts = []
    const contains = []
    for (const entry of list) {
      const code = entry.code.toUpperCase()
      const name = String(entry.name || '').toUpperCase()
      if (code.startsWith(query)) starts.push(entry)
      else if (code.includes(query) || name.includes(query)) contains.push(entry)
      if (starts.length >= 60) break
    }
    return [...starts, ...contains].slice(0, 60)
  }, [picker, rows, sections, columns])

  function moveNext(r, c) {
    const pos = editable.indexOf(c)
    if (pos >= 0 && pos < editable.length - 1) {
      focusCell(r, editable[pos + 1])
      return
    }
    if (r + 1 < rows.length) {
      focusCell(r + 1, editable[0])
      return
    }
    if (!isRowEmpty(rows[r])) {
      onAddRow()
      pending.current = { r: r + 1, c: editable[0] }
      setTick((t) => t + 1)
    }
  }

  function movePrev(r, c) {
    const pos = editable.indexOf(c)
    if (pos > 0) {
      focusCell(r, editable[pos - 1])
      return
    }
    if (r > 0) focusCell(r - 1, editable[editable.length - 1])
    else onLeaveTop?.()
  }

  function choose(entry) {
    if (!picker || !entry) return
    onSection(picker.rowKey, entry.code)
    setPicker((prev) => (prev ? { ...prev, active: 0, closed: true } : prev))
  }

  function onKeyDown(event) {
    const target = event.target
    if (target?.dataset?.row == null) return
    const r = Number(target.dataset.row)
    const c = Number(target.dataset.col)
    const col = columns[c]
    const pickerOpen = picker && !picker.closed && col?.type === 'section' && picker.rowKey === rows[r]?.key

    if (pickerOpen && options.length) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setPicker({ ...picker, active: Math.min(options.length - 1, picker.active + 1) })
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setPicker({ ...picker, active: Math.max(0, picker.active - 1) })
        return
      }
      if (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey)) {
        event.preventDefault()
        choose(options[picker.active] || options[0])
        moveNext(r, c)
        return
      }
    }
    if (event.key === 'Escape' && pickerOpen) {
      setPicker({ ...picker, closed: true })
      return
    }

    const atEnd = target.selectionStart === target.value.length && target.selectionEnd === target.value.length
    const atStart = target.selectionStart === 0 && target.selectionEnd === 0
    if (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey) || (event.key === 'ArrowRight' && atEnd)) {
      event.preventDefault()
      moveNext(r, c)
    } else if ((event.key === 'Tab' && event.shiftKey) || (event.key === 'ArrowLeft' && atStart)) {
      event.preventDefault()
      movePrev(r, c)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (r + 1 < rows.length) focusCell(r + 1, c)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (r > 0) focusCell(r - 1, c)
    }
  }

  const onSectionFocus = useCallback((rowKey, vIndex, c, el) => {
    const rect = el.getBoundingClientRect()
    setPicker({ rowKey, vIndex, c, active: 0, rect, closed: false })
  }, [])
  const onSectionBlur = useCallback(
    (rowKey) => {
      onSection(rowKey, null)
      setPicker((prev) => (prev && prev.rowKey === rowKey ? null : prev))
    },
    [onSection],
  )
  const handleCell = useCallback(
    (rowKey, key, value, el) => {
      onCell(rowKey, key, value)
      if (el && el.dataset && columns[Number(el.dataset.col)]?.type === 'section') {
        setPicker({
          rowKey,
          vIndex: Number(el.dataset.row),
          c: Number(el.dataset.col),
          rect: el.getBoundingClientRect(),
          active: 0,
          closed: false,
        })
      }
    },
    [onCell, columns],
  )

  const bodyH = rows.length * ROW_H
  const start = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN)
  const end = Math.min(rows.length, Math.ceil((scrollTop + viewport) / ROW_H) + OVERSCAN)
  const slice = rows.slice(start, end)

  return (
    <div className="bom-wrap">
      <div
        ref={scrollerRef}
        className="bom-scroller"
        style={{ maxHeight }}
        role="table"
        aria-rowcount={rows.length}
        onKeyDown={onKeyDown}
        onScroll={(event) => {
          setScrollTop(event.currentTarget.scrollTop)
          if (picker) {
            const active = document.activeElement
            const stillThere =
              active && event.currentTarget.contains(active) && columns[Number(active.dataset?.col)]?.type === 'section'
            setPicker(stillThere ? { ...picker, rect: active.getBoundingClientRect() } : null)
          }
        }}
      >
        <div className="bom-grid" style={{ minWidth }}>
          <div className="bom-head" role="row" style={{ gridTemplateColumns: template }}>
            <span role="columnheader">#</span>
            {columns.map((col) => (
              <span key={col.key} role="columnheader" className={col.computed ? 'is-computed' : ''}>
                {col.label}
              </span>
            ))}
            <span role="columnheader" aria-label="Actions" />
          </div>
          <div className="bom-body" style={{ height: bodyH }}>
            {slice.map((row, i) => {
              const vIndex = start + i
              return (
                <BomRow
                  key={row.key}
                  row={row}
                  number={row.number ?? vIndex + 1}
                  vIndex={vIndex}
                  top={vIndex * ROW_H}
                  columns={columns}
                  template={template}
                  invalidSection={invalidKeys?.has(row.key)}
                  onCell={handleCell}
                  onSectionFocus={onSectionFocus}
                  onSectionBlur={onSectionBlur}
                  onDelete={onDelete}
                />
              )
            })}
          </div>
        </div>
      </div>
      {picker && !picker.closed && options.length ? (
        <ul
          className="bom-picker"
          role="listbox"
          style={{
            left: picker.rect.left,
            top: picker.rect.bottom + 2,
            minWidth: Math.max(picker.rect.width, 260),
          }}
        >
          {options.map((entry, index) => (
            <li
              key={entry.code}
              role="option"
              aria-selected={index === picker.active}
              className={index === picker.active ? 'is-active' : ''}
              onMouseDown={(event) => {
                event.preventDefault()
                choose(entry)
              }}
            >
              <strong>{entry.code}</strong>
              <span>{entry.name}</span>
              <em>{entry.wgt}</em>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
