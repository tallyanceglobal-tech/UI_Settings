import { useEffect, useMemo, useState } from 'react'
import { entityApiKey, fetchEntityRecord, fetchEntityRecords } from '../api.js'
import ActionMenu from '../components/ActionMenu.jsx'
import DynamicEntityForm from '../components/DynamicEntityForm.jsx'
import EntityRecordsGrid from '../components/EntityRecordsGrid.jsx'
import RecordModal from '../components/RecordModal.jsx'
import { menuRecordPath, navigateHash } from '../hooks/useHashRoute.js'
import {
  childEntities,
  identityBits,
  lineLabel,
  lineScopeEntity,
  linkFieldName,
  recordKey,
  relatedLineEntities,
  sectionLabel,
} from '../utils/entityRelations.js'
import { friendlyFormError } from '../utils/friendlyError.js'
import { moduleLabel } from '../utils/moduleLabel.js'
import './WorkspacePage.css'

function findChild(children, sectionId) {
  if (!sectionId || sectionId === 'main') return null
  return children.find((child) => String(child.configEntityId) === String(sectionId)) || null
}

export default function WorkspacePage({
  menuId,
  config,
  catalog,
  recordId,
  sectionId = null,
  lineId = null,
  childRecordId = null,
  childIsNew = false,
}) {
  const children = useMemo(() => childEntities(catalog, config), [catalog, config])
  const activeChild = findChild(children, sectionId)
  const scopeEntity = activeChild ? lineScopeEntity(activeChild, children) : null
  const parentKey = entityApiKey(config)

  const [record, setRecord] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rows, setRows] = useState([])
  const [rowsLoading, setRowsLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [scopeRows, setScopeRows] = useState([])
  const [checkedId, setCheckedId] = useState('')
  const [popup, setPopup] = useState(null)
  const [popupRows, setPopupRows] = useState([])
  const [popupSearch, setPopupSearch] = useState('')
  const [popupFormId, setPopupFormId] = useState(null)
  const [popupFormNew, setPopupFormNew] = useState(false)

  const listPath = `/menu/${menuId}`
  const headerPath = menuRecordPath(menuId, recordId)
  const sectionPath = (nextSection, nextLine, nextChild) =>
    menuRecordPath(menuId, recordId, nextSection, nextLine, nextChild)

  useEffect(() => {
    let cancelled = false
    async function loadRecord() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchEntityRecord(parentKey, recordId, { force: true })
        if (!cancelled) setRecord(data)
      } catch (err) {
        if (!cancelled) {
          setRecord(null)
          setError(friendlyFormError(err, config, 'Unable to load this record. Please try again.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadRecord()
    return () => {
      cancelled = true
    }
  }, [parentKey, recordId, config])

  useEffect(() => {
    setSearch('')
    setCheckedId('')
  }, [sectionId, lineId])

  useEffect(() => {
    if (!scopeEntity || !recordId) {
      setScopeRows([])
      return undefined
    }
    let cancelled = false
    async function loadScope() {
      try {
        const data = await fetchEntityRecords(entityApiKey(scopeEntity), {
          force: true,
          filterField: linkFieldName(scopeEntity, config),
          filterValue: recordId,
        })
        if (!cancelled) setScopeRows(Array.isArray(data) ? data : [])
      } catch (err) {
        if (!cancelled) {
          setScopeRows([])
          setError(friendlyFormError(err, scopeEntity, 'Unable to load related records. Please try again.'))
        }
      }
    }
    loadScope()
    return () => {
      cancelled = true
    }
  }, [scopeEntity, recordId, config])

  useEffect(() => {
    if (!activeChild || !recordId) {
      setRows([])
      return undefined
    }
    const showingGrid = scopeEntity ? Boolean(lineId) && !childIsNew && !childRecordId : !lineId
    if (!showingGrid) {
      setRows([])
      return undefined
    }
    let cancelled = false
    async function loadRows() {
      setRowsLoading(true)
      try {
        const filterField = scopeEntity
          ? linkFieldName(activeChild, scopeEntity)
          : linkFieldName(activeChild, config)
        const filterValue = scopeEntity ? lineId : recordId
        const data = await fetchEntityRecords(entityApiKey(activeChild), {
          force: true,
          filterField,
          filterValue,
        })
        if (!cancelled) setRows(Array.isArray(data) ? data : [])
      } catch (err) {
        if (!cancelled) {
          setRows([])
          setError(friendlyFormError(err, activeChild, 'Unable to load records. Please try again.'))
        }
      } finally {
        if (!cancelled) setRowsLoading(false)
      }
    }
    loadRows()
    return () => {
      cancelled = true
    }
  }, [activeChild, scopeEntity, recordId, lineId, childIsNew, childRecordId, config])

  useEffect(() => {
    if (!popup?.entity || !popup.lineId) {
      setPopupRows([])
      return undefined
    }
    let cancelled = false
    async function loadPopupRows() {
      try {
        const data = await fetchEntityRecords(entityApiKey(popup.entity), {
          force: true,
          filterField: linkFieldName(popup.entity, popup.lineConfig),
          filterValue: popup.lineId,
        })
        if (!cancelled) setPopupRows(Array.isArray(data) ? data : [])
      } catch (err) {
        if (!cancelled) {
          setPopupRows([])
          setError(friendlyFormError(err, popup.entity, 'Unable to load records. Please try again.'))
        }
      }
    }
    loadPopupRows()
    return () => {
      cancelled = true
    }
  }, [popup])

  const relatedForLines = activeChild && !scopeEntity ? relatedLineEntities(activeChild, children) : []

  function lineActions(lineConfig, targetLineId) {
    return relatedLineEntities(lineConfig, children).map((entity) => ({
      id: String(entity.configEntityId),
      label: sectionLabel(entity),
      onSelect: () =>
        setPopup({
          entity,
          lineConfig,
          lineId: targetLineId,
        }),
    }))
  }

  function openSection(nextSection) {
    navigateHash(nextSection === 'main' ? headerPath : sectionPath(nextSection))
  }

  function goBack() {
    if (popup) {
      setPopup(null)
      setPopupFormId(null)
      setPopupFormNew(false)
      return
    }
    if (activeChild && scopeEntity && (childIsNew || childRecordId)) {
      navigateHash(sectionPath(String(activeChild.configEntityId), lineId))
      return
    }
    if (activeChild && scopeEntity && lineId) {
      navigateHash(sectionPath(String(activeChild.configEntityId)))
      return
    }
    if (activeChild && lineId) {
      navigateHash(sectionPath(String(activeChild.configEntityId)))
      return
    }
    if (activeChild) {
      navigateHash(headerPath)
      return
    }
    navigateHash(listPath)
  }

  const titleBits = identityBits(record, config)
  const heading = titleBits.length ? titleBits.join(', ') : moduleLabel(config)

  const linePreset = useMemo(() => {
    if (!activeChild || scopeEntity) return null
    return { [linkFieldName(activeChild, config)]: recordId }
  }, [activeChild, scopeEntity, config, recordId])

  const popupPreset = useMemo(() => {
    if (!popup?.entity || !popup.lineConfig) return null
    return {
      [linkFieldName(popup.entity, popup.lineConfig)]: popup.lineId,
      [linkFieldName(popup.entity, config)]: recordId,
    }
  }, [popup, config, recordId])

  const drawingPreset = useMemo(() => {
    if (!activeChild || !scopeEntity || !lineId) return null
    return {
      [linkFieldName(activeChild, scopeEntity)]: lineId,
      [linkFieldName(activeChild, config)]: recordId,
    }
  }, [activeChild, scopeEntity, lineId, config, recordId])

  if (loading) return <div className="state">Loading {moduleLabel(config)}…</div>
  if (error && !record) return <div className="state error">{error}</div>

  const selectedLine = scopeRows.find((row) => recordKey(row, scopeEntity) === String(lineId || ''))

  return (
    <section className="workspace">
      <aside className="workspace-nav" aria-label={`${moduleLabel(config)} sections`}>
        <button
          type="button"
          className={`workspace-nav-item${!activeChild ? ' is-active' : ''}`}
          onClick={() => openSection('main')}
        >
          {moduleLabel(config)}
        </button>
        {children.map((child) => (
          <button
            key={child.configEntityId}
            type="button"
            className={`workspace-nav-item${String(activeChild?.configEntityId) === String(child.configEntityId) ? ' is-active' : ''}`}
            onClick={() => openSection(String(child.configEntityId))}
          >
            {sectionLabel(child)}
          </button>
        ))}
      </aside>

      <div className="workspace-main">
        <header className="workspace-header">
          <div>
            <p className="workspace-kicker">{moduleLabel(config)}</p>
            <h1>{heading}</h1>
          </div>
          <div className="workspace-header-actions">
            {activeChild && !scopeEntity && relatedForLines.length > 0 && lineId && lineId !== 'new' ? (
              <ActionMenu label="Actions" items={lineActions(activeChild, lineId)} align="right" />
            ) : null}
            {activeChild && !scopeEntity && relatedForLines.length > 0 && !lineId ? (
              <ActionMenu
                label="Actions"
                disabled={!checkedId}
                items={lineActions(activeChild, checkedId)}
                align="right"
              />
            ) : null}
            <button type="button" className="btn ghost" onClick={goBack}>
              Back
            </button>
          </div>
        </header>

        {error ? <div className="state error workspace-status">{error}</div> : null}

        {!activeChild ? (
          <DynamicEntityForm
            key={`${parentKey}-${recordId}`}
            config={config}
            recordId={recordId}
            embedded
            onSaved={async () => {
              const data = await fetchEntityRecord(parentKey, recordId, { force: true })
              setRecord(data)
            }}
          />
        ) : null}

        {activeChild && !scopeEntity && !lineId ? (
          <div className="workspace-panel">
            <div className="workspace-panel-bar">
              <h2>{sectionLabel(activeChild)}</h2>
            </div>
            {rowsLoading ? <div className="state">Loading records…</div> : null}
            {!rowsLoading ? (
              <EntityRecordsGrid
                config={activeChild}
                records={rows}
                selectedId=""
                search={search}
                onSearchChange={setSearch}
                addLabel={`Add ${sectionLabel(activeChild)}`}
                firstTabOnly
                selectable={relatedForLines.length > 0}
                checkedId={checkedId}
                onCheck={setCheckedId}
                onAdd={() => navigateHash(sectionPath(String(activeChild.configEntityId), 'new'))}
                onOpen={(id) => navigateHash(sectionPath(String(activeChild.configEntityId), id))}
                renderActions={
                  relatedForLines.length
                    ? (row, id) => <ActionMenu label="Actions" items={lineActions(activeChild, id)} />
                    : null
                }
              />
            ) : null}
          </div>
        ) : null}

        {activeChild && !scopeEntity && lineId ? (
          <div className="workspace-panel">
            <div className="workspace-panel-bar">
              <h2>{lineId === 'new' ? `Add ${sectionLabel(activeChild)}` : sectionLabel(activeChild)}</h2>
              <button
                type="button"
                className="btn ghost"
                onClick={() => navigateHash(sectionPath(String(activeChild.configEntityId)))}
              >
                Back to list
              </button>
            </div>
            <DynamicEntityForm
              key={`${activeChild.configEntityId}-${lineId}`}
              config={activeChild}
              recordId={lineId === 'new' ? '' : lineId}
              presetValues={linePreset}
              embedded
              onBack={() => navigateHash(sectionPath(String(activeChild.configEntityId)))}
              onSaved={() => navigateHash(sectionPath(String(activeChild.configEntityId)))}
            />
          </div>
        ) : null}

        {activeChild && scopeEntity ? (
          <div className="workspace-panel">
            <div className="workspace-panel-bar">
              <h2>{sectionLabel(activeChild)}</h2>
              {lineId && !childIsNew && !childRecordId ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => navigateHash(sectionPath(String(activeChild.configEntityId), lineId, 'new'))}
                >
                  Add {sectionLabel(activeChild)}
                </button>
              ) : null}
            </div>

            {!childIsNew && !childRecordId ? (
              <label className="workspace-line-picker">
                <span>{sectionLabel(scopeEntity)}</span>
                <select
                  value={lineId || ''}
                  onChange={(event) => {
                    const next = event.target.value
                    navigateHash(
                      next
                        ? sectionPath(String(activeChild.configEntityId), next)
                        : sectionPath(String(activeChild.configEntityId)),
                    )
                  }}
                >
                  <option value="">Select {sectionLabel(scopeEntity)}</option>
                  {scopeRows.map((row) => {
                    const id = recordKey(row, scopeEntity)
                    return (
                      <option key={id} value={id}>
                        {lineLabel(row, scopeEntity)}
                      </option>
                    )
                  })}
                </select>
              </label>
            ) : null}

            {lineId && !childIsNew && !childRecordId ? (
              rowsLoading ? (
                <div className="state">Loading records…</div>
              ) : (
                <EntityRecordsGrid
                  config={activeChild}
                  records={rows}
                  selectedId=""
                  search={search}
                  onSearchChange={setSearch}
                  hideAdd
                  firstTabOnly
                  onAdd={() => navigateHash(sectionPath(String(activeChild.configEntityId), lineId, 'new'))}
                  onOpen={(id) => navigateHash(sectionPath(String(activeChild.configEntityId), lineId, id))}
                />
              )
            ) : null}

            {!lineId && !childIsNew && !childRecordId ? (
              <p className="workspace-empty">Select {sectionLabel(scopeEntity)} to view records.</p>
            ) : null}

            {lineId && (childIsNew || childRecordId) ? (
              <div>
                <div className="workspace-panel-bar">
                  <p className="workspace-line-caption">
                    {selectedLine ? lineLabel(selectedLine, scopeEntity) : lineId}
                  </p>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => navigateHash(sectionPath(String(activeChild.configEntityId), lineId))}
                  >
                    Back to list
                  </button>
                </div>
                <DynamicEntityForm
                  key={`${activeChild.configEntityId}-${lineId}-${childIsNew ? 'new' : childRecordId}`}
                  config={activeChild}
                  recordId={childIsNew ? '' : childRecordId}
                  presetValues={drawingPreset}
                  embedded
                  onSaved={() => navigateHash(sectionPath(String(activeChild.configEntityId), lineId))}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {popup ? (
        <RecordModal
          wide
          title={sectionLabel(popup.entity)}
          onClose={() => {
            setPopup(null)
            setPopupFormId(null)
            setPopupFormNew(false)
          }}
        >
          {popupFormNew || popupFormId ? (
            <DynamicEntityForm
              key={`${popup.entity.configEntityId}-${popupFormNew ? 'new' : popupFormId}`}
              config={popup.entity}
              recordId={popupFormNew ? '' : popupFormId}
              presetValues={popupPreset}
              embedded
              onSaved={() => {
                setPopupFormId(null)
                setPopupFormNew(false)
                setPopup({ ...popup })
              }}
            />
          ) : (
            <EntityRecordsGrid
              config={popup.entity}
              records={popupRows}
              selectedId=""
              search={popupSearch}
              onSearchChange={setPopupSearch}
              addLabel={`Add ${sectionLabel(popup.entity)}`}
              firstTabOnly
              onAdd={() => {
                setPopupFormNew(true)
                setPopupFormId(null)
              }}
              onOpen={(id) => {
                setPopupFormNew(false)
                setPopupFormId(id)
              }}
            />
          )}
        </RecordModal>
      ) : null}
    </section>
  )
}
