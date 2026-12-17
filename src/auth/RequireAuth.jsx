import { useAuth } from './AuthContext.jsx'

/**
 * Blocks every app page until the user has a valid login session.
 * Unauthenticated users only see the login screen.
 */
export default function RequireAuth({ children, fallback }) {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return fallback
  return children
}
