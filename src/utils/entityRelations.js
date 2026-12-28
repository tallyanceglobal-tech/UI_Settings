import { moduleLabel } from './moduleLabel.js'

export function normalizeEntityName(value) {
  return String(value || '')
    .trim()
    .replace(/[\s-]+/g, '_')
    .toUpperCase()
}

export function entityFields(config) {
  return (config?.tabs || []).flatMap((tab) => tab.fields || []).filter((field) => field?.javaName)
}

export function idJavaName(config) {
  const fields = entityFields(config)
  const hidden = fields.find((field) => {
    const type = String(field.fieldType || '').toUpperCase()
    return (type === 'HIDDEN' || field.systemRestrict === 'Y') && /id$/i.test(field.javaName)
  })
  if (hidden?.javaName) return hidden.javaName
  const named = fields.find((field) => /id$/i.test(field.javaName) && field.visible === 'N')
  return named?.javaName || 'id'
}

export function recordKey(record, config) {
  if (!record) return ''
  if (record.id != null && record.id !== '') return String(record.id)
  const idName = idJavaName(config)
  if (record[idName] != null && record[idName] !== '') return String(record[idName])
  return ''
}

export function parentMatches(child, parent) {
  const parentEntity = normalizeEntityName(child?.parentEntity)
  if (!parentEntity || !parent) return false
  return [parent.entityName, parent.name, parent.prompt]
    .map(normalizeEntityName)
    .filter(Boolean)
    .includes(parentEntity)
}

export function childEntities(catalog, parent) {
  const list = Array.isArray(catalog) ? catalog : []
  return list
    .filter((entity) => parentMatches(entity, parent))
    .slice()
    .sort(
      (a, b) =>
        Number(a.seqNo || 0) - Number(b.seqNo || 0) ||
        Number(a.configEntityId || 0) - Number(b.configEntityId || 0),
    )
}

export function linkFieldName(child, parent) {
  const parentId = idJavaName(parent)
  const match = entityFields(child).find(
    (field) => String(field.javaName).toLowerCase() === String(parentId).toLowerCase(),
  )
  return match?.javaName || parentId
}

export function lineScopeEntity(child, siblings) {
  const childId = idJavaName(child)
  return (siblings || []).find((sibling) => {
    if (!sibling || String(sibling.configEntityId) === String(child.configEntityId)) return false
    const siblingId = idJavaName(sibling)
    if (!siblingId || siblingId.toLowerCase() === childId.toLowerCase()) return false
    return entityFields(child).some(
      (field) => String(field.javaName).toLowerCase() === siblingId.toLowerCase(),
    )
  }) || null
}

export function relatedLineEntities(lineConfig, siblings) {
  const lineId = idJavaName(lineConfig)
  return (siblings || []).filter((entity) => {
    if (!entity || String(entity.configEntityId) === String(lineConfig.configEntityId)) return false
    if (idJavaName(entity).toLowerCase() === lineId.toLowerCase()) return false
    return entityFields(entity).some(
      (field) => String(field.javaName).toLowerCase() === lineId.toLowerCase(),
    )
  })
}

export function lineLabel(record, lineConfig) {
  if (!record) return ''
  const fields = entityFields(lineConfig).filter(
    (field) => field.visible !== 'N' && field.fieldType !== 'HIDDEN' && field.systemRestrict !== 'Y',
  )
  const preferred = fields.filter((field) =>
    /number|desc|name|reference|type/i.test(`${field.javaName || ''} ${field.prompt || ''}`),
  )
  const chosen = (preferred.length ? preferred : fields).slice(0, 2)
  const parts = chosen
    .map((field) => record[field.javaName])
    .filter((value) => value != null && value !== '')
    .map(String)
  return parts.join(' · ') || recordKey(record, lineConfig)
}

export function sectionLabel(config) {
  return moduleLabel(config)
}

export function identityBits(record, config) {
  if (!record) return []
  const fields = (config?.tabs || [])
    .filter((tab) => tab.visible !== 'N')
    .flatMap((tab) => tab.fields || [])
    .filter((field) => field?.javaName && field.visible !== 'N' && field.fieldType !== 'HIDDEN')
  const preferred = fields.filter((field) =>
    /number|status|name|customer|version/i.test(`${field.javaName || ''} ${field.prompt || ''}`),
  )
  const source = preferred.length ? preferred : fields
  const bits = []
  for (const field of source) {
    const value = record[field.javaName]
    if (value == null || value === '') continue
    bits.push(String(value))
    if (bits.length >= 4) break
  }
  return bits
}
