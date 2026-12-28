import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookingContract } from '../../../components/orders/BookingContract'
import { BookingTimeChange } from '../../../components/orders/BookingTimeChange'
import { OfflinePaymentNotice } from '../../../components/orders/OfflinePaymentNotice'
import { speak, useLanguage, type WordKey } from '../../../i18n'
import api from '../../../lib/api'
import { orderErrorWord } from '../../../lib/orderErrorWord'
import { cancelOrder } from '../../../services/orders'
import type { BusinessOrder } from '../BusinessMessages'
import { FIELD, MAIN_BUTTON, Problem, SMALL_BUTTON } from '../panel/PanelPage'
import { Line, RequestCard } from './RequestCard'

const MIN_REASON = 5

/** The order has this business: the invitation is over. A match still waits for the customer. */
const TAKEN: Record<string, WordKey> = {
  matched: 'req.waiting',
  contracted: 'order.stContracted',
  paid: 'order.stContracted',
  in_progress: 'order.stInProgress',
}

/** Declining an invitation and cancelling a booking both need a reason. */
function ReasonForm({ question, confirm, busy, onSend, onBack }: { question: string; confirm: string; busy: boolean; onSend: (reason: string) => void; onBack: () => void }) {
  const { t } = useLanguage()
  const [reason, setReason] = useState('')
  const [short, setShort] = useState(false)
  const send = () => {
    const text = reason.trim()
    setShort(text.length < MIN_REASON)
    if (text.length >= MIN_REASON) onSend(text)
  }
  return (
    <div className="space-y-3">
      <label className="block font-bold">
        {question}
        <textarea dir="auto" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} className={`mt-1.5 font-normal ${FIELD}`} />
      </label>
      <Problem>{short && t('order.offShort')}</Problem>
      <button type="button" disabled={busy} onClick={send} className={`${MAIN_BUTTON} !bg-nh-danger`}>{busy ? t('req.wait') : confirm}</button>
      <button type="button" onClick={onBack} className={`${SMALL_BUTTON} w-full justify-center`}>{t('biz.back')}</button>
    </div>
  )
}

function OpenRequest({ order, opened, onChanged }: { order: BusinessOrder; opened: boolean; onChanged: () => void }) {
  const { t, money, dayTime, bookingTime } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<'decline' | 'cancel' | null>(null)
  const [problem, setProblem] = useState<WordKey | null>(null)

  const taken = TAKEN[order.status]
  const invited = !taken && order.invitationStatus === 'invited'
  const accepted = !taken && order.invitationStatus === 'accepted'
  const late = invited && order.answerBefore !== null && new Date(order.answerBefore) <= new Date()
  const confirmed = order.status === 'contracted' || order.status === 'paid'
  // A form closes when the request changed under it: a decline never becomes a cancellation.
  const form = (asking === 'decline' && invited && !late) || (asking === 'cancel' && confirmed) ? asking : null
  const price = taken ? order.price : order.budget

  const run = async (request: () => Promise<unknown>) => {
    setBusy(true)
    setProblem(null)
    try {
      await request()
      setAsking(null)
      onChanged()
    } catch (error) {
      setProblem(orderErrorWord(error, 'biz.failed'))
    } finally {
      setBusy(false)
    }
  }
  const step = (path: string, body?: object) => run(() => (body ? api.post(`/orders/${order.id}/${path}`, body) : api.post(`/orders/${order.id}/${path}`)))

  return (
    <RequestCard order={order} opened={opened} state={t(taken ?? (accepted ? 'req.accepted' : late ? 'req.late' : invited ? 'req.new' : 'order.stMatching'))}>
      {invited && !late && order.answerBefore && <p className="m-0">{t('req.answerBefore', { time: dayTime(new Date(order.answerBefore)) })}</p>}
      {order.description && <p dir="auto" className="m-0 whitespace-pre-wrap break-words rounded-xl bg-nh-surface-elevated p-3">{order.description}</p>}
      <dl className="m-0 space-y-1">
        {order.packageName && <Line label={t('req.service')}>{order.packageName}</Line>}
        {price != null && <Line label={t(taken ? 'req.price' : 'order.budget')}>{money(price, order.currency)}</Line>}
        <Line label={t('order.time')}>{bookingTime(order.scheduledAt, order.scheduleFlexibility)}</Line>
        {order.address && <Line label={t(taken && order.status !== 'matched' ? 'order.address' : 'req.area')}>{order.address}</Line>}
      </dl>

      {confirmed && (
        <>
          <BookingTimeChange orderId={order.id} side="business" scheduledAt={order.scheduledAt} scheduleFlexibility={order.scheduleFlexibility} proposal={order.timeProposal} onChanged={onChanged} />
          {/* The contract is written in English, and so is its form. */}
          <div dir="ltr" lang="en">
            <BookingContract
              orderId={order.id}
              service={order.service}
              packageName={order.packageName}
              price={order.price}
              currency={order.currency}
              time={speak('en').bookingTime(order.scheduledAt, order.scheduleFlexibility)}
              address={order.address}
              description={order.description}
            />
          </div>
        </>
      )}
      {taken && order.status !== 'paid' && <OfflinePaymentNotice viewer="business" />}
      <Problem>{problem && t(problem)}</Problem>

      {form ? (
        <ReasonForm
          question={t(form === 'decline' ? 'req.declineWhy' : 'req.cancelWhy')}
          confirm={t(form === 'decline' ? 'req.declineSure' : 'order.offConfirm')}
          busy={busy}
          onBack={() => { setAsking(null); setProblem(null) }}
          onSend={(reason) => void (form === 'decline' ? step('accept-invite', { accepted: false, declineReason: reason }) : run(() => cancelOrder(order.id, reason)))}
        />
      ) : (
        <div className="space-y-2">
          {invited && !late && <button type="button" disabled={busy} onClick={() => void step('accept-invite', { accepted: true })} className={MAIN_BUTTON}>{t(busy ? 'req.wait' : 'req.accept')}</button>}
          {confirmed && <button type="button" disabled={busy} onClick={() => void step('start-job')} className={MAIN_BUTTON}>{t(busy ? 'req.wait' : 'req.start')}</button>}
          {order.status === 'in_progress' && <button type="button" disabled={busy} onClick={() => void step('complete')} className={MAIN_BUTTON}>{t(busy ? 'req.wait' : 'req.finish')}</button>}
          <div className="flex flex-wrap gap-2">
            {invited && !late && <button type="button" disabled={busy} onClick={() => { setAsking('decline'); setProblem(null) }} className={SMALL_BUTTON}>{t('req.decline')}</button>}
            <Link to={`/orders/${order.id}`} className={SMALL_BUTTON}>{t('biz.openBooking')}</Link>
            {confirmed && <button type="button" disabled={busy} onClick={() => { setAsking('cancel'); setProblem(null) }} className={`${SMALL_BUTTON} !text-nh-danger`}>{t('req.cancel')}</button>}
          </div>
        </div>
      )}
    </RequestCard>
  )
}

/** Requests to answer and bookings to do. */
export default function OpenRequests({ orders, openedId, onChanged }: { orders: BusinessOrder[]; openedId: string | null; onChanged: () => void }) {
  return (
    <ul className="m-0 list-none space-y-4 p-0">
      {orders.map((order) => <OpenRequest key={order.id} order={order} opened={order.id === openedId} onChanged={onChanged} />)}
    </ul>
  )
}
