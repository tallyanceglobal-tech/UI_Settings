import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  DEFAULT_PAGE_SIZE,
  fetchLovPage,
  resolveInitialPage,
  resolvePageSize,
} from './lovApi.js'
import './LovSelect.css'

/**
 * Reusable LOV plugin
 * - dropdown: click opens paginated list (page/size from lov_api)
 * - search: lov_api must include search=; UI overwrites it like page/size
 *   focus → search= (empty, first page); Enter / icon → search=<text>
 */
export default function LovSelect({
  id,
  name,
  value = '',
  onChange,
  lovApi,
  lovKey = 'lookupCode',
  lovValue = 'meaning',
  mode = 'dropdown',
  placeholder = 'Select…',
  required = false,
  disabled = false,
  className = '',
  autoSelectSingle = false,
}) {
  const pageSize = useMemo(() => resolvePageSize(lovApi, DEFAULT_PAGE_SIZE), [lovApi])
  const initialPage = useMemo(() => resolveInitialPage(lovApi, 1), [lovApi])
  const isSearch = String(mode).toLowerCase() === 'search'

  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [options, setOptions] = useState([])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedLabel, setSelectedLabel] = useState('')
  const rootRef = useRef(null)
  const panelRef = useRef(null)
  const [panelPos, setPanelPos] = useState(null)
  const loadingRef = useRef(false)
  const bootstrappedRef = useRef(false)
  const defaultLoadedRef = useRef(false)

  const selected = options.find((o) => o.value === String(value)) || null
  const displayLabel = selected?.label || selectedLabel || ''

  useEffect(() => {
    function onDocClick(e) {
      if (!rootRef.current?.contains(e.target) && !panelRef.current?.contains(e.target)) {
        setOpen(false)
        if (isSearch && !value) setSearch('')
        if (isSearch && value && displayLabel) setSearch(displayLabel)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [isSearch, value, displayLabel])

  // The list floats above the page (portal + fixed position) so cards and scroll areas never cut it off.
  useLayoutEffect(() => {
    if (!open) {
      setPanelPos(null)
      return undefined
    }
    function place() {
      const root = rootRef.current
      if (!root) return
      const rect = root.getBoundingClientRect()
      const gap = 4
      const margin = 8
      const wanted = 300
      const below = window.innerHeight - rect.bottom - gap - margin
      const above = rect.top - gap - margin
      const up = below < Math.min(wanted, 200) && above > below
      const room = Math.max(120, up ? above : below)
      setPanelPos({
        left: rect.left,
        width: rect.width,
        top: up ? 'auto' : rect.bottom + gap,
        bottom: up ? window.innerHeight - rect.top + gap : 'auto',
        listMax: Math.min(240, room - 40),
        up,
      })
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
    bootstrappedRef.current = false
    defaultLoadedRef.current = false
    setOptions([])
    setPage(0)
    setTotalPages(1)
    setSelectedLabel('')
    setError('')
    if (!lovApi || disabled) return undefined
    if (!autoSelectSingle || value) return undefined
    let cancelled = false
    ;(async () => {
      try {
        const result = await fetchLovPage(lovApi, {
          page: initialPage,
          size: pageSize,
          lovKey,
          lovValue,
        })
        if (cancelled) return
        defaultLoadedRef.current = true
        setOptions(result.options)
        setPage(result.page || initialPage)
        setTotalPages(result.totalPages || 1)
        if (result.options.length === 1) {
          const only = result.options[0]
          setSelectedLabel(only.label)
          onChange?.(only.value, only)
        }
      } catch {
        // open/search will retry
      }
    })()
    return () => {
      cancelled = true
    }
  }, [lovApi, disabled, autoSelectSingle])

  useEffect(() => {
    if (!value || !lovApi || bootstrappedRef.current) return
    let cancelled = false
    ;(async () => {
      try {
        const result = await fetchLovPage(lovApi, {
          page: initialPage,
          size: pageSize,
          lovKey,
          lovValue,
        })
        if (cancelled) return
        bootstrappedRef.current = true
        defaultLoadedRef.current = true
        setOptions(result.options)
        setPage(result.page || initialPage)
        setTotalPages(result.totalPages || 1)
        const hit = result.options.find((o) => o.value === String(value))
        if (hit) {
          setSelectedLabel(hit.label)
          if (isSearch) setSearch(hit.label)
        }
      } catch {
        // open/search will retry
      }
    })()
    return () => {
      cancelled = true
    }
  }, [value, lovApi, initialPage, pageSize, lovKey, lovValue, isSearch])

  async function loadPage(nextPage, { reset = false, searchTerm = '' } = {}) {
    if (!lovApi || disabled || loadingRef.current) return
    if (!reset && nextPage > totalPages) return

    loadingRef.current = true
    setLoading(true)
    setError('')
    const applied = isSearch ? String(searchTerm || '').trim() : ''
    try {
      const result = await fetchLovPage(lovApi, {
        page: nextPage,
        size: pageSize,
        search: applied,
        lovKey,
        lovValue,
      })

      setTotalPages(result.totalPages || 1)
      setPage(result.page || nextPage)
      setOptions((prev) => {
        if (reset) return result.options
        const seen = new Set(prev.map((o) => o.value))
        const merged = [...prev]
        for (const opt of result.options) {
          if (!seen.has(opt.value)) merged.push(opt)
        }
        return merged
      })
    } catch (err) {
      setError(err.message || 'Failed to load options')
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  /** Default open: page/size from lov_api (or API defaults), no search filter. */
  async function loadDefaultPage({ force = false } = {}) {
    if (!force && defaultLoadedRef.current && !appliedSearch && options.length > 0) return
    setAppliedSearch('')
    await loadPage(initialPage, { reset: true, searchTerm: '' })
    defaultLoadedRef.current = true
  }

  async function runSearch() {
    if (disabled || !lovApi) return
    const term = search.trim()
    setAppliedSearch(term)
    setOpen(true)
    if (!term) {
      await loadDefaultPage({ force: true })
      return
    }
    await loadPage(initialPage, { reset: true, searchTerm: term })
  }

  async function handleDropdownOpen() {
    if (disabled) return
    setOpen(true)
    await loadDefaultPage()
  }

  async function handleSearchFocus() {
    if (disabled) return
    setOpen(true)
    await loadDefaultPage()
  }

  function handleSearchChange(e) {
    const next = e.target.value
    setSearch(next)
    setOpen(true)
    if (value) {
      setSelectedLabel('')
      onChange?.('', null)
    }
  }

  function handleSearchKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      runSearch()
    }
  }

  function handleScroll(e) {
    const el = e.currentTarget
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 24
    if (!nearBottom || loadingRef.current) return
    if (page >= totalPages) return
    loadPage(page + 1, { searchTerm: isSearch ? appliedSearch : '' })
  }

  function handleSelect(opt) {
    setSelectedLabel(opt.label)
    onChange?.(opt.value, opt)
    setSearch(isSearch ? opt.label : '')
    setOpen(false)
  }

  async function handleClear(e) {
    e.stopPropagation()
    setSelectedLabel('')
    setSearch('')
    setAppliedSearch('')
    setError('')
    onChange?.('', null)
    if (isSearch && open) {
      await loadDefaultPage({ force: true })
    } else {
      setOptions([])
      setPage(0)
      setTotalPages(1)
      defaultLoadedRef.current = false
    }
  }

  return (
    <div
      className={`lov-select ${isSearch ? 'lov-mode-search' : 'lov-mode-dropdown'} ${className}`}
      ref={rootRef}
    >
      {disabled ? (
        <input
          id={id}
          name={name}
          className="field-control is-computed"
          value={displayLabel || value || ''}
          placeholder={placeholder}
          disabled
          readOnly
          tabIndex={-1}
        />
      ) : isSearch ? (
        <div className="lov-search-row">
          <div className="lov-search-trigger field-control">
            <input
              id={id}
              name={name}
              className="lov-search-input"
              value={search}
              placeholder={placeholder || 'Type, then click search or press Enter…'}
              onFocus={handleSearchFocus}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
              autoComplete="off"
            />
            {value || search ? (
              <button type="button" className="lov-clear" onClick={handleClear} title="Clear">
                ×
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className="lov-search-btn"
            onClick={runSearch}
            disabled={loading}
            title="Search"
            aria-label="Search"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="16.5" y1="16.5" x2="21" y2="21" />
            </svg>
          </button>
        </div>
      ) : (
        <button
          type="button"
          id={id}
          name={name}
          className="lov-select-trigger field-control"
          onClick={handleDropdownOpen}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <span className={displayLabel ? 'lov-select-value' : 'lov-select-placeholder'}>
            {displayLabel || placeholder}
          </span>
          <span className="lov-select-actions">
            {value ? (
              <span className="lov-clear" onClick={handleClear} title="Clear">
                ×
              </span>
            ) : (
              <span className="lov-badge">List</span>
            )}
            <span className="lov-caret">▾</span>
          </span>
        </button>
      )}

      {required ? (
        <input tabIndex={-1} className="lov-required-mirror" value={value || ''} required readOnly />
      ) : null}

      {open && panelPos ? createPortal(
        <div
          ref={panelRef}
          className={`lov-panel is-floating${panelPos.up ? ' is-up' : ''}`}
          style={{
            left: panelPos.left,
            width: panelPos.width,
            top: panelPos.top,
            bottom: panelPos.bottom,
          }}
        >
          {!isSearch ? (
            <div className="lov-panel-title">Choose an option</div>
          ) : (
            <div className="lov-panel-title">
              {appliedSearch ? 'Matching results' : 'Options'}
            </div>
          )}
          <div className="lov-list" role="listbox" onScroll={handleScroll} style={{ maxHeight: panelPos.listMax }}>
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="option"
                className={opt.value === String(value) ? 'lov-option active' : 'lov-option'}
                onClick={() => handleSelect(opt)}
                title={opt.label}
              >
                {opt.label}
              </button>
            ))}
            {!loading && options.length === 0 ? (
              <div className="lov-empty">
                {appliedSearch ? 'No matches' : 'No options'}
              </div>
            ) : null}
            {loading ? <div className="lov-empty">Loading…</div> : null}
            {!loading && page < totalPages ? (
              <div className="lov-empty">Scroll for more…</div>
            ) : null}
          </div>
          {error ? <div className="lov-error">{error}</div> : null}
        </div>,
        document.body,
      ) : null}
    </div>
  )
}
