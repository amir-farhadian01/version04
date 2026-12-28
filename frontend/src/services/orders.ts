import api from '../lib/api'

// ── Order Detail types ──────────────────────────────────────────────────

export type OrderDetailData = {
  /** The form of the service, or `written: true` for a request in the customer's own words. */
  schemaSnapshot?: unknown;
  id: string;
  offerId: string;
  orderId: string;
  jobId: string | null;
  customerId: string;
  serviceCatalogId: string;
  serviceCatalog?: { id: string; name: string } | null;
  description: string;
  descriptionAiAssisted: boolean;
  scheduledAt: string | null;
  scheduleFlexibility: string;
  address: string;
  locationLat: number | null;
  locationLng: number | null;
  entryPoint: string;
  urgency: string;
  status: OrderStatus;
  phase: OrderPhase | null;
  matchedPackageId: string | null;
  matchedProviderId: string | null;
  matchedWorkspaceId: string | null;
  assignedStaffId: string | null;
  assignedStaff: ProviderSummary | null;
  autoMatchExhausted: boolean;
  matchingExpiresAt: string | null;
  customerPicks: unknown;
  budget: number | null;
  budgetMin: number | null;
  budgetMax: number | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  cancelledBy?: CancelledBy | null;
  /** The side of the booking that the viewer acts for; null for everybody else. */
  viewerSide?: BookingSide | null;
  timeProposal?: TimeProposal | null;
  /** The business that this request should go to first: the one the customer chose, or the one of the earlier order. */
  rebookedFrom?: { businessName: string; asked: boolean; waiting?: boolean; turnedDown?: boolean } | null;
  lastSubmitMatchOutcome?: 'no_eligible_providers' | 'match_error' | 'capacity_exceeded' | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  schema: unknown;
  staleSnapshot: boolean;
  payment: {
    status: 'none' | 'session_created' | 'paid';
    lastAmount: number | null;
    currency: string | null;
  } | null;
  matchedSummary: {
    provider: ProviderSummary;
    workspace: { id: string; name: string };
    package: { id: string; name: string; finalPrice: number; currency: string; durationMinutes?: number };
  } | null;
  customerReview: {
    rating: number;
    reviewText: string | null;
    createdAt: string;
  } | null;
  customerContract: {
    id: string;
    currentVersion: {
      id: string;
      status: string;
    } | null;
  } | null;
  offerTraceId?: string;
  orderTraceId?: string;
  jobTraceId?: string;
};

export const getOrders = () => api.get('/orders').then((r) => r.data)
export const getOrder = (id: string) => api.get(`/orders/${id}`).then((r) => r.data)
export const createOrder = (payload: unknown) => api.post('/orders', payload).then((r) => r.data)

// ── My Orders pipeline types ──────────────────────────────────────────────

export type OrderStatus =
  | 'draft'
  | 'submitted'
  | 'matching'
  | 'matched'
  | 'disputed'
  | 'expired'
  | 'contracted'
  | 'paid'
  | 'in_progress'
  | 'completed'
  | 'closed'
  | 'cancelled'

export type CancelledBy = 'customer' | 'business' | 'support'

export type BookingSide = 'customer' | 'business'

export type TimeProposal = {
  id: string
  status: 'open' | 'accepted' | 'declined' | 'withdrawn' | 'closed'
  proposedBy: BookingSide
  startAt: string
}

export type OrderPhase = 'offer' | 'order' | 'job'

export type OrderReview = {
  rating: number
  reviewText: string | null
  createdAt: string
}

export type ProviderSummary = {
  id: string
  displayName: string | null
  firstName?: string | null
  lastName?: string | null
  avatarUrl?: string | null
}

export type OrderListItem = {
  id: string
  status: OrderStatus
  phase: OrderPhase | null
  createdAt: string
  updatedAt: string
  urgency: string
  budget: number | null
  scheduledAt?: string | null
  scheduleFlexibility?: string | null
  serviceCatalog: {
    id: string
    name: string
    breadcrumb: { id: string; name: string; parentId: string | null }[]
  }
  matchedProviderId: string | null
  matchedSummary?: {
    provider: ProviderSummary
    workspace: { id: string; name: string }
    package: { id: string; name: string; finalPrice: number; currency: string }
  } | null
  payment: {
    amount: number
    status: string
    escrowReleaseAt: string | null
  } | null
  review: OrderReview | null
}

export type PhaseFacetCounts = {
  offer: number
  order: number
  job: number
  cancelledOffer: number
  cancelledOrder: number
  cancelledJob: number
}

export type MyOrdersResponse = {
  items: OrderListItem[]
  total: number
  page: number
  pageSize: number
  facets?: { phase: PhaseFacetCounts }
}

export type MyOrdersParams = {
  phase?: string
  status?: OrderStatus[]
  page?: number
  pageSize?: number
}

export async function getMyOrders(params: MyOrdersParams = {}): Promise<MyOrdersResponse> {
  const res = await api.get<MyOrdersResponse>('/orders/me', { params })
  return res.data
}

export async function cancelOrder(orderId: string, reason: string): Promise<void> {
  await api.post(`/orders/${orderId}/cancel`, { reason })
}

export async function refuseMatch(orderId: string, packageId: string): Promise<void> {
  await api.post(`/orders/${orderId}/refuse-match`, { packageId })
}

export async function proposeTime(orderId: string, startAt: string): Promise<void> {
  await api.post(`/orders/${orderId}/time-proposals`, { startAt })
}

export async function answerTimeProposal(orderId: string, proposalId: string, answer: 'accept' | 'decline' | 'withdraw'): Promise<void> {
  await api.post(`/orders/${orderId}/time-proposals/${proposalId}/${answer}`)
}
