import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import api from '../../lib/api'
import { LANGUAGES, type Language } from '../../i18n'
import { en } from '../../i18n/en'
import { useAuthStore } from '../../store/authStore'
import { useRequestDraft } from '../../store/requestDraft'
import { useUiStore } from '../../store/uiStore'
import NewRequest from './NewRequest'

vi.mock('../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const Place = () => { const { pathname, search } = useLocation(); return <p>at {pathname + search}</p> }
const show = (path = '/request') => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/request" element={<NewRequest />} /><Route path="*" element={<Place />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
)
const write = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } })
const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' })

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  useUiStore.setState({ language: 'en' })
  useAuthStore.setState({ token: 'synthetic', user: null })
  useRequestDraft.getState().clear()
})
afterEach(() => { vi.resetAllMocks() })

it('sends a short sentence, a photo and an address, and says what comes next', async () => {
  vi.mocked(api.post).mockImplementation(async (url: string) => ({ data: url === '/upload' ? { url: '/uploads/a.jpg' } : { data: { id: 'o1' } } }))
  show('/request?job=plumber')
  expect(screen.getByRole('heading', { name: 'Plumber' })).toBeInTheDocument()
  write('The job', 'Tap leaks')
  fireEvent.change(screen.getByLabelText('Add a photo'), { target: { files: [photo('a.jpg')] } })
  write('Where?', ' 1 Yonge St, Richmond Hill ')
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  expect(await screen.findByText('We have your request')).toBeInTheDocument()
  expect(api.post).toHaveBeenLastCalledWith('/written-requests', { text: 'Tap leaks', job: 'plumber', photos: ['/uploads/a.jpg'], when: 'asap', scheduledAt: undefined, address: '1 Yonge St, Richmond Hill' })
  expect(screen.getByRole('link', { name: 'See my request' })).toHaveAttribute('href', '/orders/o1')
  expect(useRequestDraft.getState().text).toBe('')
})

it('says what is missing and sends nothing', () => {
  show()
  const send = screen.getByRole('button', { name: 'Send request' })
  fireEvent.click(send)
  expect(screen.getByRole('alert')).toHaveTextContent('Write a few words about the job.')
  write('The job', 'Tap leaks')
  fireEvent.click(screen.getByRole('button', { name: 'Choose a time' }))
  write('Day and time', '2020-01-01T10:00')
  fireEvent.click(send)
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a time in the future.')
  fireEvent.click(screen.getByRole('button', { name: 'This week' }))
  fireEvent.click(send)
  expect(screen.getByRole('alert')).toHaveTextContent('Write the address or postal code.')
  expect(api.post).not.toHaveBeenCalled()
})

it('lets a visitor write first, sign in, and come back to what was written', async () => {
  useAuthStore.setState({ token: null })
  const { unmount } = show('/request?job=car')
  write('The job', 'Brakes squeak')
  write('Where?', 'L4C 1A1')
  fireEvent.click(screen.getByRole('button', { name: 'Sign in and send' }))
  expect(await screen.findByText('at /auth/login?next=%2Frequest%3Fjob%3Dcar')).toBeInTheDocument()
  unmount()
  show('/request?job=car')
  expect(screen.getByLabelText('The job')).toHaveValue('Brakes squeak')
})

it('keeps everything after a failure and does not send a photo twice', async () => {
  let tries = 0
  vi.mocked(api.post).mockImplementation(async (url: string) => {
    if (url === '/upload') return { data: { url: '/uploads/a.jpg' } }
    tries += 1
    if (tries === 1) throw new Error('offline')
    return { data: { data: { id: 'o1' } } }
  })
  show()
  write('The job', 'Tap leaks')
  write('Where?', 'L4C 1A1')
  fireEvent.change(screen.getByLabelText('Add a photo'), { target: { files: [photo('a.jpg')] } })
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  expect(await screen.findByText('Your request was not sent. Try again.')).toBeInTheDocument()
  expect(screen.getByLabelText('The job')).toHaveValue('Tap leaks')
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  expect(await screen.findByText('We have your request')).toBeInTheDocument()
  expect(vi.mocked(api.post).mock.calls.filter(([url]) => url === '/upload')).toHaveLength(1)
})

it('takes four photos at most, and one can be removed', () => {
  show()
  fireEvent.change(screen.getByLabelText('Add a photo'), { target: { files: ['a', 'b', 'c', 'd', 'e'].map(photo) } })
  expect(screen.getAllByRole('button', { name: /Remove photo/ })).toHaveLength(4)
  expect(screen.queryByLabelText('Add a photo')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }))
  expect(screen.getByLabelText('Add a photo')).toBeInTheDocument()
})

it.each((Object.keys(LANGUAGES) as Language[]).filter((language) => language !== 'en'))('has no English left in %s', (language) => {
  useUiStore.setState({ language })
  const { container } = show()
  const english = new Set(Object.values(en))
  const texts = [...container.querySelectorAll('*')].flatMap((node) => [node.getAttribute('placeholder'), node.getAttribute('aria-label'), node.children.length === 0 ? node.textContent : null])
  expect(texts.filter((words) => words && english.has(words))).toEqual([])
  expect(container.querySelector('form')).toHaveAttribute('dir', LANGUAGES[language].dir)
})

it('does not show what one person wrote to the next one on the same device', () => {
  const person = (id: string) => useAuthStore.setState({ user: { id } as never })
  person('first')
  const { unmount } = show()
  write('The job', 'Tap leaks')
  unmount()
  person('second')
  show()
  expect(screen.getByLabelText('The job')).toHaveValue('')
})
