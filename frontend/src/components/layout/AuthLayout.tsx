import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore.js'
import { resolveRedirect, returnPath } from '../../lib/authRedirect.js'

/** Full-screen wrapper for sign-in pages; signed-in visitors skip straight to the app. */
export function AuthLayout() {
  const token = useAuthStore((state) => state.token)
  const user = useAuthStore((state) => state.user)
  const { pathname, search, state } = useLocation()
  if (token && user && !pathname.startsWith('/auth/reset-password')) {
    return <Navigate to={returnPath(search, state) ?? resolveRedirect(user.roles, user.companyId)} replace />
  }
  return <Outlet />
}
