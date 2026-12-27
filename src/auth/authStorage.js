const STORAGE_KEY = 'tallyance.auth.session'

export function readSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const accessToken = parsed?.access_token || parsed?.accessToken || parsed?.token
    if (!accessToken) return null
    return {
      ...parsed,
      access_token: accessToken,
      token: accessToken,
    }
  } catch {
    return null
  }
}

export function writeSession(session) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function clearSession() {
  sessionStorage.removeItem(STORAGE_KEY)
  sessionStorage.removeItem('tallyance.generic.dao')
}

export function getAccessToken() {
  return readSession()?.access_token || null
}
