import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore.js'

export function RequireAuth({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { token, user } = useAuthStore()
  const location = useLocation()
  if (!token) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/auth/login?next=${next}`} replace />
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
