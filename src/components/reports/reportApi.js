import { apiFetch } from '../../api.js'
import { extractApiMessage } from '../../utils/friendlyError.js'

const API_ORIGIN = new URL(import.meta.env.VITE_API_BASE, window.location.origin).origin

export function absoluteUrl(path, params = {}) {
  const url = new URL(path.startsWith('http') ? path : `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`)
  Object.entries(params).forEach(([key, value]) => {
    if (value == null) return
    const text = Array.isArray(value) ? value.join(',') : String(value)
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
