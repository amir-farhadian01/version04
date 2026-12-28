import { useState, useEffect, useRef } from 'react'
import { RotateCw } from 'lucide-react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../i18n'
import api from '../../lib/api'
import type { CancelledBy, TimeProposal } from '../../services/orders'
import { PanelPage, SMALL_BUTTON } from './panel/PanelPage'
import OpenRequests from './tabs/OpenRequests'
import PastRequests from './tabs/PastRequests'

/** An order of the business, as its cards show it. */
export interface BusinessOrder {
  id: string
  status: string
  service: string
  description: string | null
  customer: string | null
  avatarUrl: string | null
  /** In dollars. */
  budget: number | null
  price: number | null
  currency: string
  packageName: string | null
  scheduledAt: string | null
  scheduleFlexibility: string | null
  answerBefore: string | null
  /** Only the area until the customer has picked the business. */
  address: string | null
  /** `invited` can still be answered; `accepted` waits for the choice of the customer. */
  invitationStatus: 'invited' | 'accepted' | null
  timeProposal: TimeProposal | null
  staff: string | null
  cancelReason: string | null
  cancelledBy: CancelledBy | null
}

interface Person { displayName?: string | null; firstName?: string | null; lastName?: string | null; avatarUrl?: string | null }

interface ApiOrder {
  id: string
  status: string
  description?: string | null
  budget?: number | null
  scheduledAt?: string | null
  scheduleFlexibility?: string | null
  matchingExpiresAt?: string | null
  customer?: Person | null
  serviceCatalog?: { name?: string } | null
  address?: string | null
  invitationStatus?: 'invited' | 'accepted' | null
  cancelReason?: string | null
  cancelledBy?: CancelledBy | null
  timeProposal?: TimeProposal | null
  /** Set once the customer has picked the business. */
  matchedSummary?: { package?: { name?: string; finalPrice?: number; currency?: string } } | null
  assignedStaff?: Person | null
}

interface Answer { items: ApiOrder[]; total: number }

type TabId = 'open' | 'done' | 'off'

const TABS: { id: TabId; label: WordKey }[] = [
  { id: 'open', label: 'req.open' },
  { id: 'done', label: 'req.done' },
  { id: 'off', label: 'req.off' },
]

const STATUSES: Record<TabId, string[]> = {
  open: ['matching', 'matched', 'contracted', 'paid', 'in_progress'],
  done: ['completed', 'closed'],
  off: ['cancelled'],
}
const PAGE_SIZE = 50

const nameOf = (person?: Person | null) =>
  person?.displayName?.trim() || `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim() || null

const read = (order: ApiOrder): BusinessOrder => ({
  id: order.id,
  status: order.status,
  service: order.serviceCatalog?.name ?? '',
  description: order.description?.trim() || null,
  customer: nameOf(order.customer),
  avatarUrl: order.customer?.avatarUrl ?? null,
  budget: order.budget == null ? null : order.budget / 100,
  price: order.matchedSummary?.package?.finalPrice ?? null,
  currency: order.matchedSummary?.package?.currency ?? 'CAD',
  packageName: order.matchedSummary?.package?.name ?? null,
  scheduledAt: order.scheduledAt ?? null,
  scheduleFlexibility: order.scheduleFlexibility ?? null,
  answerBefore: order.matchingExpiresAt ?? null,
  address: order.address?.trim() || null,
  invitationStatus: order.invitationStatus ?? null,
  timeProposal: order.timeProposal ?? null,
  staff: nameOf(order.assignedStaff),
  cancelReason: order.cancelReason ?? null,
  cancelledBy: order.cancelledBy ?? null,
})

/** The requests that the app brought: to answer, to do, done and cancelled. */
export default function BusinessMessages() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { t } = useLanguage()
  /** The request that a notice opened: it is shown first. */
  const openedId = useSearchParams()[0].get('order')
  const [activeTab, setActiveTab] = useState<TabId>('open')
  const [orders, setOrders] = useState<BusinessOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const lastRequest = useRef(0)
  // An action can end after another tab was opened: it then loads what is shown now.
  const shown = useRef({ tab: activeTab, pages: 1 })

  /** Loads the pages from the start again, so that an order that moved is not missed. */
  const fetchOrders = async (pages = shown.current.pages) => {
    if (!workspaceId) return
    const request = ++lastRequest.current
    const { tab } = shown.current
    setLoading(true)
    setFailed(false)
    try {
      const items: ApiOrder[] = []
      let total = 0
      for (let page = 1; page <= pages; page += 1) {
        const res = await api.get<Answer>('/orders/provider/me', {
          params: { status: STATUSES[tab], page, pageSize: PAGE_SIZE },
        })
        items.push(...(res.data.items ?? []))
        total = res.data.total ?? 0
      }
      if (request !== lastRequest.current) return
      setOrders([...new Map(items.map((item) => [item.id, read(item)])).values()])
      setHasMore(total > pages * PAGE_SIZE)
      shown.current.pages = pages
    } catch {
      if (request === lastRequest.current) setFailed(true)
    } finally {
      if (request === lastRequest.current) setLoading(false)
    }
  }

  useEffect(() => {
    shown.current = { tab: activeTab, pages: 1 }
    void fetchOrders()
  }, [workspaceId, activeTab])

  const refresh = () => void fetchOrders()
  const inTab = orders.filter((order) => STATUSES[activeTab].includes(order.status))
    .sort((a, b) => Number(b.id === openedId) - Number(a.id === openedId))

  return (
    <PanelPage title={t('biz.requests')} back={`/business/${workspaceId}`}>
      <div className="mb-4 flex gap-2">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeTab === id}
            onClick={() => { if (id !== activeTab) { setActiveTab(id); setOrders([]); setHasMore(false) } }}
            className={`min-h-12 flex-1 cursor-pointer rounded-xl border-0 px-2 text-base font-bold ${activeTab === id ? 'bg-nh-primary text-white' : 'bg-nh-surface-elevated text-nh-text'}`}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {loading && orders.length === 0 && <p role="status" className="py-6 text-lg text-nh-text-secondary">{t('biz.loading')}</p>}
      {failed && (
        <div role="alert" className="py-4 text-lg text-nh-text">
          <p className="mb-3">{t('biz.failed')}</p>
          <button type="button" onClick={refresh} className={SMALL_BUTTON}>{t('biz.retry')}</button>
        </div>
      )}
      {!loading && !failed && inTab.length === 0 && (
        <div className="py-6 text-lg text-nh-text">
          <p className="font-bold">{t(activeTab === 'open' ? 'req.noOpen' : activeTab === 'done' ? 'req.noDone' : 'req.noOff')}</p>
          {activeTab === 'open' && <p className="mt-1 text-nh-text-secondary">{t('req.noOpenNote')}</p>}
        </div>
      )}

      {activeTab === 'open' ? <OpenRequests orders={inTab} openedId={openedId} onChanged={refresh} /> : <PastRequests orders={inTab} />}

      {!failed && (hasMore || !loading) && (
        <div className="mt-5 flex flex-wrap gap-2">
          {hasMore && <button type="button" disabled={loading} onClick={() => void fetchOrders(shown.current.pages + 1)} className={SMALL_BUTTON}>{t(loading ? 'biz.loading' : 'explore.more')}</button>}
          {!loading && <button type="button" onClick={refresh} className={SMALL_BUTTON}><RotateCw size={18} aria-hidden="true" />{t('req.refresh')}</button>}
        </div>
      )}
    </PanelPage>
  )
}
