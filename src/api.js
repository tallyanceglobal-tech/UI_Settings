import { clearSession, getAccessToken } from './auth/authStorage.js'

const API_BASE = import.meta.env.VITE_API_BASE
const LOGIN_ENTITY = (import.meta.env.VITE_LOGIN_ENTITY_NAME || 'USER_LOGIN').toUpperCase()

if (!API_BASE) {
  throw new Error('VITE_API_BASE is required (set in .env.local or build environment)')
}

/**
 * Authenticated fetch for MS APIs.
 * Sends JWT as: Authorization: Bearer <access_token>
 * @param {string} url
 * @param {RequestInit & { skipAuth?: boolean }} [options]
 */
export async function apiFetch(url, options = {}) {
  const { skipAuth = false, headers, ...rest } = options
  const nextHeaders = {
    Accept: 'application/json',
    ...(headers || {}),
  }

  if (!skipAuth) {
    const accessToken = getAccessToken()
    if (accessToken) {
      // OAuth2 / JWT standard: Authorization: Bearer <access_token>
      nextHeaders.Authorization = `Bearer ${accessToken}`
    }
  }

  const res = await fetch(url, { ...rest, headers: nextHeaders })

  if (res.status === 401 && !skipAuth) {
    clearSession()
    window.location.reload()
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || 'Session expired. Please sign in again.')
  }

  return res
}

export async function fetchUiConfig({ entityId, entityName, skipAuth } = {}) {
  const params = new URLSearchParams()
  if (entityId != null && entityId !== '') params.set('entityId', String(entityId))
  if (entityName) params.set('entityName', entityName)

  const query = params.toString()
  const url = query ? `${API_BASE}?${query}` : API_BASE
  const isLoginConfig = String(entityName || '').toUpperCase() === LOGIN_ENTITY
  const res = await apiFetch(url, {
    skipAuth: skipAuth ?? isLoginConfig,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `Request failed (${res.status})`)
  }
  return res.json()
}
