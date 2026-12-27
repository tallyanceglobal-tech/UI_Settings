import { isBooleanField, isDateField, isDisabledField, isPasswordField, toBoolean, toDateInputValue } from '../utils/fieldTypes.js'

export function gridColumns(config) {
  return (config?.tabs || [])
    .filter((tab) => tab.visible !== 'N')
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

export function formatGridValue(record, field) {
  const value = record?.[field.javaName]
  if (isBooleanField(field)) return toBoolean(value) ? 'Yes' : 'No'
  if (isDateField(field)) return toDateInputValue(value)
  if (value == null || value === '') return ''
  return String(value)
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

export default function EntityRecordsGrid({
  config,
  records,
  selectedId,
  search,
  onSearchChange,
  onAdd,
  onOpen,
}) {
  const columns = gridColumns(config)
  const query = String(search || '')
    .trim()
    .toLowerCase()
  const filtered = !query
    ? records
    : records.filter((record) =>
        columns.some((field) => formatGridValue(record, field).toLowerCase().includes(query)),
      )

  return (
    <div className="entity-grid-panel">
      <div className="entity-grid-toolbar">
        <label className="entity-grid-search">
          <span className="sr-only">Search records</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search"
            aria-label="Search records"
          />
        </label>
        <button type="button" className="btn primary" onClick={onAdd}>
          Add
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="entity-grid-empty">
          {records.length === 0 ? 'No records found.' : 'No records match your search.'}
        </p>
      ) : (
        <div className="entity-grid-scroll">
          <table className="entity-grid">
            <thead>
              <tr>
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
                    className={selectedId === id ? 'is-active' : ''}
                    tabIndex={0}
                    onClick={() => onOpen(id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onOpen(id)
                      }
                    }}
                  >
                    {columns.map((field) => (
                      <td key={field.configDetailsId || field.javaName}>
                        {formatGridValue(record, field)}
                      </td>
                    ))}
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
