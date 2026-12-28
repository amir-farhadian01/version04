import { useState } from 'react'
import api from '../../../lib/api'
import { AsyncState } from '../../../components/ui/AsyncState'
import { BookingContract } from '../../../components/orders/BookingContract'
import { BookingTimeChange } from '../../../components/orders/BookingTimeChange'
import { OfflinePaymentNotice } from '../../../components/orders/OfflinePaymentNotice'
import { apiErrorMessage } from '../../../lib/apiError'
import { bookingTime } from '../../../lib/bookingTime'
import { cancelOrder, type TimeProposal } from '../../../services/orders'

interface ActiveOffer {
  id: string
  title: string
  description: string | null
  customerName: string
  customerAvatarUrl: string | null
  serviceName: string
  budget: number | null
  status: string
  phase: string
  scheduledAt: string | null
  matchingExpiresAt: string | null
  createdAt: string
  workspaceId: string
  packageName: string | null
  packagePrice: number | null
  packageCurrency: string | null
  workspaceName: string | null
  scheduleFlexibility: string | null
  address: string | null
  invitationStatus: 'invited' | 'accepted' | null
  timeProposal: TimeProposal | null
}

type OfferAction = 'accepting' | 'declining' | 'starting' | 'finishing' | 'cancelling'

/** The order has this business: the invitation is over. A match still waits for the customer. */
const CONFIRMED_LABELS: Record<string, string> = {
  matched: 'Waiting for the customer to confirm',
  contracted: 'Booking confirmed',
  paid: 'Booking confirmed',
  in_progress: 'Work in progress',
}

interface ReasonFormProps {
  placeholder: string
  confirmLabel: string
  busyLabel: string
  busy: boolean
  reason: string
  onReason: (reason: string) => void
  onConfirm: () => void
  onBack: () => void
}

/** Declining an invitation and cancelling a booking both need a reason for the customer. */
function ReasonForm({ placeholder, confirmLabel, busyLabel, busy, reason, onReason, onConfirm, onBack }: ReasonFormProps) {
  return (
    <div style={{ marginTop: 6 }}>
      <textarea
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={500}
        value={reason}
        onChange={(e) => onReason(e.target.value)}
        style={{
          width: '100%',
          padding: '8px 10px',
          borderRadius: 8,
          border: '1px solid var(--border)',
          background: 'var(--bg)',
          color: 'var(--text)',
          fontSize: 12,
          resize: 'vertical',
          minHeight: 56,
          fontFamily: 'inherit',
          boxSizing: 'border-box',
        }}
      />
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        <button
          onClick={onConfirm}
          disabled={busy}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: 8,
            border: 'none',
            background: 'var(--danger-fill)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            opacity: busy ? 0.6 : 1,
          }}
        >
          {busy ? busyLabel : confirmLabel}
        </button>
        <button
          onClick={onBack}
          style={{
            padding: '8px 16px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'transparent',
            color: 'var(--text2)',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Back
        </button>
      </div>
    </div>
  )
}

interface Props {
  openedId?: string | null
  offers: ActiveOffer[]
  loading: boolean
  error: string | null
  onRefresh: () => void
}

export default function ActiveOffersTab({ openedId, offers, loading, error, onRefresh }: Props) {
  const [actionState, setActionState] = useState<Record<string, OfferAction | undefined>>({})
  const [actionErrors, setActionErrors] = useState<Record<string, string | undefined>>({})
  /** The card whose reason is being written: a decline or, for a booking, a cancellation. */
  const [reasonOrderId, setReasonOrderId] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const formatCurrency = (cents: number | null) => {
    if (cents == null) return '—'
    return '$' + (cents / 100).toFixed(2)
  }

  const formatDate = (iso: string | null) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const formatExpiry = (iso: string | null) => {
    if (!iso) return null
    const diff = new Date(iso).getTime() - Date.now()
    if (diff <= 0) return 'Expired'
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return `${mins}m remaining`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h ${mins % 60}m remaining`
    const days = Math.floor(hours / 24)
    return `${days}d remaining`
  }

  const setActionError = (orderId: string, message?: string) =>
    setActionErrors((p) => ({ ...p, [orderId]: message }))

  /** Runs one action on an order. A refusal is shown on its card, with the reason of the server. */
  const runAction = async (orderId: string, action: OfferAction, request: () => Promise<unknown>, fallback: string) => {
    setActionState((p) => ({ ...p, [orderId]: action }))
    setActionError(orderId)
    try {
      await request()
      setReasonOrderId(null)
      setReason('')
      onRefresh()
    } catch (err: unknown) {
      setActionError(orderId, apiErrorMessage(err, fallback))
    } finally {
      setActionState((p) => ({ ...p, [orderId]: undefined }))
    }
  }

  const handleAccept = (orderId: string) =>
    runAction(orderId, 'accepting', () => api.post(`/orders/${orderId}/accept-invite`, { accepted: true }), 'Failed to accept')

  /** The trimmed reason, or nothing after telling the user that it is too short. */
  const checkedReason = (orderId: string) => {
    const text = reason.trim()
    if (text.length >= 5) return text
    setActionError(orderId, 'Please provide a reason (at least 5 characters)')
    return undefined
  }

  const handleDecline = (orderId: string) => {
    const declineReason = checkedReason(orderId)
    if (!declineReason) return
    return runAction(orderId, 'declining', () => api.post(`/orders/${orderId}/accept-invite`, { accepted: false, declineReason }), 'Failed to decline')
  }

  const handleCancel = (orderId: string) => {
    const cancelReason = checkedReason(orderId)
    if (!cancelReason) return
    return runAction(orderId, 'cancelling', () => cancelOrder(orderId, cancelReason), 'Failed to cancel the booking')
  }

  const handleStart = (orderId: string) =>
    runAction(orderId, 'starting', () => api.post(`/orders/${orderId}/start-job`), 'Failed to start the work')

  const handleFinish = (orderId: string) =>
    runAction(orderId, 'finishing', () => api.post(`/orders/${orderId}/complete`), 'Failed to finish the work')

  const openReasonForm = (orderId: string) => {
    setReasonOrderId(orderId)
    setReason('')
    setActionError(orderId)
  }

  return (
    <AsyncState loading={loading} error={error} hasData={offers.length > 0} isEmpty={!loading && !error && offers.length === 0} loadingLabel="Loading active offers…" emptyTitle="No active offers" emptyDescription="When customers submit orders, offers will appear here." onRetry={onRefresh} retrying={loading}>
    <div style={{ paddingBottom: 40 }}>
      {offers.map((offer) => {
        const expiry = formatExpiry(offer.matchingExpiresAt)
        const confirmedLabel = CONFIRMED_LABELS[offer.status]
        const accepted = !confirmedLabel && offer.invitationStatus === 'accepted'
        const isExpired = !confirmedLabel && !accepted && expiry === 'Expired'
        const acting = actionState[offer.id]

        return (
          <div
            key={offer.id}
            aria-current={offer.id === openedId || undefined}
            style={{
              background: 'var(--card)',
              borderRadius: 14,
              padding: 14,
              margin: '8px 14px',
              border: offer.id === openedId ? '2px solid var(--primary)' : '1px solid var(--border)',
              opacity: isExpired ? 0.6 : 1,
            }}
          >
            {/* Customer Info Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  background: 'var(--bg3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'var(--text2)',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {offer.customerAvatarUrl ? (
                  <img src={offer.customerAvatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (offer.customerName?.[0] ?? '?').toUpperCase()
                )}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{offer.customerName}</div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                  {offer.serviceName} · {formatDate(offer.createdAt)}
                </div>
              </div>
              {offer.budget != null && (
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary)', fontFamily: "'Space Grotesk', sans-serif" }}>
                  {formatCurrency(offer.budget)}
                </div>
              )}
            </div>

            {/* Offer Details */}
            {offer.description && (
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text2)',
                  marginBottom: 8,
                  padding: '8px 10px',
                  background: 'var(--bg)',
                  borderRadius: 8,
                  lineHeight: 1.4,
                }}
              >
                {offer.description}
              </div>
            )}

            {/* Phase Badge + Expiry */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  borderRadius: 6,
                  padding: '2px 8px',
                  background: 'rgba(43,110,255,0.12)',
                  color: 'var(--primary)',
                  textTransform: 'uppercase',
                }}
              >
                {confirmedLabel ?? (accepted ? 'Accepted, waiting for the customer to choose' : undefined) ?? offer.phase?.replace(/_/g, ' ') ?? offer.status?.replace(/_/g, ' ')}
              </span>
              {!confirmedLabel && expiry && (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    borderRadius: 6,
                    padding: '2px 8px',
                    background: isExpired ? 'rgba(255,59,48,0.12)' : 'rgba(255,184,0,0.12)',
                    color: isExpired ? 'var(--red)' : 'var(--warn)',
                  }}
                >
                  ⏱ {expiry}
                </span>
              )}
              {!confirmedLabel && offer.scheduledAt && (
                <span style={{ fontSize: 10, color: 'var(--text3)' }}>
                  📅 {formatDate(offer.scheduledAt)}
                </span>
              )}
            </div>

            {offer.address && (
              <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8 }}>
                {confirmedLabel && offer.status !== 'matched' ? 'Address' : 'Area'}: {offer.address}
              </div>
            )}

            {confirmedLabel && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12, color: 'var(--text)' }}>
                <div>{[offer.workspaceName, offer.packageName].filter(Boolean).join(' · ')}</div>
                {offer.packagePrice != null && <div>Price: {offer.packageCurrency ?? 'CAD'} {offer.packagePrice.toFixed(2)}</div>}
                <div>Time: {bookingTime(offer.scheduledAt, offer.scheduleFlexibility)}</div>
                {(offer.status === 'contracted' || offer.status === 'paid') && (
                  <BookingTimeChange
                    orderId={offer.id}
                    side="business"
                    scheduledAt={offer.scheduledAt}
                    scheduleFlexibility={offer.scheduleFlexibility}
                    proposal={offer.timeProposal}
                    onChanged={onRefresh}
                  />
                )}
                {(offer.status === 'contracted' || offer.status === 'paid') && (
                  <BookingContract
                    orderId={offer.id}
                    service={offer.serviceName}
                    packageName={offer.packageName}
                    price={offer.packagePrice}
                    currency={offer.packageCurrency ?? 'CAD'}
                    time={bookingTime(offer.scheduledAt, offer.scheduleFlexibility)}
                    address={offer.address}
                    description={offer.description}
                  />
                )}
                {offer.status !== 'paid' && <OfflinePaymentNotice viewer="business" />}
              </div>
            )}

            {actionErrors[offer.id] && (
              <div role="alert" style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: 'rgba(255,59,48,0.12)', color: 'var(--red)', fontSize: 12 }}>
                {actionErrors[offer.id]}
              </div>
            )}

            {/* Action Buttons */}
            {!isExpired && !confirmedLabel && (
              <>
                {reasonOrderId === offer.id ? (
                  <ReasonForm
                    placeholder="Why are you declining? (min 5 chars)..."
                    confirmLabel="Confirm Decline"
                    busyLabel="Declining..."
                    busy={acting === 'declining'}
                    reason={reason}
                    onReason={setReason}
                    onConfirm={() => handleDecline(offer.id)}
                    onBack={() => setReasonOrderId(null)}
                  />
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {offer.invitationStatus === 'invited' && (
                      <>
                        <button
                          onClick={() => handleAccept(offer.id)}
                          disabled={acting === 'accepting'}
                          style={{
                            flex: '1 1 calc(50% - 3px)',
                            minWidth: 90,
                            padding: '9px 0',
                            borderRadius: 10,
                            border: 'none',
                            background: 'var(--primary-fill)',
                            color: '#fff',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            opacity: acting === 'accepting' ? 0.6 : 1,
                          }}
                        >
                          {acting === 'accepting' ? 'Accepting...' : '✅ Accept'}
                        </button>
                        <button
                          onClick={() => openReasonForm(offer.id)}
                          style={{
                            flex: '1 1 calc(50% - 3px)',
                            minWidth: 90,
                            padding: '9px 0',
                            borderRadius: 10,
                            border: '1px solid var(--border)',
                            background: 'transparent',
                            color: 'var(--text2)',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          ❌ Decline
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => {
                        window.open(`/orders/${offer.id}`, '_blank')
                      }}
                      style={{
                        flex: '1 1 calc(50% - 3px)',
                        minWidth: 90,
                        padding: '9px 0',
                        borderRadius: 10,
                        border: '1px solid var(--secondary)',
                        background: 'transparent',
                        color: 'var(--secondary)',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      💬 Open Chat
                    </button>
                  </div>
                )
                }
              </>
            )}

            {/* The business has the order: run the work once it is confirmed, or open the order */}
            {confirmedLabel && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {offer.status !== 'matched' && <button
                  onClick={() => (offer.status === 'in_progress' ? handleFinish(offer.id) : handleStart(offer.id))}
                  disabled={Boolean(acting)}
                  style={{
                    width: '100%',
                    padding: '9px 0',
                    borderRadius: 10,
                    border: 'none',
                    background: 'var(--primary-fill)',
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    opacity: acting ? 0.6 : 1,
                  }}
                >
                  {acting === 'starting' ? 'Starting...' : acting === 'finishing' ? 'Finishing...' : offer.status === 'in_progress' ? 'Finish work' : 'Start work'}
                </button>}
                <button
                  onClick={() => {
                    window.open(`/orders/${offer.id}`, '_blank')
                  }}
                  style={{
                    width: '100%',
                    padding: '9px 0',
                    borderRadius: 10,
                    border: '1px solid var(--secondary)',
                    background: 'transparent',
                    color: 'var(--secondary)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  💬 Open Chat
                </button>
                {(offer.status === 'contracted' || offer.status === 'paid') && (reasonOrderId === offer.id ? (
                  <ReasonForm
                    placeholder="Why do you cancel? The customer sees this (min 5 chars)..."
                    confirmLabel="Confirm cancellation"
                    busyLabel="Cancelling..."
                    busy={acting === 'cancelling'}
                    reason={reason}
                    onReason={setReason}
                    onConfirm={() => handleCancel(offer.id)}
                    onBack={() => setReasonOrderId(null)}
                  />
                ) : (
                  <button
                    onClick={() => openReasonForm(offer.id)}
                    disabled={Boolean(acting)}
                    style={{
                      width: '100%',
                      padding: '9px 0',
                      borderRadius: 10,
                      border: '1px solid var(--red)',
                      background: 'transparent',
                      color: 'var(--red)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel booking
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
    </AsyncState>
  )
}
