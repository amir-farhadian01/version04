import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { signInPath } from '../lib/authRedirect.js'
import { useAuthStore } from '../store/authStore.js'

export function RequireAuth({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { token, user } = useAuthStore()
  const location = useLocation()
  if (!token) {
    return <Navigate to={signInPath(location)} replace />
  }
  if (roles) {
    const userRoles = Array.isArray(user?.roles)
      ? user.roles.filter((role): role is string => typeof role === 'string').map((role) => role.toLowerCase())
      : []
    if (!roles.some((role) => userRoles.includes(role.toLowerCase()))) {
      return <Navigate to="/" replace />
    }
  }
  return <>{children}</>
}
