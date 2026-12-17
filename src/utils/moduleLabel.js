/** Turn camelCase / snake_case into a readable title for UI display. */
export function humanizeLabel(value, fallback = 'Module') {
  if (value == null || String(value).trim() === '') return fallback
  const spaced = String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
  return spaced.replace(/\b\w/g, (c) => c.toUpperCase())
}

export function moduleLabel(entity) {
  const raw = entity?.prompt || entity?.name || entity?.entityName
  return humanizeLabel(raw)
}

export function moduleMonogram(label) {
  const parts = String(label || 'M')
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
  }
  return String(label || 'M').slice(0, 2).toUpperCase()
}

const ACCENTS = [
  ['#5b93c9', '#3a6f9e'],
  ['#4a7bc4', '#2d5fad'],
  ['#5aab9a', '#3d8578'],
  ['#7b8fd4', '#5568b0'],
  ['#d49a5a', '#b0783a'],
  ['#9a82c4', '#6f5a9e'],
  ['#c87878', '#a85858'],
  ['#6aab78', '#4a8a58'],
]

export function moduleAccent(seed) {
  const text = String(seed || '')
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  }
  return ACCENTS[hash % ACCENTS.length]
}
