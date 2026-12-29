function normalizeName(value) {
  return String(value || '')
    .trim()
    .replace(/[\s-]+/g, '_')
    .toUpperCase()
}

export function isCoreLookupMenu(item) {
  const name = normalizeName(item?.uiName)
  if (!name) return false
  if (name.includes('CORE') && name.includes('LOOKUP')) return true
  return name === 'LOOKUP' || name === 'LOOKUPS' || name === 'MANAGE_LOOKUP' || name === 'MANAGE_LOOKUPS'
}

export function isEnabledFlag(value) {
  const normalized = String(value ?? '').trim().toUpperCase()
  return normalized === 'Y' || normalized === 'YES' || normalized === 'TRUE' || normalized === '1'
}

export function flagValue(checked) {
  return checked ? 'Y' : 'N'
}

export function formatLookupDate(value) {
  if (value == null || value === '') return ''
  const text = String(value)
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text
  return date.toISOString().slice(0, 10)
}

export const LANGUAGE_OPTIONS = [
  { value: 'US', label: 'US English' },
]
