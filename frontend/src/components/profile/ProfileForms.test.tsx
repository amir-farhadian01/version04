import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import api from '../../lib/api.js'
import { ChangePasswordDialog } from './ChangePasswordDialog.js'
import { EditProfileDialog } from './EditProfileDialog.js'
import { SignOutOthersDialog } from './SignOutOthersDialog.js'

vi.mock('../../lib/api.js', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() } }))

const put = vi.mocked(api.put)
const patch = vi.mocked(api.patch)
const get = vi.mocked(api.get)
const user = { id: 'u1', email: 'sam@example.test', firstName: 'Sam', lastName: 'Lee', username: 'sam', phone: null, roles: ['customer'] }
const serverError = (error: string, code?: string) => Object.assign(new Error('Request failed'), { response: { data: { error, code } } })
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

function openEdit() {
  const calls = { onClose: vi.fn(), onSaved: vi.fn(), refreshUser: vi.fn().mockResolvedValue(undefined) }
  render(<EditProfileDialog user={user} displayName="Sam Lee" returnFocusRef={createRef()} {...calls} />)
  return calls
}

beforeEach(() => {
  put.mockResolvedValue({ data: {} })
  patch.mockResolvedValue({ data: {} })
  get.mockResolvedValue({ data: { available: true, normalized: 'samira' } })
})
afterEach(() => { cleanup(); vi.resetAllMocks() })

it('sends only the detail that changed', async () => {
  const calls = openEdit()
  type('Phone (optional)', '416 555 0100')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.onSaved).toHaveBeenCalled())
  expect(put.mock.calls).toEqual([['/auth/me/phone', { phone: '416 555 0100' }]])
  expect(patch).not.toHaveBeenCalled()
  expect(calls.refreshUser).toHaveBeenCalledTimes(1)
})

it('sends nothing when nothing changed', () => {
  const calls = openEdit()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(calls.onClose).toHaveBeenCalled()
  expect(put).not.toHaveBeenCalled()
})

it('stays open with the reason at the field, and does not send the saved part twice', async () => {
  const calls = openEdit()
  put.mockImplementation(async (url) => {
    if (url === '/auth/me/email') throw serverError('Email already in use')
    return { data: {} }
  })
  type('Name', 'Samira Lee')
  type('Email', 'taken@example.test')
  type('Your password', 'my-pass-1')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Email already in use')).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toHaveValue('taken@example.test')
  expect(calls.onSaved).not.toHaveBeenCalled()
  put.mockClear()
  put.mockResolvedValue({ data: {} })
  type('Email', 'free@example.test')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.onSaved).toHaveBeenCalled())
  expect(put.mock.calls).toEqual([['/auth/me/email', { email: 'free@example.test', currentPassword: 'my-pass-1' }]])
})

it('asks for the password only when the email changes, and says when it is wrong', async () => {
  openEdit()
  expect(screen.queryByLabelText('Your password')).toBeNull()
  type('Email', 'new@example.test')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Enter your password to change the email.')).toBeInTheDocument()
  expect(put).not.toHaveBeenCalled()
  put.mockRejectedValue(serverError('Current password is incorrect', 'WRONG_PASSWORD'))
  type('Your password', 'wrong')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('This is not your password, so the email is not changed.')).toBeInTheDocument()
})

it('checks only a new username and tells a wrong one from a taken one', async () => {
  openEdit()
  await new Promise((done) => setTimeout(done, 600))
  expect(get).not.toHaveBeenCalled()
  type('Username', 'samira')
  expect(await screen.findByText('This username is free.')).toBeInTheDocument()
  get.mockResolvedValue({ data: { available: false, error: 'Invalid username format.' } })
  type('Username', 'a')
  expect(await screen.findByText('Use 3 to 30 letters, numbers or dashes.')).toBeInTheDocument()
  get.mockResolvedValue({ data: { available: false, suggestion: 'sara-1a2b' } })
  type('Username', 'sara')
  expect(await screen.findByText('This username is taken. Try sara-1a2b.')).toBeInTheDocument()
})

it('changes the password only with matching new passwords and names a wrong current one', async () => {
  const changePassword = vi.fn().mockRejectedValueOnce(serverError('Current password is incorrect', 'WRONG_PASSWORD')).mockResolvedValue(undefined)
  const onSaved = vi.fn()
  render(<ChangePasswordDialog changePassword={changePassword} onClose={vi.fn()} onSaved={onSaved} returnFocusRef={createRef()} />)
  const save = screen.getByRole('button', { name: 'Change password' })
  type('Current password', 'old-one')
  type('New password', 'long-enough-1')
  type('Confirm new password', 'something-else')
  expect(save).toBeDisabled()
  type('Confirm new password', 'long-enough-1')
  fireEvent.click(save)
  expect(await screen.findByText('This is not your current password.')).toBeInTheDocument()
  expect(onSaved).not.toHaveBeenCalled()
  type('Current password', 'right-one')
  fireEvent.click(save)
  await waitFor(() => expect(onSaved).toHaveBeenCalled())
  expect(changePassword).toHaveBeenLastCalledWith('right-one', 'long-enough-1')
})

it('signs out the other devices, and says so when that failed', async () => {
  const onDone = vi.fn()
  vi.mocked(api.post).mockRejectedValueOnce(serverError('Something went wrong. Please try again.')).mockResolvedValue({ data: {} })
  render(<SignOutOthersDialog onClose={vi.fn()} onDone={onDone} returnFocusRef={createRef()} />)
  const button = screen.getByRole('button', { name: 'Sign out other devices' })
  fireEvent.click(button)
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
  expect(onDone).not.toHaveBeenCalled()
  fireEvent.click(button)
  await waitFor(() => expect(onDone).toHaveBeenCalled())
  expect(vi.mocked(api.post)).toHaveBeenCalledWith('/auth/logout-others')
})
