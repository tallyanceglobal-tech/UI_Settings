import { useMemo, useState } from 'react'
import DynamicField from './DynamicField.jsx'

export default function DynamicEntityForm({ config }) {
  const tabs = useMemo(
    () => (config?.tabs || []).filter((t) => t.visible !== 'N'),
    [config],
  )

  const [activeTab, setActiveTab] = useState(tabs[0]?.tabName || '')
  const [values, setValues] = useState({})

  const currentTab = tabs.find((t) => t.tabName === activeTab) || tabs[0]

  function handleChange(javaName, next) {
    setValues((prev) => ({ ...prev, [javaName]: next }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    console.log('Form values', values)
    alert('Form values logged to console (demo only).')
  }

  if (!config) return null

  return (
    <section className="entity-panel">
      <header className="entity-header">
        <div>
          <p className="eyebrow">Dynamic UI from Redis</p>
          <h1>{config.prompt || config.name || config.entityName}</h1>
          <p className="meta">
            <span>{config.entityName}</span>
            <span>ID {config.configEntityId}</span>
            <span>{config.configType}</span>
          </p>
        </div>
      </header>

      <div className="tab-bar" role="tablist" aria-label="Entity tabs">
        {tabs.map((tab) => {
          const selected = (currentTab?.tabName || '') === tab.tabName
          return (
            <button
              key={tab.tabName || tab.prompt}
              type="button"
              role="tab"
              aria-selected={selected}
              className={selected ? 'tab active' : 'tab'}
              onClick={() => setActiveTab(tab.tabName)}
            >
              {tab.prompt || tab.tabName}
            </button>
          )
        })}
      </div>

      <form className="entity-form" onSubmit={handleSubmit}>
        <div className="fields-grid">
          {(currentTab?.fields || [])
            .filter((f) => f.visible !== 'N')
            .map((field) => (
              <DynamicField
                key={field.configDetailsId || field.javaName}
                field={field}
                value={values[field.javaName]}
                onChange={handleChange}
              />
            ))}
        </div>

        <footer className="form-actions">
          <button type="submit" className="btn primary">
            Save
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => setValues({})}
          >
            Reset
          </button>
        </footer>
      </form>
    </section>
  )
}
