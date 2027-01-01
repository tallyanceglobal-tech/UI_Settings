import { LovSelect } from '../../plugins/lov/index.js'
import SectionPicker from '../production/SectionPicker.jsx'
import { fieldAttrs, isDateField, isLocked, isNumberField, todayIso } from './rawMaterialApi.js'

export default function CellInput({ field, value, onChange, onPick, sections = [], onKeyDown, inputRef, id }) {
  const attrs = fieldAttrs(field)
  const label = field.prompt || field.javaName
  if (isLocked(field)) {
    return (
      <span className="rm-locked" data-field={field.javaName} title={label}>
        {value || <em>{attrs.placeholder || ''}</em>}
      </span>
    )
  }
  if (attrs.picker === 'section') {
    return (
      <span data-field={field.javaName} className="rm-picker">
        <SectionPicker
          value={value}
          sections={sections}
          label={label}
          title={label}
          onPick={(item) => onPick(item)}
        />
      </span>
    )
  }
  if (field.lovApi) {
    return (
      <span data-field={field.javaName} className="rm-lov">
        <LovSelect
          id={id}
          name={field.javaName}
          value={value ?? ''}
          onChange={(next) => onChange(next)}
          lovApi={field.lovApi}
          lovKey={field.lovKey || 'lookupCode'}
          lovValue={field.lovValue || 'meaning'}
          mode={String(field.lovType || 'dropdown').toLowerCase()}
          placeholder={attrs.placeholder || `Select ${label}`}
        />
      </span>
    )
  }
  const number = isNumberField(field)
  const date = isDateField(field)
  return (
    <input
      id={id}
      ref={inputRef}
      data-field={field.javaName}
      className="field-control rm-input"
      type={number ? 'number' : date ? 'date' : 'text'}
      step={number ? 'any' : undefined}
      min={number && attrs.min != null ? attrs.min : undefined}
      max={date && attrs.noFuture ? todayIso() : undefined}
      inputMode={number ? 'decimal' : undefined}
      maxLength={!number && !date && attrs.maxLength ? Number(attrs.maxLength) : undefined}
      placeholder={attrs.placeholder || label}
      aria-label={label}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={onKeyDown}
    />
  )
}
