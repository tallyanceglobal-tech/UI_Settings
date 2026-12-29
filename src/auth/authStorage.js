// The login is kept in localStorage until the access token expires (72 hours, set by the backend),
// so opening the app again in a new tab or after closing the browser signs the user in automatically.
export const STORAGE_KEY = 'tallyance.auth.session'

function tokenExpiryMs(token) {
  try {
    const part = String(token).split('.')[1]
    if (!part) return null
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.exp === 'number' ? json.exp * 1000 : null
  } catch {
    return null
  }
}

export function sessionExpiresAt(session) {
  if (!session) return null
  if (session.expiresAt) return Number(session.expiresAt)
  const fromToken = tokenExpiryMs(session.access_token || session.token)
  if (fromToken) return fromToken
  if (session.expires_in && session.loggedInAt) {
    return new Date(session.loggedInAt).getTime() + Number(session.expires_in) * 1000
  }
  return null
}

export function readSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const accessToken = parsed?.access_token || parsed?.accessToken || parsed?.token
    if (!accessToken) return null
    const expiresAt = sessionExpiresAt({ ...parsed, access_token: accessToken })
    if (expiresAt && expiresAt <= Date.now()) {
      clearSession()
      return null
    }
    return {
      ...parsed,
      access_token: accessToken,
      token: accessToken,
      expiresAt,
    }
  } catch {
    return null
  }
}

export function writeSession(session) {
  const expiresAt = sessionExpiresAt(session)
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...session, expiresAt }))
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY)
  sessionStorage.removeItem(STORAGE_KEY)
  sessionStorage.removeItem('tallyance.generic.dao')
}

export function getAccessToken() {
  return readSession()?.access_token || null
}
