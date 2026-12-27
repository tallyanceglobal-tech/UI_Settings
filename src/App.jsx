import { AuthProvider, useAuth } from './auth/AuthContext.jsx'
import RequireAuth from './auth/RequireAuth.jsx'
import AppShell from './layout/AppShell.jsx'
import LoginPage from './pages/LoginPage.jsx'
import './App.css'

function AppRoutes() {
  const { isAuthenticated, contextReady, contextError, logout } = useAuth()

  return (
    <RequireAuth fallback={<LoginPage />}>
      {isAuthenticated && !contextReady ? (
        <div className="state">
          {contextError ? (
            <>
              <p>{contextError}</p>
              <button type="button" className="btn ghost" onClick={logout}>
                Back to sign in
              </button>
            </>
          ) : (
            'Loading workspace…'
          )}
        </div>
      ) : null}
      {isAuthenticated && contextReady ? <AppShell /> : null}
    </RequireAuth>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
