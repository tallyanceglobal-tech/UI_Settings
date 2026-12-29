import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import GenericDao from '../dao/GenericDao.js'
import { loadSessionContext } from '../dao/sessionBootstrap.js'
import { clearEntityRecordsCache, clearLookupCache, clearUiConfigCache } from '../api.js'
import { friendlyErrorMessage } from '../utils/friendlyError.js'
import { STORAGE_KEY, clearSession, readSession, writeSession } from './authStorage.js'

const AuthContext = createContext(null)

function pickCredential(values, keys) {
  for (const key of keys) {
    const value = values?.[key]
    if (value != null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

async function authenticate(values) {
  const username = pickCredential(values, [
    'username',
    'userName',
    'user_name',
    'email',
    'loginId',
    'login_id',
  ])
  const password = pickCredential(values, ['password', 'userPassword', 'user_password'])

  if (!username || !password) {
    throw new Error('Username and password are required.')
  }

  const loginApi = import.meta.env.VITE_LOGIN_API
  if (!loginApi) {
    throw new Error('VITE_LOGIN_API is required for secure authentication.')
  }

  const res = await fetch(loginApi, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(values),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(friendlyErrorMessage(body, 'Login failed. Please try again.'))
  }

  const accessToken = body.access_token || body.accessToken || body.token
  if (!accessToken) {
    throw new Error('Login API did not return access_token.')
  }

  return {
    access_token: accessToken,
    token: accessToken,
    token_type: body.token_type || body.tokenType || 'Bearer',
    expires_in: body.expires_in || body.expiresIn || null,
    user: body.user || { username },
    loggedInAt: new Date().toISOString(),
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readSession())
  const [contextReady, setContextReady] = useState(() => GenericDao.hasSessionContext())
  const [contextError, setContextError] = useState('')

  const login = useCallback(async (values) => {
    const next = await authenticate(values)
    GenericDao.clear()
    clearUiConfigCache()
    clearEntityRecordsCache()
    clearLookupCache()
    writeSession(next)
    const stored = readSession() || next
    setContextReady(false)
    setContextError('')
    setSession(stored)
    return stored
  }, [])

  const logout = useCallback(() => {
    GenericDao.clear()
    clearUiConfigCache()
    clearEntityRecordsCache()
    clearLookupCache()
    clearSession()
    setSession(null)
    setContextReady(false)
    setContextError('')
  }, [])

  // Sign out when the token expires while the app is open.
  useEffect(() => {
    const expiresAt = session?.expiresAt || readSession()?.expiresAt
    if (!session?.access_token || !expiresAt) return undefined
    const wait = Math.min(Math.max(expiresAt - Date.now(), 0), 2 ** 31 - 1)
    const timer = setTimeout(() => logout(), wait)
    return () => clearTimeout(timer)
  }, [session, logout])

  // Log in / log out in one tab applies to the other open tabs too.
  useEffect(() => {
    function onStorage(event) {
      if (event.key !== STORAGE_KEY) return
      const next = readSession()
      if (!next) {
        GenericDao.clear()
        clearUiConfigCache()
        clearEntityRecordsCache()
        clearLookupCache()
        setSession(null)
        setContextReady(false)
        return
      }
      setSession((current) => (current?.access_token === next.access_token ? current : next))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!session?.access_token) {
      setContextReady(false)
      return undefined
    }
    let cancelled = false
    async function hydrate() {
      if (!GenericDao.hasSessionContext()) {
        setContextReady(false)
      }
      try {
        await loadSessionContext({ force: true })
        if (!cancelled) {
          setContextReady(true)
          setContextError('')
        }
      } catch (err) {
        if (!cancelled) {
          setContextReady(false)
          setContextError(err.message || 'Failed to load session context')
        }
      }
    }
    hydrate()
    return () => {
      cancelled = true
    }
  }, [session?.access_token])

  const value = useMemo(
    () => ({
      session,
      user: GenericDao.get('user') || session?.user || null,
      tenant: GenericDao.get('tenant'),
      access: GenericDao.get('access'),
      menus: GenericDao.get('menus'),
      accessToken: session?.access_token || null,
      isAuthenticated: Boolean(session?.access_token || session?.token),
      contextReady,
      contextError,
      login,
      logout,
    }),
    [session, contextReady, contextError, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
