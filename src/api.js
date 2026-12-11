const API_BASE = import.meta.env.VITE_API_BASE

if (!API_BASE) {
  throw new Error('VITE_API_BASE is required (set in .env.local or build environment)')
}

export async function fetchUiConfig({ entityId, entityName } = {}) {
  const params = new URLSearchParams()
  if (entityId != null && entityId !== '') params.set('entityId', String(entityId))
  if (entityName) params.set('entityName', entityName)

  const query = params.toString()
  const url = query ? `${API_BASE}?${query}` : API_BASE
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `Request failed (${res.status})`)
  }
  return res.json()
}
