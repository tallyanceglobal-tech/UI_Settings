import { apiFetch } from '../../api.js'
import { extractApiMessage } from '../../utils/friendlyError.js'
import { absoluteUrl } from '../reports/reportApi.js'

async function call(path, { method = 'GET', params, body } = {}) {
  const res = await apiFetch(absoluteUrl(path, params || {}), {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(extractApiMessage(data, 'Something went wrong. Please try again.'))
  }
  return data
}

export function rawMaterialApi(base) {
  const root = String(base || '').replace(/\/$/, '')
  return {
    records: (type, filters) => call(`${root}/records`, { params: { ...filters, type } }),
    save: (body) => call(`${root}/records`, { method: 'POST', body }),
    update: (id, body) => call(`${root}/records/${encodeURIComponent(id)}`, { method: 'PUT', body }),
    remove: (id, type) => call(`${root}/records/${encodeURIComponent(id)}`, { method: 'DELETE', params: { type } }),
  }
}

export function todayIso() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function fieldAttrs(field) {
  const raw = field?.attributeJson
  if (!raw) return {}
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw) || {}
  } catch {
    return {}
  }
}

export function isNumberField(field) {
  const type = String(field?.fieldType || '').toUpperCase()
  return type === 'NUMERIC_TEXT_BOX' || type === 'NUMBER'
}

export function isDateField(field) {
  return String(field?.fieldType || '').toUpperCase() === 'DATE'
}

export function isLocked(field) {
  const value = fieldAttrs(field).disabled
  return value === true || String(value || '').toUpperCase() === 'Y'
}

export function inputProblem(field, value) {
  const attrs = fieldAttrs(field)
  const text = value == null ? '' : String(value)
  if (!text) return ''
  if (attrs.maxLength && text.length > Number(attrs.maxLength)) {
    return `${field.prompt} cannot exceed ${attrs.maxLength} characters`
  }
  if (attrs.pattern) {
    try {
      if (!new RegExp(attrs.pattern).test(text)) return attrs.patternMessage || `${field.prompt} has characters that are not allowed`
    } catch {
      return ''
    }
  }
  if (isNumberField(field) && attrs.min != null && text !== '-' && Number(text) < Number(attrs.min)) {
    return attrs.minMessage || `${field.prompt} cannot be less than ${attrs.min}`
  }
  if (isDateField(field) && attrs.noFuture && text > todayIso()) {
    return `${field.prompt} cannot be a future date`
  }
  return ''
}

export function missingRequired(fields, values) {
  return fields.filter(
    (field) => field.required === 'Y' && !isLocked(field) && String(values?.[field.javaName] ?? '').trim() === '',
  )
}

export function defaultsFor(fields) {
  const out = {}
  fields.forEach((field) => {
    const value = fieldAttrs(field).defaultValue ?? field.defaultValue
    out[field.javaName] = value == null ? '' : String(value)
  })
  return out
}

export function display(field, value) {
  if (value == null || value === '') return ''
  if (isDateField(field)) {
    const [y, m, d] = String(value).slice(0, 10).split('-')
    return y && m && d ? `${d}-${m}-${y}` : String(value)
  }
  return String(value)
}
