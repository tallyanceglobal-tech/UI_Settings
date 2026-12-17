import { LovSelect } from '../plugins/lov/index.js'

function inputTypeFor(fieldType, javaName) {
  const type = (fieldType || '').toUpperCase()
  const name = String(javaName || '').toLowerCase()
  if (type === 'PASSWORD' || name.includes('password')) return 'password'
  switch (type) {
    case 'NUMERIC_TEXT_BOX':
      return 'number'
    case 'DATE':
      return 'date'
    case 'EMAIL':
      return 'email'
    default:
      return 'text'
  }
}

function isLovDropdown(field) {
  if (!field?.lovApi) return false
  const type = String(field.lovType || '').toLowerCase()
  // dropdown + search both use the reusable LOV plugin
  return !type || type === 'dropdown' || type === 'search' || type === 'lov' || type === 'select'
}

export default function DynamicField({ field, value, onChange }) {
  if (field.visible === 'N') return null

  const required = field.required === 'Y' || field.isMandatory === 'Y'
  const id = `field-${field.configDetailsId || field.javaName}`
  const label = field.prompt || 'Field'
  const type = (field.fieldType || '').toUpperCase()

  return (
    <label className={`field field-${(field.fieldPosition || 'LFT').toLowerCase()}`} htmlFor={id}>
      <span className="field-label">
        {label}
        {required ? <em aria-hidden="true">*</em> : null}
      </span>

      {isLovDropdown(field) ? (
        <LovSelect
          id={id}
          name={field.javaName || id}
          value={value ?? ''}
          onChange={(next) => onChange(field.javaName, next)}
          lovApi={field.lovApi}
          lovKey={field.lovKey || 'lookupCode'}
          lovValue={field.lovValue || 'meaning'}
          mode={String(field.lovType || 'dropdown').toLowerCase()}
          placeholder={
            String(field.lovType || '').toLowerCase() === 'search'
              ? `Search ${label}`
              : `Select ${label}`
          }
          required={required}
        />
      ) : type === 'TEXT_AREA' ? (
        <textarea
          id={id}
          name={field.javaName || id}
          value={value ?? ''}
          onChange={(e) => onChange(field.javaName, e.target.value)}
          required={required}
          className="field-control"
          placeholder={label}
          rows={3}
        />
      ) : (
        <input
          id={id}
          name={field.javaName || id}
          value={value ?? ''}
          onChange={(e) => onChange(field.javaName, e.target.value)}
          required={required}
          className="field-control"
          placeholder={label}
          type={inputTypeFor(type, field.javaName)}
          autoComplete={
            inputTypeFor(type, field.javaName) === 'password'
              ? 'current-password'
              : undefined
          }
        />
      )}
    </label>
  )
}
