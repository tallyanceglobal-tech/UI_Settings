import { useEffect, useMemo, useState } from 'react'
import ConfigReport from '../components/reports/ConfigReport.jsx'
import { getJson } from '../components/reports/reportApi.js'
import { parseAttributeJson } from '../plugins/calc/index.js'
import '../components/production/Production.css'
import '../components/reports/Reports.css'

const ICONS = {
  list: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" />
      <circle cx="4.5" cy="12" r="1" />
      <circle cx="4.5" cy="18" r="1" />
    </>
  ),
  pen: (
    <>
      <path d="m12 19 7-7 3 3-7 7-3-3z" />
      <path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      <path d="m2 2 7.586 7.586" />
      <circle cx="11" cy="11" r="2" />
    </>
  ),
  package: (
    <>
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
    </>
  ),
  trending: (
    <>
      <path d="m22 7-8.5 8.5-5-5L2 17" />
      <path d="M16 7h6v6" />
    </>
  ),
  rupee: (
    <>
      <path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3c6.667 0 6.667-10 0-10" />
    </>
  ),
  document: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h2M8 17h2M14 13h2M14 17h2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
}

const COLORS = new Set(['blue', 'green', 'orange', 'purple', 'red'])

function Icon({ name, size = 18 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[String(name || '').toLowerCase()] || ICONS.chart}
    </svg>
  )
}

function ChevronDown() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

export default function ReportsPage({ config }) {
  const pageAttrs = useMemo(() => parseAttributeJson(config?.attributeJson), [config])
  const tabs = useMemo(() => (config?.tabs || []).filter((tab) => tab.visible !== 'N'), [config])
  const tabsByReport = useMemo(() => {
    const map = new Map()
    tabs.forEach((tab) => {
      const code = String(parseAttributeJson(tab.attributeJson).report || '').toUpperCase()
      if (code && !map.has(code)) map.set(code, tab)
    })
    return map
  }, [tabs])
  const [catalog, setCatalog] = useState(null)
  const [openCode, setOpenCode] = useState(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    let cancelled = false
    getJson(pageAttrs.catalogApi || '/api/external/v1/reports-analytics/catalog')
      .then((rows) => {
        if (!cancelled) setCatalog(Array.isArray(rows) ? rows : [])
      })
      .catch(() => {
        if (!cancelled) setCatalog([])
      })
    return () => {
      cancelled = true
    }
  }, [pageAttrs.catalogApi])

  const cards = useMemo(() => {
    if (catalog && catalog.length) {
      return catalog.map((item, index) => ({
        code: String(item.code || '').toUpperCase(),
        title: item.title || item.code,
        description: item.description,
        icon: item.icon,
        color: COLORS.has(String(item.color || '').toLowerCase()) ? String(item.color).toLowerCase() : 'blue',
        index,
      }))
    }
    if (!catalog) return []
    return tabs.map((tab, index) => {
      const attrs = parseAttributeJson(tab.attributeJson)
      return {
        code: String(attrs.report || '').toUpperCase(),
        title: tab.prompt || tab.tabName,
        description: attrs.description,
        icon: attrs.icon,
        color: COLORS.has(String(attrs.color || '').toLowerCase()) ? String(attrs.color).toLowerCase() : 'blue',
        index,
      }
    })
  }, [catalog, tabs])

  const current = openCode ? tabsByReport.get(openCode) : null
  if (current) {
    return (
      <section className="prod reports">
        <ConfigReport key={openCode} tab={current} onBack={() => setOpenCode(null)} />
      </section>
    )
  }

  const text = query.trim().toLowerCase()
  const visible = text
    ? cards.filter((card) => `${card.title} ${card.description || ''}`.toLowerCase().includes(text))
    : cards

  return (
    <section className="prod reports">
      <div className="rpt-home">
        <h1 className="rpt-home-title">{pageAttrs.title || 'Reports'}</h1>
        <div className="rpt-search">
          <div className="rpt-search-box">
            <span className="rpt-search-icon">
              <SearchIcon />
            </span>
            <input
              type="search"
              className="rpt-search-input"
              placeholder={pageAttrs.searchPlaceholder || 'Search reports...'}
              value={query}
              aria-label={pageAttrs.searchPlaceholder || 'Search reports'}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <button type="button" className="rpt-search-clear" onClick={() => setQuery('')}>
            {pageAttrs.clearLabel || 'Clear'}
          </button>
        </div>
        {pageAttrs.description ? <p className="rpt-home-text">{pageAttrs.description}</p> : null}
        {!catalog ? (
          <div className="rpt-grid" aria-busy="true">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="rpt-card is-skeleton">
                <span className="rpt-card-icon skel-block" />
                <span className="rpt-card-title skel-block" />
              </div>
            ))}
          </div>
        ) : visible.length ? (
          <div className="rpt-grid">
            {visible.map((card) => {
              const ready = tabsByReport.has(card.code)
              return (
                <button
                  type="button"
                  key={`${card.code}-${card.index}`}
                  className={`rpt-card is-${card.color}`}
                  disabled={!ready}
                  title={ready ? card.description || card.title : `${card.title} · ${pageAttrs.comingSoon || 'Coming soon'}`}
                  onClick={() => setOpenCode(card.code)}
                >
                  <span className={`rpt-card-icon is-${card.color}`}>
                    <Icon name={card.icon} />
                  </span>
                  <span className="rpt-card-title">{card.title}</span>
                  <span className="rpt-card-chevron">
                    <ChevronDown />
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="state">{text ? pageAttrs.noMatch || 'No reports match your search.' : 'No reports are set up yet.'}</div>
        )}
      </div>
    </section>
  )
}
