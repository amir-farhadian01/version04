import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { authPagePath, resolveRedirect } from '../../lib/authRedirect.js'
import { useAuthStore } from '../../store/authStore.js'
import { AuthLayout } from './AuthLayout.js'

function Place() {
  const { pathname, search } = useLocation()
  return <p>{pathname + search}</p>
}

function open(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route element={<AuthLayout />}><Route path="/auth/*" element={<Place />} /></Route>
    <Route path="*" element={<Place />} />
  </Routes></MemoryRouter>)
}
const signIn = () => useAuthStore.setState({
  token: 't', user: { id: 'u', email: 'u@example.test', firstName: 'U', lastName: '', roles: ['customer'] },
})

afterEach(() => { cleanup(); useAuthStore.setState({ token: null, user: null }) })

it.each([
  ['/auth/login?next=%2Fapp%2Forders%3Ftab%3Dopen', '/app/orders?tab=open'],
  ['/auth/login?returnTo=/order/new', '/order/new'],
  ['/auth/login', '/app/home'],
  ['/auth/login?next=//evil.test', '/app/home'],
])('sends a signed-in person from %s to %s', (from, to) => {
  signIn()
  open(from)
  expect(screen.getByText(to)).toBeInTheDocument()
})

it('leaves the pages open for guests and the reset page for everybody', () => {
  open('/auth/register')
  expect(screen.getByText('/auth/register')).toBeInTheDocument()
  cleanup()
  signIn()
  open('/auth/reset-password?token=x')
  expect(screen.getByText('/auth/reset-password?token=x')).toBeInTheDocument()
})

it('carries the page to come back to along to the other sign-in pages', () => {
  expect(authPagePath('register', '/orders/1?tab=chat')).toBe('/auth/register?next=%2Forders%2F1%3Ftab%3Dchat')
  expect(authPagePath('login', null)).toBe('/auth/login')
})

it('takes staff to their workspace', () => {
  expect(resolveRedirect(['staff'], 'c1')).toBe('/business/c1')
})
