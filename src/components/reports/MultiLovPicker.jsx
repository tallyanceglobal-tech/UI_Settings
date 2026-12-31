import { useEffect, useRef, useState } from 'react'
import { getJson } from './reportApi.js'
import { pick } from '../../plugins/lov/lovApi.js'

export default function MultiLovPicker({ field, params, value = [], onChange, disabled = false }) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const paramKey = JSON.stringify(params || {})

  useEffect(() => {
    let cancelled = false
    if (!field?.lovApi || disabled) {
      setOptions([])
      return undefined
    }
    setLoading(true)
    setError('')
    getJson(field.lovApi.replace(/([?&])search=[^&]*/, '$1').replace(/[?&]$/, ''), { ...(params || {}), size: 1000 })
      .then((body) => {
        if (cancelled) return
        const rows = Array.isArray(body?.data) ? body.data : []
        setOptions(
          rows.map((row) => ({
            value: String(pick(row, field.lovKey || 'value') ?? ''),
            label: String(pick(row, field.lovValue || 'label') ?? pick(row, field.lovKey) ?? ''),
          })),
        )
      })
      .catch((err) => {
        if (!cancelled) {
          setOptions([])
          setError(err.message)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [field?.lovApi, field?.lovKey, field?.lovValue, paramKey, disabled])

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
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

  const selected = new Set(value.map(String))
  const text = query.trim().toLowerCase()
  const visible = text ? options.filter((opt) => opt.label.toLowerCase().includes(text)) : options
  const allPicked = options.length > 0 && options.every((opt) => selected.has(opt.value))

  function toggle(optionValue) {
    const next = new Set(selected)
    if (next.has(optionValue)) next.delete(optionValue)
    else next.add(optionValue)
    onChange(options.filter((opt) => next.has(opt.value)).map((opt) => opt.value))
  }

  const summary = value.length
    ? value.length === 1
      ? options.find((opt) => opt.value === String(value[0]))?.label || '1 selected'
      : `${value.length} selected`
    : loading
      ? 'Loading…'
      : `Choose ${String(field.prompt || '').toLowerCase()}…`

  return (
    <div className="field report-multi" ref={rootRef}>
      <span className="field-label">
        {field.prompt}
        {field.required === 'Y' ? <em aria-hidden="true">*</em> : null}
      </span>
      <button
        type="button"
        name={field.javaName}
        className="field-control report-multi-trigger"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{summary}</span>
        <span aria-hidden="true" className="report-caret">▾</span>
      </button>
      {open ? (
        <div className="report-multi-panel" role="listbox" aria-multiselectable="true">
          {options.length > 8 ? (
            <input
              className="field-control"
              placeholder="Search"
              value={query}
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
            />
          ) : null}
          {error ? <div className="state error">{error}</div> : null}
          {options.length ? (
            <label className="report-multi-option is-all">
              <input
                type="checkbox"
                checked={allPicked}
                onChange={() => onChange(allPicked ? [] : options.map((opt) => opt.value))}
              />
              <span>Select All</span>
            </label>
          ) : null}
          <div className="report-multi-list">
            {visible.map((opt) => (
              <label key={opt.value} className="report-multi-option">
                <input type="checkbox" checked={selected.has(opt.value)} onChange={() => toggle(opt.value)} />
                <span>{opt.label}</span>
              </label>
            ))}
            {!loading && !visible.length ? <div className="prod-muted report-multi-empty">Nothing to choose.</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
