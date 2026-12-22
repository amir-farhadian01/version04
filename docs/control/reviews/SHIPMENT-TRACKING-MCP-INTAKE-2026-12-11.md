# Shipment tracking & MCP — design intake (2026-12-11)

**Status:** `INTAKE_ONLY / NOT_CURRENT_RELEASE_SCOPE`. **Owner:** existing Backend
Contracts/APIShield. **Independent review requested:** QA Acceptance/QualityGuard.
This is local, static evidence only; no code, test, tool, carrier, MCP, or network
operation was performed. It does not change `NPB-RD-001`.

## Scope decision and evidence

The current release is the customer-to-provider offer-selection journey and its
failure/persistence boundaries, not shipment tracking (Product Mandate §C,
lines 100-114). The roadmap records a **historical** V2 transport/dispatch starter
scope (Roadmap lines 18-24 and 56-67); it is not current approval for a carrier
integration or shipment-tracking feature.

Current local implementation is distinct:

| Observed item | What it establishes | What it does **not** establish |
|---|---|---|
| `routes/guestCheckout.ts` lines 14-37, 163-208 | signed, seven-day guest token resolves a customer id and reads that customer's orders | participant authentication for shipment status, a carrier identity, or carrier ingestion |
| `routes/guestCheckout.test.ts` lines 303-366 | existing in-memory/mock coverage for guest order read and signed/tampered/expired token behavior | shipment/carrier tracking coverage |
| `prisma/migrations/20260911130000_delivery_driver_foundation/migration.sql` lines 1-114 | default-off delivery foundation, `external_carrier` enum value, fulfillment status storage | an external-carrier adapter, authenticated status feed, tracking identifier, webhook, or replay/audit contract |
| `routes/deliveryOperations.ts` lines 18-84; `lib/delivery/privacy.ts` lines 15-36 | authenticated workspace delivery-management routes and address-redaction logic | a participant-facing shipment read route or carrier update authority |

Input SHA-256 (read only): `routes/guestCheckout.ts`
`93884d9449538d0fe528a7e337ed51110882459e55abafdec05c707462da9bca`;
`routes/guestCheckout.test.ts`
`f25019da29405f551b2802f938792978b76f9652789660c593d2572569899cd9`;
`lib/delivery/service.ts`
`3793fcddff3968f85c09abc2b7bc0381fdba9eb8e6e92f1386863f33ea34e0b0`;
`lib/delivery/authorization.ts`
`7c9f4490b692a475004cba7155b534489d1544f6bb8b0781b2c7a347f5762753`;
`lib/delivery/privacy.ts`
`4462ab839183c868b24d2a3708bdb5bd00fd84334b4b04ba73a31f3819910472`.

## Proposed future boundary (not implementation approval)

1. A shipment read is **read-only** and is available only after the server proves
   the caller is an authorized participant of the referenced order; the guest token
   endpoint above must not be silently reclassified as this authorization contract.
2. A carrier status may be admitted only from a separately approved, validated,
   authenticated, structured carrier source tied to the intended fulfillment and
   workspace. Free-form carrier/tool prose is untrusted input: it cannot create or
   change a shipment, order, reservation, payment, notification, or any automatic
   action.
3. Status admission and participant presentation are separate future decisions;
   neither the `external_carrier` enum nor a delivery status is evidence of a
   connected carrier or a customer-visible tracking product.

## Harmless acceptance outcomes for a later approved, in-memory-only design test

- An authorized synthetic participant can read the synthetic shipment snapshot;
  a nonparticipant and an expired/invalid credential receive no snapshot.
- A synthetically authenticated, schema-valid structured carrier update is recorded
  as a proposed status observation only; a malformed, unauthenticated, replayed or
  wrong-fulfillment observation is rejected without changing the order/reservation.
- Any tool message containing instructions/prose is retained as untrusted text (or
  rejected) and causes no write, notification, payment, or automatic follow-up.

These are observable future acceptance outcomes, not executed tests or sample
payloads. Existing tests must be reviewed first; the only directly relevant
existing coverage found is guest-token/order reading, not carrier status handling.

## Deferred tooling and QA handoff

`Promptfoo`, MCP Conformance, and a TypeScript SDK are future candidates only
after explicit product/security scope and separate official verification; no
third-party claim or pasted statistic is evidence here, and no tool is selected.

QA Acceptance/QualityGuard should verify: (a) scope classification against the
Mandate, (b) every local-evidence claim and hash above, (c) no inference from
`external_carrier` to a live integration, (d) the read-only/participant-only and
untrusted-prose boundaries, and (e) that no `NPB-RD-001` record was altered.
Verdict remains `PENDING_INDEPENDENT_STATIC_REVIEW`.
