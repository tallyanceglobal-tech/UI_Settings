export default function LookupTypeSelect({
  types = [],
  value = '',
  onChange,
  placeholder = 'Select lookup type',
  disabled = false,
  id,
}) {
  return (
    <select
      id={id}
      className="field-control lookup-type-select"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange?.(event.target.value)}
      aria-label="Lookup type"
    >
      <option value="">{placeholder}</option>
      {types.map((row) => {
        const type = row.lookupType || ''
        const count = Number(row.valueCount || 0)
        const label = row.lookupName && row.lookupName !== type ? `${type} — ${row.lookupName}` : type
        return (
          <option key={type} value={type}>
            {label} ({count})
          </option>
        )
      })}
    </select>
  )
}
