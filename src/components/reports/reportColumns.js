import { parseAttributeJson } from '../../plugins/calc/index.js'
import { fixed } from './reportApi.js'

export function sortedFields(tab, position) {
  return (tab?.fields || [])
    .filter((field) => field?.javaName && field.visible !== 'N')
    .filter((field) => String(field.fieldPosition || '').toUpperCase() === position)
    .slice()
    .sort((a, b) => Number(a.fieldSeqNo || 0) - Number(b.fieldSeqNo || 0))
}

function groupKey(group) {
  return group && typeof group === 'object' ? String(group.key ?? group.value ?? '') : String(group)
}

function groupLabel(group) {
  return group && typeof group === 'object' ? String(group.label ?? group.key ?? '') : String(group)
}

function leaf(label, base, path, extra = {}) {
  return {
    label,
    leaf: {
      format: extra.format || base.format,
      decimals: extra.decimals ?? base.decimals,
      blankZero: extra.blankZero ?? base.blankZero,
      highlight: Boolean(extra.highlight ?? base.highlight),
      path,
    },
  }
}

function childNodes(children, prefix, base) {
  return (children || []).map((child) =>
    Array.isArray(child.children) && child.children.length
      ? { label: child.label, children: childNodes(child.children, prefix, base) }
      : leaf(child.label, base, [...prefix, child.key], child),
  )
}

function depth(node) {
  if (node.leaf) return 1
  return 1 + Math.max(0, ...node.children.map(depth))
}

function leafCount(node) {
  if (node.leaf) return 1
  return node.children.reduce((sum, child) => sum + leafCount(child), 0)
}

function prune(nodes) {
  return nodes
    .map((node) => (node.leaf ? node : { ...node, children: prune(node.children || []) }))
    .filter((node) => node.leaf || node.children.length)
}

export function buildColumns(columnFields, data, decimals) {
  const labels = data?.labels || {}
  const roots = []
  let parent = null
  columnFields.forEach((field) => {
    const attrs = parseAttributeJson(field.attributeJson)
    const label = labels[field.javaName] ?? field.prompt
    const base = {
      format: attrs.format || 'text',
      decimals: attrs.decimals ?? decimals,
      blankZero: Boolean(attrs.blankZero),
      highlight: Boolean(attrs.highlight),
    }
    let nodes
    if (attrs.dynamic) {
      nodes = (data?.[attrs.dynamic] || []).map((col) =>
        leaf(labels[col.key] ?? col.label, base, [col.key], { format: col.format, decimals: col.decimals }),
      )
    } else if (attrs.expand) {
      nodes = (data?.[attrs.expand] || []).map((group) => {
        const key = groupKey(group)
        if (Array.isArray(attrs.children) && attrs.children.length) {
          return { label: groupLabel(group), children: childNodes(attrs.children, [field.javaName, key], base) }
        }
        return leaf(groupLabel(group), base, [field.javaName, key])
      })
      if (attrs.groupHeader && nodes.length) nodes = [{ label, children: nodes }]
    } else {
      nodes = [leaf(label, base, [field.javaName])]
    }
    if (attrs.parent) {
      if (parent && parent.label === attrs.parent) {
        parent.children.push(...nodes)
      } else {
        parent = { label: attrs.parent, children: [...nodes] }
        roots.push(parent)
      }
    } else {
      parent = null
      roots.push(...nodes)
    }
  })
  const tree = prune(roots)
  const height = Math.max(1, ...tree.map(depth))
  const headerRows = Array.from({ length: height }, () => [])
  const leaves = []
  const walk = (node, level, trail) => {
    const id = `${trail}/${node.label}`
    if (node.leaf) {
      headerRows[level].push({ id, label: node.label, colSpan: 1, rowSpan: height - level, leaf: node.leaf })
      leaves.push({ id, label: node.label, ...node.leaf })
      return
    }
    headerRows[level].push({ id, label: node.label, colSpan: leafCount(node), rowSpan: 1, group: true })
    node.children.forEach((child, index) => walk(child, level + 1, `${id}#${index}`))
  }
  tree.forEach((node, index) => walk(node, 0, String(index)))
  return { headerRows, leaves }
}

export function valueAt(row, path) {
  return path.reduce((current, key) => (current == null ? undefined : current[key]), row)
}

export function isNumeric(col) {
  return col.format === 'number' || col.format === 'int'
}

export function formatCell(col, value, row) {
  if (value == null || value === '') {
    if (isNumeric(col) || row?._type) return ''
    return value === '' ? '' : '-'
  }
  if (isNumeric(col)) {
    const num = Number.parseFloat(value)
    if (!Number.isFinite(num)) return String(value)
    if (col.blankZero && num === 0) return ''
    if (col.format === 'int') return Number.isInteger(num) ? String(num) : fixed(num, 3)
    return fixed(num, col.decimals ?? 3)
  }
  return String(value)
}

export function excelValue(col, value) {
  if (value == null || value === '') return ''
  if (isNumeric(col)) {
    const num = Number.parseFloat(value)
    if (!Number.isFinite(num)) return String(value)
    if (col.blankZero && num === 0) return ''
    return col.format === 'int' ? num : Number(fixed(num, col.decimals ?? 3))
  }
  return String(value)
}

export function totalsLead(leaves, totals) {
  if (!totals) return 0
  const first = leaves.findIndex((col) => valueAt(totals, col.path) != null)
  if (first < 0) return leaves.length
  return Math.max(1, first)
}
