# ADR-0088: One shared email sender for invoices and password resets

Date: 2026-12-26. Status: Proposed. The provider choice (AUTH-MAIL-001) is the owner's.

## Context

Sending an invoice set it to `SENT` without emailing anyone, in both
`routes/invoices.ts` and the CRM copy in `routes/workspaces.ts`. Password
reset created a token that was never delivered, while the app told the person
that a link had been sent.

## Decision

- `lib/emailSender.ts` is the only new code that talks to the provider. It is
  written for Postmark, which `lib/kycVerification.ts` already uses with the
  same settings, over HTTPS with no new package.
- An invoice becomes `SENT` only after the provider accepts the email. Editing
  a draft can no longer set `SENT`.
- The emailed PDF is built from the invoice's own line items. The order-based
  PDF is a payment record that shows the platform fee, so it is not emailed.
- Admins see a reset email failure. The public forgot-password form answers
  503 for every address when email is not configured. It does not report a
  failure for one address, because that would reveal that the account exists;
  those are logged and counted in `email_failures_total`.

## Alternatives

Resend has a larger free plan and Amazon SES costs less at volume. Either
replaces the body of `lib/emailSender.ts`, plus the KYC sender if one provider
is wanted for everything.

## Consequences

- Without `POSTMARK_SERVER_TOKEN`, `POSTMARK_FROM_EMAIL` and a real `APP_URL`,
  both actions report an error instead of appearing to work.
- Accepted by the provider does not mean delivered. Later bounces are visible
  only in the provider's dashboard until bounce webhooks are added.
- Two simultaneous clicks on Send can email the same invoice twice.
- No schema change. Rollback is reverting the commit.
