# Neighborly booking UX concept
AA4 · 2026-12-08 · Original design proposal · Not implemented

**Recommendation:** Make one question easy to answer: **"Is this booked, and what can I do now?"** Keep the existing Orders → Order Detail path. An optional future Home shortcut can lead to the same order; it must not create a second source of truth. In detail, put status and the next action first, offers below, and the formal contract in its own tab.

**Scope:** Existing unpaid request → offer → selection → durable reopen. Mobile-first Flutter/web concept with English and Canadian French drafts. Lane AA requires the backend gate before new frontend code. Support activation, provider policy, payment/completion, new notifications, new integrations and general redesign are out of scope. No real customer or provider data.

## First-party references and what to adapt

- [Airbnb: reservation status](https://www.airbnb.com/help/article/234) and [change request status](https://www.airbnb.com/help/article/1418). Adapt explicit pending vs confirmed status and the next action. Do not borrow payment, cancellation, time or notification policies.
- [Taskrabbit: choosing a Tasker](https://support.taskrabbit.com/hc/en-gb/articles/46260422073755-How-Do-I-Hire-a-Tasker). Adapt the ability to compare the same facts across offers. Do not invent ratings, credentials or availability guarantees.
- [GOV.UK Design System: error summary](https://design-system.service.gov.uk/components/error-summary/). Adapt actionable language and intentional focus for a failed submission. Keep alternatives on the same page; a full slot is not a field error.
- [Uber: ride safety](https://www.uber.com/ca/en/ride/safety/). Adapt keeping important context near the action. This is not a proposal for tracking, external contact or a safety guarantee.
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/). Use its guidance in the acceptance checks below. These are design inferences, not proof that those products work like Neighborly.

## Mobile wireframe

The companion static visual shows the same order in waiting, slot conflict and booking-confirmed states. Synthetic labels are for illustration only; the numbered panels are explanatory annotations, not in-app progress.

```text
[Home, optional shortcut]     [Orders, verified entry]
 Your order                    Active | Completed
 Latest verified state  ─────▶ Order card with truthful status ──▶ Order Detail
 Open order                    No invented totals                   Back · Details · Contract

 1 · Waiting / Offers           2 · Slot conflict                3 · Booking confirmed
 Status and next step            That offer is not available at that time        Booking confirmed
 No booking yet                  Request is still open          Selected business and package
 [Refresh status]                [Review another offer]          Agreed price: unavailable
 Same fields per offer           Keep other offers below         [Back to orders]
 [Select this offer] if allowed  No automatic selection          Formal contract separate
```

Use the actual authorized business/package names. Show only valid offer facts; if showing mutable listed package price, label it as such and never copy it to an agreed total. No forced chat. Keep the current informational Contact fallback; do not expose an unimplemented case action.

## English / French states

| State | Backend trigger | English | Français (Canada) | Next action |
| --- | --- | --- | --- | --- |
| Loading | Existing order GET pending | Checking this order… | Vérification de la commande… | Announce once, no false empty state. |
| Waiting | Matching with a positive live search window and no exhaustion; zero candidates is allowed | We're looking for offers. No booking yet. | Nous cherchons des offres. Aucune réservation pour le moment. | Refresh status / Actualiser le statut. |
| Offers | Authorized candidates read has selectable accepted offers | Compare your offers. | Comparez les offres. | Select this offer / Choisir cette offre. Disable repeats while pending. |
| Search exhausted | Authoritative exhausted marker and no actionable accepted offers; not inferred solely from elapsed time or empty results | The search ended without an offer. No booking was made. | La recherche s'est terminée sans offre. Aucune réservation n'a été faite. | Back to orders / Retour aux commandes. If an accepted alternative remains actionable, keep it visible and do not show the no-offer terminal message. |
| Slot conflict | Typed 409 CAPACITY_EXCEEDED, then fresh order and candidates reads | That offer is not available at that time. Your request is still open. | Cette offre n'est pas disponible pour ce créneau. Votre demande est toujours ouverte. | Review another offer / Voir une autre offre only when a refreshed alternative exists. Otherwise use Refresh status. |
| Result unknown | Lost connectivity, timeout or ordinary repeat 400 before authoritative reread | We couldn't confirm the result. Check the order before trying again. | Impossible de confirmer le résultat. Vérifiez la commande avant de réessayer. | Check order status / Vérifier le statut. Never automatically write again. |
| Booked | Fresh authorized GET proves selected offer and confirmed booking | Booking confirmed | Réservation confirmée | Back to orders / Retour aux commandes. No signature, payment or completion claim. |
| Unknown amount / no version | No authoritative agreed amount and currency / no current formal version | Agreed price unavailable. / No contract is available yet. | Prix convenu indisponible. / Aucun contrat n'est encore disponible. | No false zero or catalog substitution; separate Contract. |
| Formal version | Persisted current contract version | Not sent yet / Awaiting customer approval / Contract approved / Contract declined / Version replaced | Pas encore envoyé / En attente de l'approbation du client / Contrat approuvé / Contrat refusé / Version remplacée | No new action or "signed" wording. |
| Read unavailable | Failed GET / 401 / 403 per existing API | Couldn't load this order. / Sign in again. / This order isn't available to this account. | Impossible de charger cette commande. / Reconnectez-vous. / Cette commande n'est pas accessible avec ce compte. | Retry same read or sign in; do not reveal other order details. |

For ambiguous or stale reads, keep status neutral and retryable. A request is not a booking; a booking is not a formal contract. After a missed 200, X proves a retry can return 400 even though the same booking already exists. A fresh authorized GET, not the newer error alone, decides what the customer sees. A separate in-app notice is deferred; Orders is the verified place to recover the status (R).

## Responsive and accessibility constraints

- Use one column at 320–430 CSS px; preferred reading order: status, next action, options/selected summary, secondary details. At ≥1024 px, use an adjacent summary rail only if it preserves reading and Tab order. Collapse to one column when zoom or translated text requires it. Test long business names, accents and 200% web zoom.
- Put a visible keyboard focus indicator on order cards, Back, and actions. Test Tab/reverse Tab and Enter/Space for equivalent pointer and keyboard behavior. After a refused selection, focus the actionable notice when useful; on background updates, announce once via appropriate status semantics without stealing focus. Never rely on color alone.
- Aim for ≥44 CSS px project preference where practical; separately check WCAG target minimum and spacing. Check ≥4.5:1 for ordinary text with actual light/dark compositing, visible and unobscured focus, and programmatic status messages. V6/V8 are bounded earlier evidence only. No native or screen-reader claim for this proposal.
- Do not use forced timers, misleading green success toasts or global navigation redirects as the only feedback.

## Queued implementation and independent acceptance

| Owner / gate | Prerequisite and check |
| --- | --- |
| P0 before new frontend code: Backend Contracts + APIShield | Freeze the actual unpaid response matrix. C/Z distinguish active zero offers and explicit exhaustion; I/J/W and V5 cover capacity refusal, preserved order and alternate; X covers recovery of a single booking after missed confirmation; S/T separate booking and actual formal version. In /orders/me, top-level total is a record count, not money. |
| After frontend gate: Flutter/MobileGate + DashboardProbe | Carry typed capacity errors into existing order experience and use authorized reads for exact selected summary. Test EN/FR, active/exhausted/ambiguous, 409→alternate with no duplicate write, missed 200→400→same booking reopen, unsupported price, and no-order/access/error recovery. No product changes are authorized by this document. |
| Separate real-cohort gate: Product/Support + Backend Contracts | Actual scoped intake, own status, assigned operator, audited transitions and verified operator readiness must exist before activating support. No generic ticket fallback; real supply readiness is separate. |
| Separate optional money gate: Product + Backend Contracts | If showing an agreed amount later, define immutable source, currency, null versus real zero and test parity across list/detail/catalog change. No Stripe work, paid or completed inference. |
| Independent QA | T1 widget/state and EN/FR cases; T2 isolated real API and durable outcomes; T3 current mobile/desktop packaged flow and keyboard/assistive checks; T4 data exposure/access boundaries; T5 bounded recovery without duplicate durable writes. Native requires native evidence. No gate is claimed by this concept. |

**Alternative considered:** A new Home dashboard or disconnected status screens would add more reads and ways to contradict Orders. Revisit the optional shortcut only after its authorized read and privacy behavior are verified.

**Evidence boundary:** Product mandate §C, UX-001, AA3/AA4, and lanes C/I/J/R/S/T/V/W/X/Z. Static document and original mockup only; no changed app code, executable prototype, research with users, translation QA, device proof, activation, charge or release. Design lesson: show the durable status and one recovery action on the same screen.
