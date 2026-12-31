import { useState } from 'react'
import OrderStatusReport from '../components/reports/OrderStatusReport.jsx'
import { parseAttributeJson } from '../plugins/calc/index.js'
import '../components/production/Production.css'
import '../components/reports/Reports.css'

const REPORTS = {
  ORDER_STATUS: OrderStatusReport,
}

function ReportIcon({ name }) {
  if (name === 'list') {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 6h11M9 12h11M9 18h11" />
        <circle cx="4.5" cy="6" r="1" />
        <circle cx="4.5" cy="12" r="1" />
        <circle cx="4.5" cy="18" r="1" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  )
}

export default function ReportsPage({ config }) {
  const tabs = (config?.tabs || []).filter((tab) => tab.visible !== 'N')
  const [openName, setOpenName] = useState(null)
  const [query, setQuery] = useState('')
  const current = tabs.find((tab) => tab.tabName === openName) || null
  const Report = current ? REPORTS[String(parseAttributeJson(current.attributeJson).report || '').toUpperCase()] : null

  if (current && Report) {
    return (
      <section className="prod reports">
        <Report tab={current} onBack={() => setOpenName(null)} />
      </section>
    )
  }

  const text = query.trim().toLowerCase()
  const cards = text ? tabs.filter((tab) => String(tab.prompt || tab.tabName).toLowerCase().includes(text)) : tabs

  return (
    <section className="prod reports">
      <header className="workspace-header prod-header">
        <div>
          <p className="workspace-kicker">{config?.name}</p>
          <h1>{config?.prompt || config?.name}</h1>
        </div>
        {tabs.length > 6 ? (
          <input
            type="search"
            className="field-control report-find"
            placeholder="Find a report"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        ) : null}
      </header>
      {cards.length ? (
        <div className="report-cards">
          {cards.map((tab) => {
            const attrs = parseAttributeJson(tab.attributeJson)
            const ready = Boolean(REPORTS[String(attrs.report || '').toUpperCase()])
            return (
              <button
                type="button"
                key={tab.tabName}
                className="report-card"
                disabled={!ready}
                onClick={() => setOpenName(tab.tabName)}
              >
                <span className="report-card-icon">
                  <ReportIcon name={attrs.icon} />
                </span>
                <span className="report-card-text">
                  <strong>{tab.prompt || tab.tabName}</strong>
                  {attrs.description ? <small>{attrs.description}</small> : null}
                  {!ready ? <small>Coming soon</small> : null}
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="state">No reports are set up yet.</div>
      )}
    </section>
  )
}
