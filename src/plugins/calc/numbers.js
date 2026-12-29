export function isBlank(value) {
  return value == null || String(value).trim() === ''
}

export function anyFilled(...values) {
  return values.some((value) => !isBlank(value))
}

export function num(value) {
  return Number.parseFloat(value) || 0
}

export function round(value, digits) {
  return Number((Number(value) || 0).toFixed(digits))
}

export function sameNumber(a, b) {
  if (isBlank(a) && isBlank(b)) return true
  if (isBlank(a) || isBlank(b)) return false
  return Number(a) === Number(b)
}

export function toFlag(value) {
  if (typeof value === 'boolean') return value
  const text = String(value ?? '').trim().toUpperCase()
  return text === 'Y' || text === 'YES' || text === 'TRUE' || text === '1'
}
