import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { entityApiKey, fetchEntityRecord, fetchEntityRecords, updateEntityRecord } from '../api.js'
import ActionMenu from '../components/ActionMenu.jsx'
import DynamicEntityForm from '../components/DynamicEntityForm.jsx'
import EntityRecordsGrid from '../components/EntityRecordsGrid.jsx'
import RecordModal from '../components/RecordModal.jsx'
import DrawingMarksList from '../components/drawing/DrawingMarksList.jsx'
import MarkBomEditor from '../components/drawing/MarkBomEditor.jsx'
import ModuleEntryEditor from '../components/drawing/ModuleEntryEditor.jsx'
import ModuleEntryList from '../components/drawing/ModuleEntryList.jsx'
import { lineModule, moduleEntityFor, useDrawingSetup } from '../plugins/drawing/layout.js'
import { useConfirm } from '../components/ConfirmDialog.jsx'
import { moduleIcon } from '../components/NavIcons.jsx'
import { useSubnavSlot } from '../layout/subnavSlot.js'
import { parseAttributeJson } from '../plugins/calc/index.js'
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
  const markBom =
    Boolean(activeChild && scopeEntity) &&
    String(parseAttributeJson(activeChild.attributeJson).layout || '').toUpperCase() === 'MARK_BOM'
  // New drawing entry started before a line was chosen: the line is picked inside the entry header.
  const newWithoutLine = markBom && lineId === 'new'
  const markLineId = newWithoutLine ? '' : lineId
  const markEditorOpen = markBom && (newWithoutLine || Boolean(lineId && (childIsNew || childRecordId)))
  const parentKey = entityApiKey(config)

  const [record, setRecord] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rows, setRows] = useState([])
  const [rowsLoading, setRowsLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [scopeRows, setScopeRows] = useState([])
  const [scopeLoaded, setScopeLoaded] = useState(false)
  const [checkedId, setCheckedId] = useState('')
  const [popup, setPopup] = useState(null)
  const [popupRows, setPopupRows] = useState([])
  const [popupSearch, setPopupSearch] = useState('')
  const [popupFormId, setPopupFormId] = useState(null)
  const [popupFormNew, setPopupFormNew] = useState(false)
  const [rowsVersion, setRowsVersion] = useState(0)
  // Drawing entry opened from a line's Actions popup: null = marks list, 'new' or a row id = the entry editor.
  const [popupMark, setPopupMark] = useState(null)
  const [popupDirty, setPopupDirty] = useState(false)
  const [popupVersion, setPopupVersion] = useState(0)
  const [popupLineRecord, setPopupLineRecord] = useState(null)
  // Where the drawing entry toolbar is docked: the page header (top right) and the popup header.
  const [headerSlot, setHeaderSlot] = useState(null)
  const [popupSlot, setPopupSlot] = useState(null)
  const [formDirty, setFormDirty] = useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const subnavSlot = useSubnavSlot()

  const selectedLine = useMemo(
    () => scopeRows.find((row) => recordKey(row, scopeEntity) === String(lineId || '')) || null,
    [scopeRows, scopeEntity, lineId],
  )
  const popupMarkBom =
    Boolean(popup?.entity) &&
    String(parseAttributeJson(popup.entity.attributeJson).layout || '').toUpperCase() === 'MARK_BOM'
  // UOM and Data Module lookups: a UOM's drawing kind / flag and the module names come from Core Lookup.
  const drawingSetup = useDrawingSetup(markBom || popupMarkBom)

  // The line's Data Module decides the drawing entry, as in BITS: a module with its own entity
  // (attribute_json layout MODULE_ENTRY, e.g. Erection) opens that entry; any other line uses the Mark + BOM entry.
  const lineChosen = markBom && Boolean(lineId) && lineId !== 'new'
  const lineModuleName = lineModule(selectedLine)
  const lineModuleEntity = lineChosen && selectedLine ? moduleEntityFor(catalog, lineModuleName) : null
  const lineReady = (!lineChosen || Boolean(selectedLine) || scopeLoaded) && (!markBom || drawingSetup.ready)
  const popupLine = useMemo(() => {
    if (!popup?.lineConfig) return null
    return (
      rows.find((row) => recordKey(row, popup.lineConfig) === String(popup.lineId)) ||
      (popupLineRecord && recordKey(popupLineRecord, popup.lineConfig) === String(popup.lineId) ? popupLineRecord : null)
    )
  }, [popup, rows, popupLineRecord])
  const popupModuleName = lineModule(popupLine)
  const popupModuleEntity = popupMarkBom && popupLine ? moduleEntityFor(catalog, popupModuleName) : null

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
      setScopeLoaded(true)
      return undefined
    }
    let cancelled = false
    setScopeLoaded(false)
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
      } finally {
        if (!cancelled) setScopeLoaded(true)
      }
    }
    loadScope()
    return () => {
      cancelled = true
    }
  }, [scopeEntity, recordId, config, sectionId])

  useEffect(() => {
    if (!activeChild || !recordId) {
      setRows([])
      return undefined
    }
    const showingGrid = scopeEntity
      ? Boolean(lineId) && lineId !== 'new' && !childIsNew && !childRecordId
      : !lineId
    if (!showingGrid || !lineReady) {
      setRows([])
      return undefined
    }
    const rowsEntity = lineModuleEntity || activeChild
    let cancelled = false
    async function loadRows() {
      setRowsLoading(true)
      try {
        const filterField = scopeEntity
          ? linkFieldName(rowsEntity, scopeEntity)
          : linkFieldName(rowsEntity, config)
        const filterValue = scopeEntity ? lineId : recordId
        const data = await fetchEntityRecords(entityApiKey(rowsEntity), {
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
  }, [activeChild, scopeEntity, recordId, lineId, childIsNew, childRecordId, config, rowsVersion, lineModuleEntity, lineReady])

  useEffect(() => {
    if (!popup?.entity || !popup.lineId) {
      setPopupRows([])
      return undefined
    }
    let cancelled = false
    const popupRowsEntity = popupModuleEntity || popup.entity
    async function loadPopupRows() {
      try {
        const data = await fetchEntityRecords(entityApiKey(popupRowsEntity), {
          force: true,
          filterField: linkFieldName(popupRowsEntity, popup.lineConfig),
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
  }, [popup, popupVersion, popupModuleEntity])

  // The line (with its UOM) for a popup opened from the line's own page, where the line list is not loaded.
  useEffect(() => {
    if (!popup?.lineConfig || !popup.lineId) {
      setPopupLineRecord(null)
      return undefined
    }
    if (rows.some((row) => recordKey(row, popup.lineConfig) === String(popup.lineId))) return undefined
    let cancelled = false
    fetchEntityRecord(entityApiKey(popup.lineConfig), popup.lineId, { force: true })
      .then((data) => {
        if (!cancelled) setPopupLineRecord(data || null)
      })
      .catch(() => {
        if (!cancelled) setPopupLineRecord(null)
      })
    return () => {
      cancelled = true
    }
  }, [popup, rows])

  async function closePopup() {
    if (
      popupMark &&
      popupDirty &&
      !(await confirm({
        title: 'Close without saving?',
        message: 'You have unsaved changes in this entry. They will be lost.',
        confirmLabel: 'Close',
        danger: true,
      }))
    ) {
      return
    }
    setPopup(null)
    setPopupFormId(null)
    setPopupFormNew(false)
    setPopupMark(null)
    setPopupDirty(false)
  }

  const relatedForLines = activeChild && !scopeEntity ? relatedLineEntities(activeChild, children) : []

  function lineActions(lineConfig, targetLineId) {
    return relatedLineEntities(lineConfig, children).map((entity) => ({
      id: String(entity.configEntityId),
      label: sectionLabel(entity),
      onSelect: () => {
        setPopupMark(null)
        setPopupDirty(false)
        setPopupFormId(null)
        setPopupFormNew(false)
        setPopup({
          entity,
          lineConfig,
          lineId: targetLineId,
        })
      },
    }))
  }

  async function confirmLeave() {
    if (!formDirty) return true
    const ok = await confirm({
      title: 'Leave without saving?',
      message: 'You have unsaved changes on this page. They will be lost.',
      confirmLabel: 'Leave',
      danger: true,
    })
    if (ok) setFormDirty(false)
    return ok
  }

  async function openSection(nextSection) {
    if (!(await confirmLeave())) return
    navigateHash(nextSection === 'main' ? headerPath : sectionPath(nextSection))
  }

  async function backToList() {
    if (!(await confirmLeave())) return
    navigateHash(listPath)
  }

  async function goBack() {
    if (popup) {
      closePopup()
      return
    }
    if (
      formDirty &&
      !(await confirm({
        title: 'Leave without saving?',
        message: 'You have unsaved changes on this page. They will be lost.',
        confirmLabel: 'Leave',
        danger: true,
      }))
    ) {
      return
    }
    setFormDirty(false)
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

  const lineContext = useMemo(() => ({ parent: record }), [record])

  async function saveGridCell(row, id, field, value) {
    setError('')
    try {
      await updateEntityRecord(entityApiKey(activeChild), id, { [field.javaName]: value === '' ? null : value })
      setRows((current) =>
        current.map((item) => (String(item.id) === String(id) ? { ...item, [field.javaName]: value } : item)),
      )
    } catch (err) {
      setError(friendlyFormError(err, activeChild, `Unable to save ${field.prompt || 'the value'}. Please try again.`))
    }
  }
  const drawingContext = useMemo(() => ({ parent: record, line: selectedLine }), [record, selectedLine])
  const popupContext = useMemo(() => ({ parent: record, line: popupLine }), [record, popupLine])

  if (loading) return <div className="state">Loading {moduleLabel(config)}…</div>
  if (error && !record) return <div className="state error">{error}</div>

  const MainIcon = moduleIcon(`${config?.entityName || ''} ${moduleLabel(config)}`)
  const subnav = (
    <aside className={`subnav${subnavSlot ? ' is-docked' : ''}`} aria-label={`${moduleLabel(config)} sections`}>
      <div className="subnav-header">
        <button type="button" className="subnav-back" onClick={backToList}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          <span>Back</span>
        </button>
        <h2>{moduleLabel(config)}</h2>
        {titleBits.length ? <p className="subnav-record" title={heading}>{heading}</p> : null}
      </div>
      <nav className="subnav-menu">
        <button
          type="button"
          className={`subnav-link${!activeChild ? ' active' : ''}`}
          onClick={() => openSection('main')}
        >
          <MainIcon />
          <span>{moduleLabel(config)}</span>
        </button>
        {children.map((child) => {
          const Icon = moduleIcon(`${child.entityName || ''} ${sectionLabel(child)}`)
          return (
            <button
              key={child.configEntityId}
              type="button"
              className={`subnav-link${String(activeChild?.configEntityId) === String(child.configEntityId) ? ' active' : ''}`}
              onClick={() => openSection(String(child.configEntityId))}
            >
              <Icon />
              <span>{sectionLabel(child)}</span>
            </button>
          )
        })}
      </nav>
    </aside>
  )

  return (
    <section className={`workspace${subnavSlot ? ' has-subnav' : ''}`}>
      {subnavSlot ? createPortal(subnav, subnavSlot) : subnav}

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
            <div className="workspace-toolbar-slot" ref={setHeaderSlot} />
            {markEditorOpen ? null : (
              <button type="button" className="btn ghost" onClick={goBack}>
                Back
              </button>
            )}
          </div>
        </header>

        {error ? <div className="state error workspace-status">{error}</div> : null}

        {!activeChild ? (
          <DynamicEntityForm
            key={`${parentKey}-${recordId}`}
            config={config}
            recordId={recordId}
            embedded
            dockActions
            actionsTarget={headerSlot}
            onDirtyChange={setFormDirty}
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
                rowValues={linePreset}
                onCellChange={saveGridCell}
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
              context={lineContext}
              embedded
              dockActions
              actionsTarget={headerSlot}
              onDirtyChange={setFormDirty}
              onBack={() => navigateHash(sectionPath(String(activeChild.configEntityId)))}
              onSaved={() => navigateHash(sectionPath(String(activeChild.configEntityId)))}
            />
          </div>
        ) : null}

        {activeChild && scopeEntity ? (
          <div className="workspace-panel">
            {markEditorOpen ? null : (
            <div className="workspace-panel-bar">
              <h2>{sectionLabel(activeChild)}</h2>
              {markBom && !childIsNew && !childRecordId && !newWithoutLine ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() =>
                    navigateHash(
                      lineId
                        ? sectionPath(String(activeChild.configEntityId), lineId, 'new')
                        : sectionPath(String(activeChild.configEntityId), 'new'),
                    )
                  }
                >
                  New {sectionLabel(activeChild)}
                </button>
              ) : null}
              {lineId && !childIsNew && !childRecordId && !markBom ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => navigateHash(sectionPath(String(activeChild.configEntityId), lineId, 'new'))}
                >
                  Add {sectionLabel(activeChild)}
                </button>
              ) : null}
            </div>
            )}

            {!childIsNew && !childRecordId && !newWithoutLine ? (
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

            {markBom && lineId && !newWithoutLine && !childIsNew && !childRecordId && !lineReady ? (
              <div className="state">Loading…</div>
            ) : null}

            {markBom && drawingSetup.error ? <div className="state error workspace-status">{drawingSetup.error}</div> : null}

            {lineModuleEntity && lineReady && !childIsNew && !childRecordId ? (
              <ModuleEntryList
                config={lineModuleEntity}
                dataModule={lineModuleName}
                line={selectedLine}
                rows={rows}
                loading={rowsLoading}
                onOpen={(id) => navigateHash(sectionPath(String(activeChild.configEntityId), lineId, id))}
                entryHref={(id) => `#${sectionPath(String(activeChild.configEntityId), lineId, id)}`}
                onChanged={() => setRowsVersion((v) => v + 1)}
              />
            ) : null}

            {markBom && lineId && lineReady && !lineModuleEntity && !newWithoutLine && !childIsNew && !childRecordId ? (
              <DrawingMarksList
                config={activeChild}
                line={selectedLine}
                rows={rows}
                loading={rowsLoading}
                onOpen={(id) => navigateHash(sectionPath(String(activeChild.configEntityId), lineId, id))}
                markHref={(id) => `#${sectionPath(String(activeChild.configEntityId), lineId, id)}`}
                onChanged={() => setRowsVersion((v) => v + 1)}
              />
            ) : null}

            {markEditorOpen && lineReady && lineModuleEntity ? (
              <ModuleEntryEditor
                key={`module-${lineModuleEntity.configEntityId}-${lineId}-${childIsNew ? 'new' : childRecordId}`}
                config={lineModuleEntity}
                dataModule={lineModuleName}
                order={record}
                orderId={recordId}
                line={selectedLine}
                lineId={lineId}
                lineField={linkFieldName(lineModuleEntity, scopeEntity)}
                orderField={linkFieldName(lineModuleEntity, config)}
                entryId={childIsNew ? '' : childRecordId}
                dockToolbar
                toolbarTarget={headerSlot}
                backLabel="Back"
                onDirtyChange={setFormDirty}
                onBack={() => navigateHash(sectionPath(String(activeChild.configEntityId), lineId))}
                onSaved={() => setRowsVersion((v) => v + 1)}
              />
            ) : null}

            {markEditorOpen && !lineReady ? <div className="state">Loading…</div> : null}

            {markEditorOpen && lineReady && !lineModuleEntity ? (
              <MarkBomEditor
                key={`${activeChild.configEntityId}-${lineId}-${childIsNew ? 'new' : childRecordId}`}
                config={activeChild}
                orderId={recordId}
                lineId={markLineId}
                line={selectedLine}
                lines={scopeRows}
                lineConfig={scopeEntity}
                lineField={linkFieldName(activeChild, scopeEntity)}
                orderField={linkFieldName(activeChild, config)}
                markRowId={childIsNew ? '' : childRecordId}
                dockToolbar
                toolbarTarget={headerSlot}
                backLabel="Back"
                onDirtyChange={setFormDirty}
                onModuleLine={(nextLineId, module) => {
                  if (moduleEntityFor(catalog, module)) {
                    navigateHash(sectionPath(String(activeChild.configEntityId), nextLineId, 'new'))
                  }
                }}
                onBack={() =>
                  navigateHash(
                    newWithoutLine
                      ? sectionPath(String(activeChild.configEntityId))
                      : sectionPath(String(activeChild.configEntityId), lineId),
                  )
                }
                onSaved={() => setRowsVersion((v) => v + 1)}
              />
            ) : null}

            {!markBom && lineId && !childIsNew && !childRecordId ? (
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
              <p className="workspace-empty">
                Select {sectionLabel(scopeEntity)} to view records
                {markBom ? `, or click New ${sectionLabel(activeChild)} to enter one.` : '.'}
              </p>
            ) : null}

            {!markBom && lineId && (childIsNew || childRecordId) ? (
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
                  context={drawingContext}
                  embedded
                  dockActions
                  actionsTarget={headerSlot}
                  onDirtyChange={setFormDirty}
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
          extraWide={popupMarkBom}
          title={
            popupMarkBom && popupContext.line
              ? `${sectionLabel(popup.entity)} · ${lineLabel(popupContext.line, popup.lineConfig)}`
              : sectionLabel(popup.entity)
          }
          onClose={closePopup}
          actionsRef={popupMarkBom && popupMark ? setPopupSlot : null}
        >
          {popupMarkBom && !drawingSetup.ready ? (
            <div className="state">{drawingSetup.error || 'Loading…'}</div>
          ) : popupModuleEntity && popupMark ? (
            <ModuleEntryEditor
              key={`popup-module-${popupModuleEntity.configEntityId}-${popup.lineId}-${popupMark}`}
              config={popupModuleEntity}
              dataModule={popupModuleName}
              order={record}
              orderId={recordId}
              line={popupLine}
              lineId={String(popup.lineId)}
              lineField={linkFieldName(popupModuleEntity, popup.lineConfig)}
              orderField={linkFieldName(popupModuleEntity, config)}
              entryId={popupMark === 'new' ? '' : popupMark}
              onDirtyChange={setPopupDirty}
              dockToolbar
              toolbarTarget={popupSlot}
              onBack={() => {
                setPopupMark(null)
                setPopupDirty(false)
              }}
              onSaved={() => setPopupVersion((v) => v + 1)}
            />
          ) : popupModuleEntity ? (
            <div className="workspace-popup-marks">
              <ModuleEntryList
                config={popupModuleEntity}
                dataModule={popupModuleName}
                line={popupLine}
                rows={popupRows}
                loading={false}
                newLabel={`Add ${sectionLabel(popup.entity)}`}
                onNew={() => setPopupMark('new')}
                onOpen={(id) => setPopupMark(String(id))}
                onChanged={() => setPopupVersion((v) => v + 1)}
              />
            </div>
          ) : popupMarkBom && popupMark ? (
            <MarkBomEditor
              key={`popup-${popup.entity.configEntityId}-${popup.lineId}-${popupMark}`}
              config={popup.entity}
              orderId={recordId}
              lineId={String(popup.lineId)}
              line={popupContext.line}
              lineField={linkFieldName(popup.entity, popup.lineConfig)}
              orderField={linkFieldName(popup.entity, config)}
              markRowId={popupMark === 'new' ? '' : popupMark}
              onDirtyChange={setPopupDirty}
              dockToolbar
              toolbarTarget={popupSlot}
              onBack={() => {
                setPopupMark(null)
                setPopupDirty(false)
              }}
              onSaved={() => setPopupVersion((v) => v + 1)}
            />
          ) : popupMarkBom ? (
            <div className="workspace-popup-marks">
              <DrawingMarksList
                config={popup.entity}
                line={popupContext.line}
                rows={popupRows}
                loading={false}
                newLabel={`Add ${sectionLabel(popup.entity)}`}
                onNew={() => setPopupMark('new')}
                onOpen={(id) => setPopupMark(String(id))}
                onChanged={() => setPopupVersion((v) => v + 1)}
              />
            </div>
          ) : popupFormNew || popupFormId ? (
            <DynamicEntityForm
              key={`${popup.entity.configEntityId}-${popupFormNew ? 'new' : popupFormId}`}
              config={popup.entity}
              recordId={popupFormNew ? '' : popupFormId}
              presetValues={popupPreset}
              context={popupContext}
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
      {confirmDialog}
    </section>
  )
}
