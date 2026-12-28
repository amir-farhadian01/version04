import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const store = vi.hoisted(() => ({
  login: vi.fn(),
  socialLogin: vi.fn(),
  user: { roles: ['customer'], companyId: null } as { roles: string[]; companyId: string | null } | null,
}))
const providers = vi.hoisted(() => ({ value: null as unknown }))
const post = vi.hoisted(() => vi.fn())

vi.mock('../../store/authStore.js', () => {
  const useAuthStore = (select: (state: typeof store) => unknown) => select(store)
  useAuthStore.getState = () => store
  return { useAuthStore }
})
vi.mock('../../lib/api.js', () => ({ default: { post } }))
vi.mock('../../services/authProviders.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/authProviders.js')>()
  return {
    ...actual,
    fetchAuthProviders: () => Promise.resolve(providers.value),
    requestGoogleAccessToken: vi.fn().mockResolvedValue('google-access-token'),
  }
})

import { useUiStore } from '../../store/uiStore.js'
import { LANGUAGES, type Language } from '../../i18n'
import Login from './Login.js'
import ResetPassword from './ResetPassword.js'
import ForgotPassword from './ForgotPassword.js'

const ON = {
  email: { enabled: true },
  google: { enabled: true, clientId: 'web-client' },
  apple: { enabled: false, clientId: null, redirectUri: null },
}

function renderAt(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/auth/login" element={<Login />} />
    <Route path="/auth/forgot-password" element={<ForgotPassword />} />
    <Route path="/auth/reset-password" element={<ResetPassword />} />
    <Route path="/app/home" element={<h1>Customer home</h1>} />
    <Route path="/app/orders" element={<h1>My orders</h1>} />
  </Routes></MemoryRouter>)
}

beforeEach(() => { providers.value = ON })
afterEach(() => { cleanup(); vi.clearAllMocks(); useUiStore.setState({ language: null }) })

it('signs in with email and password and opens the role home', async () => {
  store.login.mockResolvedValue(undefined)
  renderAt('/auth/login')
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' sara@example.test ' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-pass' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('heading', { name: 'Customer home' })).toBeTruthy()
  expect(store.login).toHaveBeenCalledWith({ email: 'sara@example.test', password: 'secret-pass' })
})

it('returns to a safe ?next path after sign-in', async () => {
  store.login.mockResolvedValue(undefined)
  renderAt('/auth/login?next=/app/orders')
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@example.test' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-pass' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('heading', { name: 'My orders' })).toBeTruthy()
})

it('shows the server error and keeps what was typed', async () => {
  store.login.mockRejectedValue({ response: { data: { error: 'From the server', code: 'INVALID_CREDENTIALS' } } })
  renderAt('/auth/login')
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@example.test' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-pass' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
  expect(screen.getByLabelText('Email')).toHaveValue('sara@example.test')
})

it('lets people reveal the password they typed', () => {
  renderAt('/auth/login')
  const field = screen.getByLabelText('Password')
  expect(field).toHaveAttribute('type', 'password')
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
  expect(field).toHaveAttribute('type', 'text')
})

it('signs in with Google through the server', async () => {
  store.socialLogin.mockResolvedValue({ needsOnboarding: false })
  renderAt('/auth/login')
  fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }))
  expect(await screen.findByRole('heading', { name: 'Customer home' })).toBeTruthy()
  expect(store.socialLogin).toHaveBeenCalledWith('google', { accessToken: 'google-access-token' })
})

it('only offers the providers the server has set up', async () => {
  vi.stubEnv('DEV', false)
  renderAt('/auth/login')
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: 'Continue with Apple' })).toBeNull()
  vi.unstubAllEnvs()
})

it('sends a reset link and confirms without revealing whether the account exists', async () => {
  post.mockResolvedValue({ data: { success: true } })
  renderAt('/auth/forgot-password')
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@example.test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
  expect(await screen.findByRole('status')).toHaveTextContent('If an account exists for sara@example.test')
  expect(post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'sara@example.test' })
})

it('requires matching passwords before resetting', async () => {
  post.mockResolvedValue({ data: { success: true } })
  renderAt('/auth/reset-password?token=abc')
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'new-password-1' } })
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'new-password-2' } })
  expect(screen.getByText('Passwords don’t match.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Update password' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'new-password-1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }))
  await waitFor(() => expect(post).toHaveBeenCalledWith('/auth/reset-password', { token: 'abc', newPassword: 'new-password-1' }))
})

it.each(Object.keys(LANGUAGES) as Language[])('speaks %s, also when the server refuses, and in its direction', async (language) => {
  useUiStore.setState({ language })
  const { words, dir } = LANGUAGES[language]
  store.login.mockRejectedValue({ response: { data: { error: 'From the server', code: 'INVALID_CREDENTIALS' } } })
  renderAt('/auth/login')
  expect(screen.getByRole('heading', { level: 1 }).closest('[dir]')).toHaveAttribute('dir', dir)
  fireEvent.change(screen.getByLabelText(words['auth.email']), { target: { value: 'sara@example.test' } })
  fireEvent.change(screen.getByLabelText(words['auth.password']), { target: { value: 'wrong-pass' } })
  fireEvent.click(screen.getByRole('button', { name: words['nav.signIn'] }))
  expect(await screen.findByRole('alert')).toHaveTextContent(words['auth.wrong'])
  expect(screen.getByRole('link', { name: words['auth.createLink'] })).toHaveAttribute('href', '/auth/register')
  // A message that is already there follows a change of language.
  const other = language === 'fr' ? 'hi' : 'fr'
  fireEvent.change(screen.getByLabelText(words['nav.language']), { target: { value: other } })
  expect(screen.getByRole('alert')).toHaveTextContent(LANGUAGES[other].words['auth.wrong'])
})

it('changes the language on the page itself', () => {
  renderAt('/auth/login')
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'fa' } })
  expect(screen.getByRole('heading', { name: LANGUAGES.fa.words['auth.loginTitle'] })).toBeTruthy()
})

it.each([
  ['ACCOUNT_SUSPENDED', /suspended/], ['RATE_LIMIT_EXCEEDED', /Too many tries/], ['PASSWORD_ACCOUNT_EXISTS', /with your password/],
  ['TOKEN_EXPIRED', /invalid or has expired/], ['EMAIL_NOT_CONFIGURED', /unavailable right now/], ['constructor', /Sign-in failed/], [undefined, /Sign-in failed/],
])('has its own words for the answer %s, and never shows the text of the server', async (code, text) => {
  store.login.mockRejectedValue({ response: { data: { error: 'From the server', code } } })
  renderAt('/auth/login')
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@example.test' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'some-pass' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
})
