import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { clearSession, readSession, writeSession } from './authStorage.js'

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
    throw new Error(body.message || body.error || `Login failed (${res.status})`)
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

  const login = useCallback(async (values) => {
    const next = await authenticate(values)
    writeSession(next)
    setSession(next)
    return next
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      accessToken: session?.access_token || null,
      isAuthenticated: Boolean(session?.access_token || session?.token),
      login,
      logout,
    }),
    [session, login, logout],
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
