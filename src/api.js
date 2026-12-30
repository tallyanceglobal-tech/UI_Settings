import { clearSession, getAccessToken } from './auth/authStorage.js'
import { extractApiMessage } from './utils/friendlyError.js'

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
    throw new Error(extractApiMessage(body, 'Session expired. Please sign in again.'))
  }

  return res
}

export function apiRoot() {
  return String(API_BASE).replace(/\/ui-config\/?$/, '')
}

async function readJson(res) {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(extractApiMessage(body, 'Please check the form and try again.'))
  }
  return body
}

export async function fetchUserById(userId) {
  return readJson(await apiFetch(`${apiRoot()}/users/${userId}`))
}

export async function fetchCurrentTenant() {
  return readJson(await apiFetch(`${apiRoot()}/tenant-preferences`))
}

export async function fetchUserRolePermissions(userId) {
  return readJson(await apiFetch(`${apiRoot()}/users/${userId}/role-permissions`))
}

export async function fetchSettingMenus() {
  return readJson(await apiFetch(`${apiRoot()}/setting-menus`))
}

export function entityApiKey(config) {
  if (config?.configEntityId != null && config.configEntityId !== '') {
    return String(config.configEntityId)
  }
  return config?.entityName || config?.name || ''
}

const entityRecordRequests = new Map()
const entityRecordByIdRequests = new Map()

function recordCacheKey(entityKey, id) {
  return `${String(entityKey)}:${String(id)}`
}

export function clearEntityRecordsCache(entityKey) {
  if (entityKey == null || entityKey === '') {
    entityRecordRequests.clear()
    entityRecordByIdRequests.clear()
    return
  }
  const key = String(entityKey)
  entityRecordRequests.delete(key)
  const listPrefix = `${key}|`
  for (const cacheKey of [...entityRecordRequests.keys()]) {
    if (cacheKey.startsWith(listPrefix)) {
      entityRecordRequests.delete(cacheKey)
    }
  }
  const prefix = `${key}:`
  for (const cacheKey of [...entityRecordByIdRequests.keys()]) {
    if (cacheKey.startsWith(prefix)) {
      entityRecordByIdRequests.delete(cacheKey)
    }
  }
}

export async function fetchEntityRecords(entityKey, { force = false, filterField, filterValue } = {}) {
  const key = `${String(entityKey)}|${filterField || ''}|${filterValue ?? ''}`
  if (force) {
    entityRecordRequests.delete(key)
  }
  if (entityRecordRequests.has(key)) {
    return entityRecordRequests.get(key)
  }

  const params = new URLSearchParams()
  if (filterField) params.set('filterField', String(filterField))
  if (filterValue != null && filterValue !== '') params.set('filterValue', String(filterValue))
  const query = params.toString()
  const url = `${apiRoot()}/entities/${encodeURIComponent(entityKey)}${query ? `?${query}` : ''}`

  const request = (async () => {
    return readJson(await apiFetch(url))
  })().catch((err) => {
    if (entityRecordRequests.get(key) === request) {
      entityRecordRequests.delete(key)
    }
    throw err
  })

  entityRecordRequests.set(key, request)
  return request
}

export async function fetchEntityRecord(entityKey, id, { force = false } = {}) {
  const key = recordCacheKey(entityKey, id)
  if (force) {
    entityRecordByIdRequests.delete(key)
  }
  if (entityRecordByIdRequests.has(key)) {
    return entityRecordByIdRequests.get(key)
  }

  const request = (async () => {
    return readJson(
      await apiFetch(
        `${apiRoot()}/entities/${encodeURIComponent(entityKey)}/${encodeURIComponent(id)}`,
      ),
    )
  })().catch((err) => {
    if (entityRecordByIdRequests.get(key) === request) {
      entityRecordByIdRequests.delete(key)
    }
    throw err
  })

  entityRecordByIdRequests.set(key, request)
  return request
}

export async function createEntityRecord(entityKey, body) {
  const saved = await readJson(
    await apiFetch(`${apiRoot()}/entities/${encodeURIComponent(entityKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
  clearEntityRecordsCache(entityKey)
  return saved
}

export async function updateEntityRecord(entityKey, id, body) {
  const saved = await readJson(
    await apiFetch(
      `${apiRoot()}/entities/${encodeURIComponent(entityKey)}/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    ),
  )
  clearEntityRecordsCache(entityKey)
  return saved
}

/** Absolute URL on the API server for a path such as /api/external/v1/files/x. */
export function apiUrl(path) {
  const text = String(path || '')
  if (/^https?:/i.test(text)) return text
  const origin = new URL(API_BASE, window.location.origin).origin
  return new URL(text.startsWith('/') ? text : `/${text}`, origin).toString()
}

export async function deleteEntityRecord(entityKey, id) {
  const res = await apiFetch(
    `${apiRoot()}/entities/${encodeURIComponent(entityKey)}/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(extractApiMessage(body, 'Unable to delete. Please try again.'))
  }
  clearEntityRecordsCache(entityKey)
}

/**
 * Save many rows in one transaction: { create: [...], update: [{ id, ... }], delete: [ids], clearBlank }.
 * All rows are saved or none.
 */
export async function bulkSaveEntityRecords(entityKey, body) {
  const result = await readJson(
    await apiFetch(`${apiRoot()}/entities/${encodeURIComponent(entityKey)}/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
  clearEntityRecordsCache(entityKey)
  return result
}

/** Upload one file; returns { fileName, originalFileName, fileType, size, fileUrl }. */
export async function uploadFile(file) {
  const form = new FormData()
  form.append('file', file)
  return readJson(await apiFetch(`${apiRoot()}/files`, { method: 'POST', body: form }))
}

/** Download a stored file with the user's login and save it under its original name. */
export async function downloadFile(fileUrl, fileName) {
  const res = await apiFetch(apiUrl(fileUrl), { headers: { Accept: '*/*' } })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(extractApiMessage(body, 'Unable to download the file.'))
  }
  saveBlob(await res.blob(), fileName || 'file')
}

export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const uiConfigRequests = new Map()
const drawingLayoutRequests = new Map()

export function clearUiConfigCache() {
  uiConfigRequests.clear()
  drawingLayoutRequests.clear()
}

/**
 * Columns of a drawing entry screen from drawing_entry_layout, for a data module and UOM kind:
 * [{ section: 'HEADER' | 'ROW', fieldName, label, inputType, seqNo, widthPx, requiredFlag, upperFlag, placeholder }].
 */
export function fetchDrawingLayout(dataModule, uomKind) {
  const key = `${dataModule}|${uomKind || ''}`
  if (!drawingLayoutRequests.has(key)) {
    const params = new URLSearchParams({ dataModule })
    if (uomKind) params.set('uomKind', uomKind)
    const request = apiFetch(`${apiRoot()}/drawing-entry-layout?${params}`)
      .then(readJson)
      .then((body) => (Array.isArray(body) ? body : []))
      .catch((err) => {
        drawingLayoutRequests.delete(key)
        throw err
      })
    drawingLayoutRequests.set(key, request)
  }
  return drawingLayoutRequests.get(key)
}

export async function fetchUiConfig({ entityId, entityName, skipAuth } = {}) {
  const params = new URLSearchParams()
  if (entityId != null && entityId !== '') params.set('entityId', String(entityId))
  if (entityName) params.set('entityName', entityName)

  const query = params.toString()
  const url = query ? `${API_BASE}?${query}` : API_BASE
  const isLoginConfig = String(entityName || '').toUpperCase() === LOGIN_ENTITY
  const cacheKey = `${url}|${skipAuth ?? isLoginConfig ? 'public' : 'auth'}`

  if (uiConfigRequests.has(cacheKey)) {
    return uiConfigRequests.get(cacheKey)
  }

  const request = (async () => {
    const res = await apiFetch(url, {
      skipAuth: skipAuth ?? isLoginConfig,
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(extractApiMessage(body, 'Unable to load the form. Please try again.'))
    }
    return res.json()
  })().catch((err) => {
    uiConfigRequests.delete(cacheKey)
    throw err
  })

  uiConfigRequests.set(cacheKey, request)
  return request
}

const lookupTypeRequests = new Map()
const lookupValueRequests = new Map()

export function clearLookupCache() {
  lookupTypeRequests.clear()
  lookupValueRequests.clear()
}

export async function fetchLookupTypes({ force = false, search = '' } = {}) {
  const key = `types|${String(search || '')}`
  if (force) lookupTypeRequests.delete(key)
  if (lookupTypeRequests.has(key)) {
    return lookupTypeRequests.get(key)
  }

  const params = new URLSearchParams()
  params.set('page', '1')
  params.set('size', '500')
  if (search) params.set('search', String(search))
  const request = (async () => {
    return readJson(await apiFetch(`${apiRoot()}/lookup-types?${params.toString()}`))
  })().catch((err) => {
    if (lookupTypeRequests.get(key) === request) {
      lookupTypeRequests.delete(key)
    }
    throw err
  })

  lookupTypeRequests.set(key, request)
  return request
}

export async function createLookupType(body) {
  const saved = await readJson(
    await apiFetch(`${apiRoot()}/lookup-types`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
  clearLookupCache()
  return saved
}

export async function fetchLookupValues(lookupType, { force = false, search = '' } = {}) {
  const type = String(lookupType || '').trim()
  if (!type) {
    throw new Error('Lookup type is required.')
  }
  const key = `values|${type}|${String(search || '')}`
  if (force) lookupValueRequests.delete(key)
  if (lookupValueRequests.has(key)) {
    return lookupValueRequests.get(key)
  }

  const params = new URLSearchParams()
  params.set('lookupType', type)
  params.set('page', '1')
  params.set('size', '1000')
  if (search) params.set('search', String(search))
  const request = (async () => {
    return readJson(await apiFetch(`${apiRoot()}/lookup-values?${params.toString()}`))
  })().catch((err) => {
    if (lookupValueRequests.get(key) === request) {
      lookupValueRequests.delete(key)
    }
    throw err
  })

  lookupValueRequests.set(key, request)
  return request
}

export async function createLookupValue(body) {
  const saved = await readJson(
    await apiFetch(`${apiRoot()}/lookup-values`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
  clearLookupCache()
  return saved
}

export async function updateLookupValue(lookupValueId, body) {
  const saved = await readJson(
    await apiFetch(`${apiRoot()}/lookup-values/${encodeURIComponent(lookupValueId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
  clearLookupCache()
  return saved
}
