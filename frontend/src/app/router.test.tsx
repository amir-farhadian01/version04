// @vitest-environment jsdom
import { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAuthStore } from '../store/authStore.js'
import { router } from './router'

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') })) })
afterEach(() => { cleanup(); vi.unstubAllGlobals(); useAuthStore.setState({ token: null, user: null }) })

async function visit(path: string) {
  await router.navigate(path)
  render(<QueryClientProvider client={new QueryClient()}><Suspense fallback={null}><RouterProvider router={router} /></Suspense></QueryClientProvider>)
}
const here = () => router.state.location.pathname + router.state.location.search

it('keeps the link of the confirmation email through the sign-in', async () => {
  await visit('/verify-email?token=synthetic')
  await waitFor(() => expect(here()).toBe('/auth/login?next=%2Fverify-email%3Ftoken%3Dsynthetic'))
})

it('opens the confirmation page for somebody who is signed in', async () => {
  useAuthStore.setState({ token: 'synthetic', user: { id: 'u1', email: 'person@example.invalid', roles: ['customer'] } as never })
  await visit('/verify-email?token=synthetic')
  expect(await screen.findByText(/signed in as person@example\.invalid/)).toBeTruthy()
})

it('leads an old link of a service to its request form', async () => {
  await visit('/services/svc-1')
  await waitFor(() => expect(here()).toBe('/order/new?serviceId=svc-1'))
})
