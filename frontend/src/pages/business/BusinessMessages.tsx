import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../../lib/api'
import type { CancelledBy, TimeProposal } from '../../services/orders'
import { BottomNav, NavIcons } from '../../components/ui/phone/BottomNav'
import ActiveOffersTab from './tabs/ActiveOffersTab'
import OffersHistoryTab from './tabs/OffersHistoryTab'
import CompletedOrdersTab from './tabs/CompletedOrdersTab'

interface ProviderOrder {
  id: string
  title: string
  description: string | null
  status: string
  phase: string
  budget: number | null
  scheduledAt: string | null
  matchingExpiresAt: string | null
  createdAt: string
  updatedAt: string
  customerName: string
  customerAvatarUrl: string | null
  serviceName: string
  packageName: string | null
  packagePrice: number | null
  packageCurrency: string | null
  workspaceName: string | null
  scheduleFlexibility: string | null
  address: string | null
  invitationStatus: 'invited' | 'accepted' | null
  staffName: string | null
  staffAvatarUrl: string | null
  amount: number
  commission: number | null
  paymentRef: string | null
  completedAt: string | null
  workspaceId: string
  declineReason: string | null
  cancelReason: string | null
  cancelledBy: CancelledBy | null
  declinedAt: string | null
  matchedAt: string | null
  timeProposal: TimeProposal | null
}

interface CompletedOrder {
  id: string
  title: string
  clientName: string
  clientAvatarUrl: string | null
  packageName: string | null
  staffName: string | null
  amount: number
  commission: number | null
  paymentRef: string | null
  completedAt: string
  status: string
}

interface ApiOrderItem {
  id: string
  title?: string
  description?: string
  status: string
  phase: string
  budget?: number
  scheduledAt?: string
  matchingExpiresAt?: string
  createdAt: string
  updatedAt: string
  completedAt?: string
  matchedWorkspaceId?: string
  customer?: {
    displayName?: string
    firstName?: string
    lastName?: string
    avatarUrl?: string
  }
  serviceCatalog?: {
    name?: string
  }
  scheduleFlexibility?: string
  /** Only the area until the customer has picked the business. */
  address?: string | null
  /** `invited` can still be answered; `accepted` waits for the choice of the customer. */
  invitationStatus?: 'invited' | 'accepted' | null
  cancelReason?: string | null
  cancelledBy?: CancelledBy | null
  timeProposal?: TimeProposal | null
  /** Set once the customer has picked the business. */
  matchedSummary?: {
    workspace?: { id?: string; name?: string }
    package?: { name?: string; finalPrice?: number; currency?: string }
  } | null
  assignedStaff?: {
    displayName?: string
    firstName?: string
    lastName?: string
    avatarUrl?: string
  }
  payment?: {
    id?: string
    amount?: number
  }
}

interface ProviderOrdersResponse {
  items: ApiOrderItem[]
  total: number
  page: number
  pageSize: number
}

const TABS = [
  { id: 'active', label: 'Active' },
  { id: 'history', label: 'History' },
  { id: 'completed', label: 'Completed' },
] as const

type TabId = (typeof TABS)[number]['id']

const STATUSES: Record<TabId, string[]> = {
  active: ['matching', 'matched', 'contracted', 'paid', 'in_progress'],
  history: ['cancelled'],
  completed: ['completed', 'closed'],
}
const PAGE_SIZE = 50

function mapApiOrder(item: ApiOrderItem, fallbackWorkspaceId: string): ProviderOrder {
  const customer = item.customer ?? {}
  const serviceCatalog = item.serviceCatalog ?? {}
  const matchedPackage = item.matchedSummary?.package ?? {}
  const assignedStaff = item.assignedStaff ?? {}
  const matchedWorkspace = item.matchedSummary?.workspace ?? {}
  const payment = item.payment ?? {}

  const customerName =
    (customer.displayName?.trim()) ||
    `${customer.firstName ?? ''} ${customer.lastName ?? ''}`.trim() ||
    'Customer'

  const staffName =
    (assignedStaff.displayName?.trim()) ||
    `${assignedStaff.firstName ?? ''} ${assignedStaff.lastName ?? ''}`.trim() ||
    null

  return {
    id: item.id,
    title: item.title ?? serviceCatalog.name ?? 'Untitled',
    description: item.description ?? null,
    status: item.status,
    phase: item.phase,
    budget: item.budget ?? null,
    scheduledAt: item.scheduledAt ?? null,
    matchingExpiresAt: item.matchingExpiresAt ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    customerName,
    customerAvatarUrl: customer.avatarUrl ?? null,
    serviceName: serviceCatalog.name ?? 'Unknown Service',
    packageName: matchedPackage.name ?? null,
    packagePrice: matchedPackage.finalPrice ?? null,
    packageCurrency: matchedPackage.currency ?? null,
    workspaceName: matchedWorkspace.name ?? null,
    scheduleFlexibility: item.scheduleFlexibility ?? null,
    address: item.address?.trim() || null,
    invitationStatus: item.invitationStatus ?? null,
    staffName,
    staffAvatarUrl: assignedStaff.avatarUrl ?? null,
    // Payments are stored in cents, package prices in dollars.
    amount: payment.amount ?? Math.round((matchedPackage.finalPrice ?? 0) * 100),
    commission: null,
    paymentRef: payment.id ?? null,
    completedAt: item.completedAt ?? null,
    workspaceId: item.matchedWorkspaceId ?? matchedWorkspace.id ?? fallbackWorkspaceId,
    declineReason: null,
    cancelReason: item.cancelReason ?? null,
    cancelledBy: item.cancelledBy ?? null,
    declinedAt: null,
    matchedAt: null,
    timeProposal: item.timeProposal ?? null,
  }
}

function toCompletedOrder(o: ProviderOrder): CompletedOrder {
  return {
    id: o.id,
    title: o.title,
    clientName: o.customerName,
    clientAvatarUrl: o.customerAvatarUrl,
    packageName: o.packageName,
    staffName: o.staffName,
    amount: o.amount,
    commission: o.commission,
    paymentRef: o.paymentRef,
    completedAt: o.completedAt ?? o.updatedAt,
    status: o.status,
  }
}

export default function BusinessMessages() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const navigate = useNavigate()
  /** The request that a notice opened: it is shown first. */
  const openedId = useSearchParams()[0].get('order')
  const [activeTab, setActiveTab] = useState<TabId>('active')
  const [orders, setOrders] = useState<ProviderOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
    setError(null)
    try {
      const items: ApiOrderItem[] = []
      let total = 0
      for (let page = 1; page <= pages; page += 1) {
        const res = await api.get<ProviderOrdersResponse>('/orders/provider/me', {
          params: { status: STATUSES[tab], page, pageSize: PAGE_SIZE },
        })
        items.push(...(res.data.items ?? []))
        total = res.data.total ?? 0
      }
      if (request !== lastRequest.current) return
      setOrders([...new Map(items.map((item) => [item.id, mapApiOrder(item, workspaceId)])).values()])
      setHasMore(total > pages * PAGE_SIZE)
      shown.current.pages = pages
    } catch (err: unknown) {
      if (request !== lastRequest.current) return
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to load orders'
      setError(msg)
    } finally {
      if (request === lastRequest.current) setLoading(false)
    }
  }

  useEffect(() => {
    shown.current = { tab: activeTab, pages: 1 }
    fetchOrders()
  }, [workspaceId, activeTab])

  const refresh = () => fetchOrders()
  const inTab = orders.filter((order) => STATUSES[activeTab].includes(order.status))
    .sort((a, b) => Number(b.id === openedId) - Number(a.id === openedId))

  const renderTabContent = () => {
    switch (activeTab) {
      case 'active':
        return (
          <ActiveOffersTab
            openedId={openedId}
            offers={inTab}
            loading={loading}
            error={error}
            onRefresh={refresh}
          />
        )
      case 'history':
        return (
          <OffersHistoryTab
            offers={inTab}
            loading={loading && orders.length === 0}
            error={error}
          />
        )
      case 'completed':
        return (
          <CompletedOrdersTab
            orders={inTab.map(toCompletedOrder)}
            loading={loading && orders.length === 0}
            error={error}
          />
        )
    }
  }

  return (
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      {/* Header */}
      <div style={{ background: 'var(--bg)', padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div onClick={() => navigate(`/business/${workspaceId}`)} style={{ cursor: 'pointer' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--text)">
              <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>
              Messages
            </div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>
              Offers, Orders & Jobs
            </div>
          </div>
          <div onClick={refresh} style={{ cursor: 'pointer', padding: 4 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--text2)">
              <path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', background: 'var(--bg)' }}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id)
              setOrders([])
            }}
            style={{
              flex: 1,
              padding: '12px 0',
              border: 'none',
              background: 'transparent',
              color: activeTab === tab.id ? 'var(--primary)' : 'var(--text3)',
              fontSize: 13,
              fontWeight: activeTab === tab.id ? 700 : 500,
              cursor: 'pointer',
              borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : '2px solid transparent',
              transition: 'all 0.15s',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none' }}>
        {renderTabContent()}
        {hasMore && !error && (
          <button
            type="button"
            disabled={loading}
            onClick={() => fetchOrders(shown.current.pages + 1)}
            style={{
              display: 'block', margin: '12px auto', padding: '10px 18px', borderRadius: 10, border: '1px solid var(--border)',
              background: 'transparent', color: 'var(--primary)', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}
          >
            {loading ? 'Loading…' : 'Load more'}
          </button>
        )}
        <div style={{ height: 100 }} />
      </div>

      {/* Floating Bottom Nav */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 24, zIndex: 50 }}>
        <BottomNav
          items={[
            { id: 'home', label: 'Home', icon: NavIcons.home },
            { id: 'social', label: 'Social', icon: NavIcons.social },
            { id: 'activity', label: 'Activity', icon: NavIcons.activity },
            { id: 'biz', label: 'Business', isBiz: true, active: true, icon: NavIcons.business },
          ]}
        />
      </div>
    </div>
  )
}