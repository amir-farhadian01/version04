import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SimpleLayout } from '../../../components/layout/SimpleLayout'
import { LANGUAGES, neighbourhoodTime, speak, typedTime, type Language } from '../../../i18n'
import { en } from '../../../i18n/en'
import { useAuthStore } from '../../../store/authStore.js'
import { useUiStore } from '../../../store/uiStore.js'
import CustomerDashboard from '../../customer/Dashboard'
import OrderDetail from '../OrderDetail.js'
import OrderWizard from '../OrderWizard.js'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../../lib/api.js', () => ({ default: { get, post } }))

const order = {
  id: 'order-abc123', customerId: 'customer-1', viewerSide: 'customer', status: 'contracted', serviceCatalog: { name: 'XX' }, description: 'XX', address: 'XX',
  scheduledAt: '2036-01-08T17:00:00.000Z', scheduleFlexibility: 'specific', budget: 5000, budgetMin: null, budgetMax: null, schemaSnapshot: null, payment: null,
  matchedPackageId: 'p', matchedWorkspaceId: 'w', createdAt: '2026-12-01T17:00:00.000Z', urgency: 'standard', timeProposal: null, rebookedFrom: null,
  matchedSummary: { workspace: { name: 'XX' }, provider: { displayName: 'XX' }, package: { name: 'XX', finalPrice: 79, currency: 'CAD' } },
}
const version = { id: 'v', versionNumber: 1, status: 'sent', title: 'XX', termsMarkdown: 'XX', policiesMarkdown: 'XX', scopeSummary: 'XX', amount: 79, currency: 'CAD', createdAt: order.createdAt }
const rebooking = {
  originalOrderId: 'o', serviceCatalogId: 's', serviceName: 'XX', description: 'X'.repeat(30), address: 'X'.repeat(10), answers: {}, photos: [],
  business: { name: 'XX', askedFirst: true, package: { name: 'XX', price: 79, currency: 'CAD' } }, lowestPrice: null,
}

let shown: object
beforeEach(() => {
  // A phone far from the neighbourhood.
  vi.stubEnv('TZ', 'Asia/Tehran')
  shown = order
  useAuthStore.setState({ token: 'test-token', user: { id: 'customer-1' } } as never)
  post.mockRejectedValue({ response: { status: 409, data: { code: 'ORDER_CHANGED', error: 'Text of the server.' } } })
  get.mockImplementation(async (url: string) => {
    if (url.endsWith('/rebooking')) return { data: rebooking }
    if (url.endsWith('/schema')) return { data: { schema: { fields: [{ id: 'q', label: 'XX', type: 'select', required: true, options: [{ value: 'a', label: 'XX' }] }] } } }
    if (url.includes('contract')) return { data: { contract: null, versions: [version], events: [{ id: 'e', actionType: 'provider_sent', actorRole: 'provider', createdAt: order.createdAt, note: null }] } }
    if (url === `/orders/${order.id}`) return { data: shown }
    return { data: { data: [shown], items: [shown], orders: [shown], total: 1 } }
  })
})
afterEach(() => { vi.unstubAllEnvs(); useUiStore.setState({ language: undefined } as never) })

function open(language: Language, path: string) {
  useUiStore.setState({ language })
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<SimpleLayout />}>
            <Route path="/order/new" element={<OrderWizard />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
          </Route>
          <Route path="/list" element={<CustomerDashboard />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  ).container
}

/** Words that the page still shows, or reads out, in English. */
function english(page: HTMLElement, language: Language): string[] {
  const words = LANGUAGES[language].words
  const texts = [...page.querySelectorAll('*')].flatMap((node) => [
    ...[...node.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE).map((child) => child.textContent ?? ''),
    node.getAttribute('aria-label') ?? '', node.getAttribute('placeholder') ?? '',
  ])
  const pattern = (word: string) => new RegExp(`^${word.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.*')}$`)
  const own = Object.values(words).map(pattern)
  const inEnglish = Object.values(en).map(pattern)
  const names = Object.values(LANGUAGES).map(({ name }) => name)
  const isEnglish = (text: string) => language === 'fr'
    ? /\b(the|your|with|select|not|by|from|for|again|until|waiting|send|time)\b/i.test(text) || inEnglish.some((word) => word.test(text))
    : /[A-Za-z]{3,}/.test(text)
  return texts.map((text) => text.replace(/X{2,}|ABC123|order-abc123/g, '').trim())
    // What stays is written so everywhere: names of the languages and the example address.
    .filter((text) => text && !names.includes(text) && !text.includes('Main St') && isEnglish(text) && !own.some((word) => word.test(text)))
}

const others = (Object.keys(LANGUAGES) as Language[]).filter((language) => language !== 'en')

it.each(others)('the page of an order speaks %s', async (language) => {
  const { words, dir } = LANGUAGES[language]
  const page = open(language, `/orders/${order.id}`)
  expect(await screen.findByText(words['order.confirmed'])).toBeInTheDocument()
  expect(page.querySelector('[dir]')).toHaveAttribute('dir', dir)
  expect(english(page, language)).toEqual([])

  fireEvent.click(screen.getByRole('button', { name: words['order.tPropose'] }))
  fireEvent.click(screen.getByRole('button', { name: words['order.off1'] }))
  fireEvent.click(screen.getByRole('button', { name: words['order.offConfirm'] }))
  expect(screen.getByText(words['order.offShort'])).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText(words['order.offWhy']), { target: { value: 'XXXXXX' } })
  fireEvent.click(screen.getByRole('button', { name: words['order.offConfirm'] }))
  // The answer of the server is English; the page has its own words for it.
  expect(await screen.findByText(words['order.changed'])).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: words['order.tabContract'] }))
  expect(await screen.findByRole('button', { name: words['order.approve'] })).toBeInTheDocument()
  expect(english(page, language)).toEqual([])
})

it.each(others)('the list of orders speaks %s', async (language) => {
  shown = { ...order, status: 'matched', payment: { amount: 7900, status: 'CAPTURED', escrowReleaseAt: order.scheduledAt } }
  const page = open(language, '/list')
  expect(await screen.findByText(LANGUAGES[language].words['booking.answer'])).toBeInTheDocument()
  expect(english(page, language)).toEqual([])
})

it.each(others)('the form speaks %s, and its time is that of the neighbourhood', async (language) => {
  const { words } = LANGUAGES[language]
  const page = open(language, '/order/new?rebook=o')
  const next = () => fireEvent.click(screen.getByRole('button', { name: words['order.continue'] }))
  const question = await screen.findByRole('combobox', { name: /XX/ })
  next()
  expect(screen.getByText(words['order.needed'].replace('{name}', 'XX'))).toBeInTheDocument()
  expect(english(page, language)).toEqual([])
  fireEvent.change(question, { target: { value: 'a' } })
  next()
  next()
  expect(screen.getByText(words['order.lNoTime'])).toBeInTheDocument()
  const time = screen.getByLabelText(new RegExp(words['order.lTime']))
  fireEvent.change(time, { target: { value: '2020-01-08T12:00' } })
  next()
  expect(screen.getByText(words['request.timePast'])).toBeInTheDocument()
  expect(english(page, language)).toEqual([])
  fireEvent.change(time, { target: { value: '2036-01-08T12:00' } })
  next()
  expect(screen.getByText(speak(language).bookingTime('2036-01-08T17:00:00.000Z'))).toBeInTheDocument()
  // Back at the time, the choice is still there.
  fireEvent.click(screen.getAllByRole('button', { name: words['order.back'] }).slice(-1)[0])
  expect(screen.getByLabelText(new RegExp(words['order.lTime']))).toHaveValue('2036-01-08T12:00')
  next()
  fireEvent.click(screen.getByRole('button', { name: words['order.send'] }))
  expect(await screen.findByText(words['order.changed'])).toBeInTheDocument()
  expect(english(page, language)).toEqual([])
})

it('gives back the time that was typed', () => {
  expect(typedTime(neighbourhoodTime('2036-01-08T12:00'))).toBe('2036-01-08T12:00')
  expect(typedTime(neighbourhoodTime('2036-07-08T00:30'))).toBe('2036-07-08T00:30')
})
