import { AuthProvider, useAuth } from './auth/AuthContext.jsx'
import RequireAuth from './auth/RequireAuth.jsx'
import AppShell from './layout/AppShell.jsx'
import LoginPage from './pages/LoginPage.jsx'
import './App.css'

function AppRoutes() {
  const { isAuthenticated } = useAuth()

  return (
    <RequireAuth fallback={<LoginPage />}>
      {isAuthenticated ? <AppShell /> : null}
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
