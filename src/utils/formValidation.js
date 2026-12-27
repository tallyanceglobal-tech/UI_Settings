import {
  isBooleanField,
  isDateField,
  isDisabledField,
  isEmailField,
  isPasswordField,
  isPhoneField,
  isRequiredField,
  parseFieldSize,
} from './fieldTypes.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^\+?[0-9]+$/

function fieldLabel(field) {
  return String(field?.prompt || 'This field').trim() || 'This field'
}

function isBlank(value) {
  if (value == null) return true
  if (typeof value === 'boolean') return false
  return String(value).trim() === ''
}

function visibleFields(config) {
  return (config?.tabs || [])
    .filter((tab) => tab.visible !== 'N')
    .flatMap((tab) => tab.fields || [])
    .filter((field) => field?.visible !== 'N' && !isDisabledField(field) && field?.javaName)
}

function sizeLimit(field) {
  return parseFieldSize(field?.fieldSize)
}

function validateLength(label, text, field, unit) {
  const size = sizeLimit(field)
  if (size.max != null && text.length > size.max) {
    return `${label} cannot be longer than ${size.max} ${unit}.`
  }
  if (size.min != null && text.length < size.min) {
    return `${label} must be at least ${size.min} ${unit}.`
  }
  return ''
}

export function validateForm(config, values, { editing = false } = {}) {
  for (const field of visibleFields(config)) {
    const label = fieldLabel(field)
    const value = values?.[field.javaName]
    const blank = isBlank(value)
    const password = isPasswordField(field)
    const booleanField = isBooleanField(field)

    if (isRequiredField(field) && blank && !(password && editing) && !booleanField) {
      return `${label} is required.`
    }
    if (blank) continue

    if (booleanField) {
      if (typeof value !== 'boolean') {
        const text = String(value).trim().toLowerCase()
        if (!['true', 'false', 'y', 'n', 'yes', 'no', '1', '0', 't', 'f'].includes(text)) {
          return `${label} must be Yes or No.`
        }
      }
      continue
    }

    const text = String(value).trim()

    if (isDateField(field)) {
      const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text)
      const parsed = new Date(text)
      if (!dateOnly && Number.isNaN(parsed.getTime())) {
        return `${label} must be a valid date.`
      }
      if (dateOnly) {
        const [year, month, day] = text.split('-').map(Number)
        const check = new Date(year, month - 1, day)
        if (
          check.getFullYear() !== year ||
          check.getMonth() !== month - 1 ||
          check.getDate() !== day
        ) {
          return `${label} must be a valid date.`
        }
      }
      continue
    }

    const fieldType = String(field.fieldType || '').toUpperCase()
    const dataType = String(field.dataType || '').toLowerCase()
    const numeric =
      fieldType === 'NUMERIC_TEXT_BOX' ||
      fieldType === 'NUMBER' ||
      dataType.includes('num') ||
      dataType.includes('int') ||
      dataType.includes('decimal')

    if (numeric) {
      if (!/^-?\d+(\.\d+)?$/.test(text)) {
        return `${label} must be a number.`
      }
      const digits = text.replace('-', '').replace('.', '')
      const lengthError = validateLength(label, digits, field, 'digits')
      if (lengthError) return lengthError
      continue
    }

    const lengthError = validateLength(
      label,
      text,
      field,
      'characters',
    )
    if (lengthError) return lengthError

    if (isEmailField(field) && !EMAIL_PATTERN.test(text)) {
      return `${label} must be a valid email address.`
    }
    if (isPhoneField(field) && !PHONE_PATTERN.test(text)) {
      return `${label} must contain digits only.`
    }
  }
  return ''
}
