import DynamicField from '../DynamicField.jsx'

export function filtersReady(fields, values) {
  return fields.every((field) => field.required !== 'Y' || String(values?.[field.javaName] ?? '').trim() !== '')
}

export default function FilterBar({ fields, values, onChange, onSearch, searchLabel = 'Search', busy = false, children }) {
  const ready = filtersReady(fields, values)
  return (
    <form
      className="prod-filters"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready && !busy) onSearch()
      }}
    >
      <div className="prod-filter-fields">
        {fields.map((field) => (
          <DynamicField
            key={field.configDetailsId || field.javaName}
            field={field}
            value={values?.[field.javaName] ?? ''}
            onChange={onChange}
            formValues={values}
            formFields={fields}
          />
        ))}
      </div>
      <div className="prod-filter-actions">
        <button type="submit" className="btn primary" disabled={!ready || busy}>
          {busy ? 'Loading…' : searchLabel}
        </button>
        {children}
      </div>
    </form>
  )
}
