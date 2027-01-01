import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { signInPath } from '../lib/authRedirect.js'
import { useMyWorkspaces } from '../services/myWorkspaces.js'
import { useAuthStore } from '../store/authStore.js'

/** `orBusiness`: also for somebody who belongs to a business, whatever their role. The server checks which one. */
export function RequireAuth({ children, roles, orBusiness }: { children: ReactNode; roles?: string[]; orBusiness?: boolean }) {
  const { token, user } = useAuthStore()
  const location = useLocation()
  if (!token) {
    return <Navigate to={signInPath(location)} replace />
  }
  if (roles && !(orBusiness && user?.companyId)) {
    const userRoles = Array.isArray(user?.roles)
      ? user.roles.filter((role): role is string => typeof role === 'string').map((role) => role.toLowerCase())
      : []
    if (!roles.some((role) => userRoles.includes(role.toLowerCase()))) {
      return orBusiness ? <RequireBusiness>{children}</RequireBusiness> : <Navigate to="/" replace />
    }
  }
  return <>{children}</>
}

/** Somebody who left the account's own business can still work in another one: ask for the list. */
function RequireBusiness({ children }: { children: ReactNode }) {
  const businesses = useMyWorkspaces()
  // A remembered empty list can be old (the person was just invited): wait for the fresh one.
  if (businesses.isLoading || (businesses.isFetching && !businesses.data?.length)) return null
  // A later reload that fails keeps the list that is already there, and the page with what was typed.
  if (businesses.isError && !businesses.data?.length) return <button type="button" onClick={() => void businesses.refetch()} className="m-6 min-h-11 font-bold text-nh-primary">Try again</button>
  return businesses.data?.length ? <>{children}</> : <Navigate to="/" replace />
}
