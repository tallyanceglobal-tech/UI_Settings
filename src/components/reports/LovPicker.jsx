import { useEffect, useRef, useState } from 'react'
import { getJson } from './reportApi.js'
import { pick } from '../../plugins/lov/lovApi.js'

function asList(value) {
  if (Array.isArray(value)) return value.map(String)
  return value == null || String(value).trim() === '' ? [] : [String(value)]
}

export default function LovPicker({
  field,
  params,
  value,
  onChange,
  multiple = false,
  selectAll = false,
  autoSelect = false,
  disabled = false,
  hint = '',
}) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const searchRef = useRef(null)
  const paramKey = JSON.stringify(params || {})
  const picked = asList(value)
  const pickedKey = picked.join('\u0001')

  useEffect(() => {
    let cancelled = false
    if (!field?.lovApi || disabled) {
      setOptions([])
      setLoading(false)
      return undefined
    }
    setLoading(true)
    setError('')
    const path = field.lovApi.replace(/([?&])search=[^&]*/, '$1').replace(/[?&]$/, '')
    getJson(path, { ...(params || {}), size: 1000 })
      .then((body) => {
        if (cancelled) return
        const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : []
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
    if (loading || !options.length) return
    const known = new Set(options.map((opt) => opt.value))
    const kept = picked.filter((item) => known.has(item))
    if (!picked.length) {
      if (multiple && selectAll) {
        onChange(
          options.map((opt) => opt.value),
          options,
        )
        return
      }
      if (autoSelect && options.length === 1) {
        onChange(multiple ? [options[0].value] : options[0].value, [options[0]])
      }
      return
    }
    if (kept.length !== picked.length) {
      const keptOptions = options.filter((opt) => kept.includes(opt.value))
      onChange(multiple ? kept : kept[0] ?? '', keptOptions)
    } else {
      const chosen = options.filter((opt) => kept.includes(opt.value))
      onChange(multiple ? kept : kept[0] ?? '', chosen, true)
    }
  }, [options, loading])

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
    const timer = window.setTimeout(() => searchRef.current?.focus(), 0)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape)
      window.clearTimeout(timer)
    }
  }, [open])

  const selected = new Set(picked)
  const text = query.trim().toLowerCase()
  const visible = text ? options.filter((opt) => opt.label.toLowerCase().includes(text)) : options
  const allPicked = options.length > 0 && options.every((opt) => selected.has(opt.value))

  function toggle(optionValue) {
    if (!multiple) {
      const option = options.find((opt) => opt.value === optionValue)
      onChange(optionValue, option ? [option] : [])
      setOpen(false)
      setQuery('')
      return
    }
    const next = new Set(selected)
    if (next.has(optionValue)) next.delete(optionValue)
    else next.add(optionValue)
    const chosen = options.filter((opt) => next.has(opt.value))
    onChange(
      chosen.map((opt) => opt.value),
      chosen,
    )
  }

  const firstLabel = options.find((opt) => opt.value === picked[0])?.label
  const summary = picked.length
    ? picked.length === 1
      ? firstLabel || (loading ? 'Loading…' : '1 selected')
      : allPicked
        ? `All (${picked.length})`
        : `${picked.length} selected`
    : loading
      ? 'Loading…'
      : hint || `Choose ${String(field.prompt || '').toLowerCase()}`

  return (
    <div className={`field report-multi${disabled ? ' is-disabled' : ''}`} ref={rootRef} data-field={field.javaName}>
      <span className="field-label">
        {field.prompt}
        {field.required === 'Y' ? <em aria-hidden="true">*</em> : null}
      </span>
      <button
        type="button"
        name={field.javaName}
        className="field-control report-multi-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        title={picked.length > 1 ? options.filter((opt) => selected.has(opt.value)).map((opt) => opt.label).join(', ') : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={picked.length ? undefined : 'report-multi-placeholder'}>{summary}</span>
        <span aria-hidden="true" className="report-caret">
          ▾
        </span>
      </button>
      {open ? (
        <div className="report-multi-panel" role="listbox" aria-multiselectable={multiple}>
          {options.length > 6 ? (
            <input
              ref={searchRef}
              className="field-control report-multi-search"
              placeholder="Search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          ) : null}
          {error ? <div className="state error">{error}</div> : null}
          {multiple && options.length > 1 && !text ? (
            <label className="report-multi-option is-all">
              <input
                type="checkbox"
                checked={allPicked}
                onChange={() =>
                  onChange(
                    allPicked ? [] : options.map((opt) => opt.value),
                    allPicked ? [] : options,
                  )
                }
              />
              <span>Select All</span>
            </label>
          ) : null}
          <div className="report-multi-list">
            {visible.map((opt) =>
              multiple ? (
                <label key={opt.value} className="report-multi-option">
                  <input type="checkbox" checked={selected.has(opt.value)} onChange={() => toggle(opt.value)} />
                  <span>{opt.label}</span>
                </label>
              ) : (
                <button
                  type="button"
                  key={opt.value}
                  role="option"
                  aria-selected={selected.has(opt.value)}
                  className={`report-multi-option is-single${selected.has(opt.value) ? ' is-picked' : ''}`}
                  onClick={() => toggle(opt.value)}
                >
                  {opt.label}
                </button>
              ),
            )}
            {loading ? <div className="prod-muted report-multi-empty">Loading…</div> : null}
            {!loading && !visible.length ? <div className="prod-muted report-multi-empty">Nothing to choose.</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
