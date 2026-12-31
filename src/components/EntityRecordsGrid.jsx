import { parseAttributeJson } from '../plugins/calc/index.js'
import { LovSelect } from '../plugins/lov/index.js'
import { buildDependentLovApi, dependencyState } from '../utils/fieldDependency.js'
import { isBooleanField, isDateField, isDisabledField, isPasswordField, toBoolean, toDateInputValue } from '../utils/fieldTypes.js'

export function gridColumns(config, { firstTabOnly = false } = {}) {
  const tabs = (config?.tabs || []).filter((tab) => tab.visible !== 'N')
  const source = firstTabOnly ? tabs.slice(0, 1) : tabs
  return source
    .flatMap((tab) => tab.fields || [])
    .filter(
      (field) =>
        field?.javaName &&
        field.visible !== 'N' &&
        !isDisabledField(field) &&
        !isPasswordField(field),
    )
    .slice()
    .sort((a, b) => Number(a.fieldSeqNo || 0) - Number(b.fieldSeqNo || 0))
}

/**
 * Columns shown in a records grid. The entity's attribute_json can list them:
 * {"gridColumns": ["orderNumber", "status", ...]} shows only those fields, in that order.
 * Without the list every visible field is shown. The form keeps all fields either way.
 */
export function displayColumns(config, options) {
  const columns = gridColumns(config, options)
  const wanted = parseAttributeJson(config?.attributeJson).gridColumns
  if (!Array.isArray(wanted) || wanted.length === 0) return columns
  const byName = new Map(columns.map((field) => [String(field.javaName).toLowerCase(), field]))
  const picked = wanted.map((name) => byName.get(String(name).toLowerCase())).filter(Boolean)
  return picked.length ? picked : columns
}

export function formatGridValue(record, field) {
  const value = record?.[field.javaName]
  if (isBooleanField(field)) return toBoolean(value) ? 'Yes' : 'No'
  if (isDateField(field)) return toDateInputValue(value)
  if (value == null || value === '') return ''
  return String(value)
}

export function isGridEditField(field) {
  return Boolean(field?.lovApi) && Boolean(parseAttributeJson(field?.attributeJson).gridEdit)
}

function GridLovCell({ field, record, rowValues, onChange }) {
  const values = { ...record, ...(rowValues || {}) }
  const state = dependencyState(field, values)
  const lovApi = buildDependentLovApi(field.lovApi, field, values)
  return (
    <LovSelect
      id={`grid-${field.javaName}-${record?.id ?? ''}`}
      name={field.javaName}
      value={record?.[field.javaName] ?? ''}
      onChange={(next) => onChange?.(next)}
      lovApi={lovApi}
      lovKey={field.lovKey || 'lookupCode'}
      lovValue={field.lovValue || 'meaning'}
      mode={String(field.lovType || 'dropdown').toLowerCase()}
      placeholder={state.ready ? `Select ${field.prompt || ''}`.trim() : '—'}
      disabled={!state.ready || !onChange}
      className="entity-grid-lov"
    />
  )
}

function recordId(record, config) {
  if (!record) return ''
  if (record.id != null && record.id !== '') return String(record.id)
  const idField = gridColumns(config).find((field) =>
    String(field.javaName || '').toLowerCase().endsWith('id'),
  )
  if (idField && record[idField.javaName] != null) return String(record[idField.javaName])
  return ''
}

function linkField(columns) {
  return (
    columns.find((field) => /number|name|code/i.test(`${field.javaName || ''} ${field.prompt || ''}`)) ||
    columns[0] ||
    null
  )
}

function recordMatches(record, config, query) {
  if (!query) return true
  if (String(record?.id ?? '').toLowerCase().includes(query)) return true
  return displayColumns(config).some((field) => formatGridValue(record, field).toLowerCase().includes(query))
}

export default function EntityRecordsGrid({
  config,
  records,
  selectedId,
  search,
  onSearchChange,
  onAdd,
  onOpen,
  addLabel = 'Add',
  hideAdd = false,
  toolbarExtra = null,
  firstTabOnly = false,
  renderActions = null,
  selectable = false,
  checkedId = '',
  onCheck,
  rowValues = null,
  onCellChange = null,
}) {
  const columns = displayColumns(config, { firstTabOnly })
  const openField = linkField(columns)
  const query = String(search || '')
    .trim()
    .toLowerCase()
  const filtered = records.filter((record) => recordMatches(record, config, query))

  function applySearch(event) {
    event?.preventDefault?.()
    onSearchChange?.(String(search || ''))
  }

  return (
    <div className="entity-grid-panel">
      <form className="entity-grid-toolbar" onSubmit={applySearch}>
        <div className="entity-grid-search">
          <label>
            <span className="sr-only">Search records</span>
            <input
              type="search"
              value={search || ''}
              onChange={(event) => onSearchChange?.(event.target.value)}
              placeholder="Search"
              aria-label="Search records"
            />
          </label>
          <button type="submit" className="btn ghost entity-grid-search-btn" aria-label="Search" title="Search">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="6.2" />
              <path d="M16 16.2 20 20.2" />
            </svg>
          </button>
        </div>
        <div className="entity-grid-toolbar-actions">
          {toolbarExtra}
          {hideAdd ? null : (
            <button type="button" className="btn primary" onClick={onAdd}>
              {addLabel}
            </button>
          )}
        </div>
      </form>

      {filtered.length === 0 ? (
        <p className="entity-grid-empty">
          {records.length === 0 ? 'No records found.' : 'No records match your search.'}
        </p>
      ) : (
        <div className="entity-grid-scroll">
          <table className="entity-grid">
            <thead>
              <tr>
                {selectable ? <th className="entity-grid-check"> </th> : null}
                {renderActions ? <th className="entity-grid-actions">Actions</th> : null}
                {columns.map((field) => (
                  <th key={field.configDetailsId || field.javaName}>{field.prompt || field.javaName}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((record) => {
                const id = recordId(record, config)
                return (
                  <tr
                    key={id || JSON.stringify(record)}
                    className={selectedId === id || checkedId === id ? 'is-active' : ''}
                  >
                    {selectable ? (
                      <td className="entity-grid-check">
                        <input
                          type="checkbox"
                          checked={checkedId === id}
                          aria-label="Select row"
                          onClick={(event) => event.stopPropagation()}
                          onChange={() => onCheck?.(checkedId === id ? '' : id)}
                        />
                      </td>
                    ) : null}
                    {renderActions ? (
                      <td className="entity-grid-actions" onClick={(event) => event.stopPropagation()}>
                        {renderActions(record, id)}
                      </td>
                    ) : null}
                    {columns.map((field) => {
                      if (isGridEditField(field)) {
                        return (
                          <td key={field.configDetailsId || field.javaName} className="entity-grid-edit" onClick={(event) => event.stopPropagation()}>
                            <GridLovCell
                              field={field}
                              record={record}
                              rowValues={rowValues}
                              onChange={onCellChange ? (next) => onCellChange(record, id, field, next) : null}
                            />
                          </td>
                        )
                      }
                      const text = formatGridValue(record, field)
                      const isLink = openField && field.javaName === openField.javaName && typeof onOpen === 'function'
                      return (
                        <td key={field.configDetailsId || field.javaName}>
                          {isLink ? (
                            <button
                              type="button"
                              className="entity-grid-link"
                              onClick={() => onOpen(id)}
                            >
                              {text || id}
                            </button>
                          ) : (
                            text
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
