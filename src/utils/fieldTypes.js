function fieldHaystack(field) {
  return `${field?.javaName || ''} ${field?.dbName || ''} ${field?.prompt || ''}`
    .trim()
    .toLowerCase()
}

export function isPasswordField(field) {
  const fieldType = String(field?.fieldType || '')
    .trim()
    .toUpperCase()
  return fieldType === 'PASSWORD' || fieldHaystack(field).includes('password')
}

export function isEmailField(field) {
  const fieldType = String(field?.fieldType || '')
    .trim()
    .toUpperCase()
  return fieldType === 'EMAIL' || fieldHaystack(field).includes('email')
}

export function isPhoneField(field) {
  const fieldType = String(field?.fieldType || '')
    .trim()
    .toUpperCase()
  const haystack = fieldHaystack(field)
  return (
    fieldType === 'PHONE' ||
    fieldType === 'MOBILE' ||
    fieldType === 'TEL' ||
    haystack.includes('phone') ||
    haystack.includes('mobile')
  )
}

export function isDisabledField(field) {
  const fieldType = String(field?.fieldType || '')
    .trim()
    .toUpperCase()
  return field?.systemRestrict === 'Y' || fieldType === 'HIDDEN'
}

function parseFieldAttributeJson(field) {
  const value = field?.attributeJson
  if (!value) return {}
  if (typeof value === 'object') return value
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function flagYes(value) {
  return value === true || String(value || '').trim().toUpperCase() === 'Y'
}

/** Visible on the form, but the user cannot change it. Comes from ui-config. */
export function isReadOnlyField(field) {
  if (flagYes(field?.disabled)) return true
  return flagYes(parseFieldAttributeJson(field).disabled)
}

export function fieldDefaultValue(field) {
  if (field?.defaultValue != null && String(field.defaultValue).trim() !== '') {
    return field.defaultValue
  }
  const value = parseFieldAttributeJson(field).defaultValue
  if (value == null || String(value).trim() === '') return null
  return value
}

export function isRequiredField(field) {
  return field?.required === 'Y' || field?.isMandatory === 'Y'
}

export function parseFieldSize(fieldSize) {
  const text = String(fieldSize || '')
    .trim()
    .replace(/\s+/g, '')
  if (!text) return { min: null, max: null }
  const range = text.match(/^(\d+)[-,](\d+)$/)
  if (range) {
    const left = Number(range[1])
    const right = Number(range[2])
    return left <= right ? { min: left, max: right } : { min: right, max: left }
  }
  if (/^\d+$/.test(text)) {
    const max = Number(text)
    return { min: null, max: max > 0 ? max : null }
  }
  return { min: null, max: null }
}

export function isBooleanField(field) {
  const dataType = String(field?.dataType || '')
    .trim()
    .toLowerCase()
  const fieldType = String(field?.fieldType || '')
    .trim()
    .toUpperCase()
  return dataType.includes('bool') || fieldType === 'CHECKBOX' || fieldType === 'BOOLEAN'
}

export function toBoolean(value) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (value == null) return false
  const text = String(value).trim().toLowerCase()
  if (!text) return false
  return text === 'true' || text === 'y' || text === 'yes' || text === '1' || text === 't'
}

export function isDateField(field) {
  const dataType = String(field?.dataType || '')
    .trim()
    .toLowerCase()
  const fieldType = String(field?.fieldType || '')
    .trim()
    .toUpperCase()
  return fieldType === 'DATE' || dataType.includes('date') || dataType.includes('time')
}

export function toDateInputValue(value) {
  if (value == null || value === '') return ''
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const date = new Date(text)
  if (!Number.isNaN(date.getTime())) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : text
}
