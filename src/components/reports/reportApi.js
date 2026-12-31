import { apiFetch } from '../../api.js'
import { extractApiMessage } from '../../utils/friendlyError.js'

const API_ORIGIN = new URL(import.meta.env.VITE_API_BASE, window.location.origin).origin

export function absoluteUrl(path, params = {}) {
  const url = new URL(path.startsWith('http') ? path : `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`)
  Object.entries(params).forEach(([key, value]) => {
    if (value == null) return
    if (Array.isArray(value)) {
      url.searchParams.delete(key)
      value
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
        .forEach((item) => url.searchParams.append(key, item))
      return
    }
    const text = String(value)
    if (text.trim() === '') return
    url.searchParams.set(key, text)
  })
  return url.toString()
}

export async function getJson(path, params) {
  const res = await apiFetch(absoluteUrl(path, params))
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(extractApiMessage(data, 'Unable to load the report. Please try again.'))
  }
  return data
}

export function fixed(value, decimals) {
  const num = Number.parseFloat(value)
  return Number.isFinite(num) ? num.toFixed(decimals) : (0).toFixed(decimals)
}

export function isEmptyValue(value) {
  if (Array.isArray(value)) return value.length === 0
  return value == null || String(value).trim() === ''
}

export function today() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
