import { useEffect, useMemo, useState } from 'react'
import DynamicField from './DynamicField.jsx'
import { moduleLabel } from '../utils/moduleLabel.js'

export default function DynamicEntityForm({
  config,
  variant = 'default',
  submitLabel = 'Save',
  showReset = true,
  onSubmit,
}) {
  const tabs = useMemo(
    () => (config?.tabs || []).filter((t) => t.visible !== 'N'),
    [config],
  )

  const [activeTab, setActiveTab] = useState(tabs[0]?.tabName || '')
  const [values, setValues] = useState({})

  useEffect(() => {
    setActiveTab(tabs[0]?.tabName || '')
    setValues({})
  }, [config?.configEntityId, tabs])

  const currentTab = tabs.find((t) => t.tabName === activeTab) || tabs[0]
  const isLogin = variant === 'login'
  const showTabBar = !isLogin && tabs.length > 1

  function handleChange(javaName, next) {
    setValues((prev) => ({ ...prev, [javaName]: next }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (typeof onSubmit === 'function') {
      onSubmit(values)
      return
    }
    console.log('Form values', values)
    alert('Form values logged to console (demo only).')
  }

  if (!config) return null

  return (
    <section className={`entity-panel${isLogin ? ' entity-panel-login' : ''}`}>
      <header className="entity-header">
        <div>
          <h1>{isLogin ? config.prompt || 'Login' : moduleLabel(config)}</h1>
        </div>
      </header>

      {showTabBar ? (
        <div className="tab-bar" role="tablist" aria-label="Entity tabs">
          {tabs.map((tab, index) => {
            const selected = (currentTab?.tabName || '') === tab.tabName
            const tabLabel = tab.prompt || `Section ${index + 1}`
            return (
              <button
                key={tab.tabName || tabLabel}
                type="button"
                role="tab"
                aria-selected={selected}
                className={selected ? 'tab active' : 'tab'}
                onClick={() => setActiveTab(tab.tabName)}
              >
                {tabLabel}
              </button>
            )
          })}
        </div>
      ) : null}

      <form className="entity-form" onSubmit={handleSubmit}>
        <div className="fields-grid">
          {(currentTab?.fields || [])
            .filter((f) => f.visible !== 'N')
            .slice()
            .sort((a, b) => Number(a.fieldSeqNo || 0) - Number(b.fieldSeqNo || 0))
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
            {submitLabel}
          </button>
          {showReset ? (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setValues({})}
            >
              Reset
            </button>
          ) : null}
        </footer>
      </form>
    </section>
  )
}
