import { apiFetch } from '../../api.js'
import { extractApiMessage } from '../../utils/friendlyError.js'

const DEFAULT_PAGE_SIZE = 20

// lov_api paths in ui_config are relative ("/api/..."): send them to the same server as VITE_API_BASE.
const API_ORIGIN = new URL(import.meta.env.VITE_API_BASE, window.location.origin).origin

function toAbsoluteUrl(lovApi) {
  if (!lovApi) throw new Error('lovApi is required')
  if (lovApi.startsWith('http')) return lovApi
  const path = lovApi.startsWith('/') ? lovApi : `/${lovApi}`
  return new URL(path, API_ORIGIN).toString()
}

/**
 * Build LOV URL from ui_config lovApi.
 * Same rules for page, size, and search:
 * - values declared in lov_api are overwritten at runtime
 * - search is only touched if lov_api already contains search=
 */
export function buildLovUrl(
  lovApi,
  { page = 1, size = DEFAULT_PAGE_SIZE, search = '' } = {},
) {
  const url = new URL(toAbsoluteUrl(lovApi))
  url.searchParams.set('page', String(page))
  url.searchParams.set('size', String(size))
  if (url.searchParams.has('search')) {
    url.searchParams.set('search', String(search ?? '').trim())
  }
  return url.toString()
}

export function resolvePageSize(lovApi, fallback = DEFAULT_PAGE_SIZE) {
  try {
    const size = new URL(toAbsoluteUrl(lovApi)).searchParams.get('size')
    const n = Number(size)
    return Number.isFinite(n) && n > 0 ? n : fallback
  } catch {
    return fallback
  }
}

export function resolveInitialPage(lovApi, fallback = 1) {
  try {
    const page = new URL(toAbsoluteUrl(lovApi)).searchParams.get('page')
    const n = Number(page)
    return Number.isFinite(n) && n > 0 ? n : fallback
  } catch {
    return fallback
  }
}

/** True when lov_api declares search= (search LOV). */
export function lovApiSupportsSearch(lovApi) {
  try {
    return new URL(toAbsoluteUrl(lovApi)).searchParams.has('search')
  } catch {
    return false
  }
}

export async function fetchLovPage(
  lovApi,
  {
    page = 1,
    size = DEFAULT_PAGE_SIZE,
    search = '',
    lovKey = 'lookupCode',
    lovValue = 'meaning',
  } = {},
) {
  const requestUrl = buildLovUrl(lovApi, { page, size, search })
  const res = await apiFetch(requestUrl)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(extractApiMessage(body, 'Unable to load options. Please try again.'))
  }

  const body = await res.json()
  const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : []

  const options = rows.map((row, index) => {
    const value = pick(row, lovKey) ?? pick(row, 'lookupCode') ?? pick(row, 'code') ?? String(index)
    const label = pick(row, lovValue) ?? pick(row, 'meaning') ?? pick(row, 'label') ?? String(value)
    return { value: String(value), label: String(label), raw: row }
  })

  return {
    options,
    page: Number(body?.page) || page,
    size: Number(body?.size) || size,
    totalElements: Number(body?.totalElements ?? options.length),
    totalPages: Number(body?.totalPages ?? 1),
  }
}

export function pick(obj, key) {
  if (!obj || !key) return undefined
  if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key]
  const normalized = String(key).replace(/_/g, '').toLowerCase()
  for (const [k, v] of Object.entries(obj)) {
    if (String(k).replace(/_/g, '').toLowerCase() === normalized) return v
  }
  return undefined
}

export { DEFAULT_PAGE_SIZE }
