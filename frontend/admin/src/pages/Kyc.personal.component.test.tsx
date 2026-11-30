// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import AdminKyc from './Kyc'

vi.mock('../lib/api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getApiError: (error: unknown, fallback: string): string =>
    error instanceof Error ? error.message : fallback,
}))

const apiModule = await import('../lib/api')
const mockedGet = apiModule.default.get as unknown as Mock
const mockedPost = apiModule.default.post as unknown as Mock

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const personalRow = (id: string, name: string, email: string) => ({
  id,
  status: 'pending',
  submittedAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  declaredLegalName: name,
  user: { id: `user-${id}`, email, displayName: name },
})

const personalDetail = (id: string, name: string, email: string) => ({
  ...personalRow(id, name, email),
  idDocumentType: 'national_id',
  idFrontUrl: null,
  idBackUrl: null,
  selfieUrl: null,
  declaredAddress: '10 Test St',
  reviewNote: null,
  reviewedAt: null,
  auditHistory: [],
})

const listResponse = (rows: unknown[]) => ({
  data: { page: 1, pageSize: 20, total: rows.length, rows },
})

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
})

describe('AdminKyc personal review modal (component regression)', () => {
  it('keeps the typed reason and pending-disabled controls after a server error, with dialog/label semantics', async () => {
    mockedGet.mockImplementation((url: string) => {
      if (url === '/admin/kyc/personal') {
        return Promise.resolve(listResponse([personalRow('sub-A', 'Alice A', 'a@example.com')]))
      }
      if (url === '/admin/kyc/personal/sub-A') {
        return Promise.resolve({ data: personalDetail('sub-A', 'Alice A', 'a@example.com') })
      }
      return Promise.reject(new Error(`unexpected GET ${url}`))
    })

    render(<AdminKyc />)
    await screen.findByText('a@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    const dialog = await screen.findByRole('dialog', { name: 'Personal identity review' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    // Label association proves the note control is reachable by its visible label.
    const note = screen.getByLabelText('Review Note')
    fireEvent.change(note, { target: { value: 'Declared name mismatch' } })

    const pendingPost = deferred<unknown>()
    mockedPost.mockReturnValueOnce(pendingPost.promise)
    const rejectButtons = screen.getAllByRole('button', { name: 'Reject' })
    expect(rejectButtons).toHaveLength(2) // decision selector + confirm
    fireEvent.click(rejectButtons[1])

    // While the review request is pending: textarea and named close are disabled.
    expect(screen.getByLabelText('Review Note')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Close personal review' })).toBeDisabled()

    pendingPost.reject(new Error('Injected server failure'))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Injected server failure')
    // Error must preserve the selected record and the typed note.
    expect(screen.getByLabelText('Review Note')).toHaveValue('Declared name mismatch')
    expect(screen.getByRole('dialog', { name: 'Personal identity review' })).toBeInTheDocument()
    expect(mockedPost).toHaveBeenCalledWith('/admin/kyc/personal/sub-A/review', {
      action: 'reject',
      note: 'Declared name mismatch',
    })
  })

  it('ignores a stale personal-detail response after close or a newer record open', async () => {
    const deferredA = deferred<{ data: unknown }>()
    const deferredB = deferred<{ data: unknown }>()
    mockedGet.mockImplementation((url: string) => {
      if (url === '/admin/kyc/personal') {
        return Promise.resolve(
          listResponse([
            personalRow('sub-A', 'Alice A', 'a@example.com'),
            personalRow('sub-B', 'Bob B', 'b@example.com'),
          ]),
        )
      }
      if (url === '/admin/kyc/personal/sub-A') return deferredA.promise
      if (url === '/admin/kyc/personal/sub-B') return deferredB.promise
      return Promise.reject(new Error(`unexpected GET ${url}`))
    })

    render(<AdminKyc />)
    await screen.findByText('b@example.com')

    // Open record A: detail GET pending.
    fireEvent.click(screen.getAllByRole('button', { name: 'Review' })[0])
    expect(await screen.findByRole('status')).toBeInTheDocument()

    // Close while the detail request is still pending; a late response must not reopen.
    const closeButton = screen.getByRole('button', { name: 'Close personal review' })
    expect(closeButton).toBeEnabled() // close is only disabled while a review POST is pending
    fireEvent.click(closeButton)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Open record B and resolve it.
    fireEvent.click(screen.getAllByRole('button', { name: 'Review' })[1])
    deferredB.resolve({ data: personalDetail('sub-B', 'Bob B', 'b@example.com') })
    const dialog = await screen.findByRole('dialog', { name: 'Personal identity review' })
    expect(await within(dialog).findByText('Bob B')).toBeInTheDocument()

    // Stale A response arrives late; it must not replace the selected record.
    deferredA.resolve({ data: personalDetail('sub-A', 'Alice A', 'a@example.com') })
    await waitFor(() => {
      const open = screen.getByRole('dialog', { name: 'Personal identity review' })
      expect(within(open).getByText('Bob B')).toBeInTheDocument()
      expect(within(open).queryByText('Alice A')).not.toBeInTheDocument()
    })
  })
})
