import { useState } from 'react'
import { SkeletonTable } from '../components/Skeleton.jsx'
import FabricationProduction from '../components/production/FabricationProduction.jsx'
import FilterBar from '../components/production/FilterBar.jsx'
import ProductionList from '../components/production/ProductionList.jsx'
import StageProduction from '../components/production/StageProduction.jsx'
import { parseAttributeJson } from '../plugins/calc/index.js'
import { productionApi } from '../plugins/production/productionApi.js'
import { clearDependentValues } from '../utils/fieldDependency.js'
import '../components/production/Production.css'

function findTab(config, name) {
  const tabs = (config?.tabs || []).filter((tab) => tab.visible !== 'N')
  return tabs.find((tab) => tab.tabName === name) || null
}

function tabFields(tab) {
  return (tab?.fields || [])
    .filter((field) => field?.javaName && field.visible !== 'N')
    .slice()
    .sort((a, b) => Number(a.fieldSeqNo || 0) - Number(b.fieldSeqNo || 0))
}

function useFilterValues(fields) {
  const [values, setValues] = useState({})
  const change = (name, next) => setValues((current) => clearDependentValues({ ...current, [name]: next }, fields, name))
  return [values, change]
}

export default function ProductionPage({ config }) {
  const attrs = parseAttributeJson(config?.attributeJson)
  const tabs = (config?.tabs || []).filter((tab) => tab.visible !== 'N')
  const listTab = findTab(config, attrs.listTab) || tabs[0] || null
  const entryTab = findTab(config, attrs.entryTab) || tabs[1] || null
  const listFields = tabFields(listTab)
  const entryFields = tabFields(entryTab)
  const raLabel = listFields.find((field) => field.javaName === 'raNo')?.prompt || 'RA No'

  const [mode, setMode] = useState('list')
  const [listValues, changeList] = useFilterValues(listFields)
  const [entryValues, changeEntry] = useFilterValues(entryFields)
  const [line, setLine] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [searchVersion, setSearchVersion] = useState(0)

  async function searchEntry() {
    setBusy(true)
    setError('')
    try {
      setLine(await productionApi.line(entryValues.lineId))
      setSearchVersion((v) => v + 1)
    } catch (err) {
      setLine(null)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="prod">
      <header className="workspace-header prod-header">
        <div>
          <p className="workspace-kicker">{config?.name}</p>
          <h1>{mode === 'list' ? listTab?.prompt || listTab?.tabName : entryTab?.prompt || entryTab?.tabName}</h1>
        </div>
        <div className="workspace-header-actions">
          {mode === 'list' && entryTab ? (
            <button type="button" className="btn primary" onClick={() => setMode('entry')}>
              {entryTab.prompt || entryTab.tabName}
            </button>
          ) : null}
          {mode === 'entry' ? (
            <button type="button" className="btn ghost" onClick={() => setMode('list')}>
              Back
            </button>
          ) : null}
        </div>
      </header>

      {mode === 'list' ? (
        <ProductionList fields={listFields} values={listValues} onChange={changeList} />
      ) : (
        <div className="prod-body">
          <FilterBar
            fields={entryFields}
            values={entryValues}
            onChange={(name, next) => {
              changeEntry(name, next)
              setLine(null)
            }}
            onSearch={searchEntry}
            busy={busy}
          />
          {error ? <div className="state error">{error}</div> : null}
          {busy ? <SkeletonTable cols={8} label="Loading service" /> : null}
          {line && line.productionType === 'FABRICATION' ? (
            <FabricationProduction key={`${line.lineId}-${searchVersion}`} line={line} raLabel={raLabel} />
          ) : null}
          {line && line.productionType === 'STAGE' ? (
            <StageProduction key={`${line.lineId}-${searchVersion}`} line={line} raLabel={raLabel} />
          ) : null}
        </div>
      )}
    </section>
  )
}
