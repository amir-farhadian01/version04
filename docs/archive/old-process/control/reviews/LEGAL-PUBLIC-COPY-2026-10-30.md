# Legal/public copy handoff — 2026-10-30

Owner: legal-content reviewer (Codex subagent); parent implements and independently tests. Evidence: static repository review + official Canadian/Ontario sources checked 2026-10-30. No app code, KYC record, contact delivery, contract acceptance or external publication changed. This is a scoped drafting review, not a legal opinion or a certification that the business complies with a law.

## خلاصهٔ تصمیم برای امیر و مدیر محصول

- متن About زیر از توصیف واقعی محصول استفاده می‌کند؛ سابقهٔ ساختگی، تعداد کاربر، شهر فعال، تضمین کیفیت/ایمنی یا تأیید هویت همهٔ ارائه‌دهندگان ندارد.
- About و About Us یک صفحه‌اند؛ دو متن یا دو سیاست متفاوت نسازید. Contact Us صفحهٔ مستقل با کانال واقعی پشتیبانی/حریم خصوصی است.
- برای نصب محلی/preview، صفحهٔ Terms و محتوای زیر قابل ساخت است؛ تا تعیین هویت حقوقی، راه تماس و قراردادهای تجاری، آن را با برچسب واضح Draft نگه دارید و از کاربر پذیرش «قرارداد نهایی» نگیرید. نمایش صفحه با انتشار قرارداد الزام‌آور و لانچ عمومی یکسان نیست.
- در sources بررسی‌شده هیچ نام حقوقی ثبت‌شده، نشانی و ایمیل پشتیبانیِ تأییدشده پیدا نشد. security@neighborly.app در docs/SECURITY.md صریحاً placeholder است؛ آن را کانال واقعی یا تعهد پاسخ۴۸ساعته معرفی نکنید.
- حوزهٔ لانچ هنوز انتخاب نشده است (marketing/markets/README.md). بررسی Ontario/Canada فرض کاریِ مشروط است؛ قانون حاکم یا دادگاه انحصاری Ontario را خودکار وارد قرارداد نکنید.

## حقایق کمینهٔ لازم برای نسخهٔ قابل انتشار

| Fact | Why it is needed | Current state |
| --- | --- | --- |
| Legal operator name + trading brand + service/legal notice address | Identify the party operating the platform and recipient of notices | UNCONFIRMED; Neighborly canonical product name; NeighborHub also appears in theme |
| Working support channel and privacy contact, owners, supported languages/hours | Contact/complaints/privacy requests must reach a real owner | UNCONFIRMED; do not invent an email or response-time promise |
| Initial countries/provinces, service categories and regulated exclusions | Applicable consumer/privacy/sector rules depend on actual operation | No approved micro-market found |
| Marketplace legal role: who supplies service, merchant of record, payment recipient | Distinguish platform-use terms from service purchase agreement | Product says marketplace; legal/commercial allocation not established |
| Service cancellation/refund/no-show rules + fees/taxes + subscriptions renewal/cancellation | Disclosure before purchase; code paths are not approved customer policy | No approved public policy found; do not invent percentages/periods/nonrefundable fees |
| User eligibility/minimum age; professional/licensing requirements | Avoid silently adding business restrictions or promises | Decision required; no invented 18+ clause |
| KYC purposes, exact fields, recipients/processors/countries, retention and appeal owner | Notice/consent and truthful verification description | Workflow exists; documented operational/privacy inventory needed |

These facts can be collected in one founder intake, not a series of permission prompts. Local implementation and testing of routes/editors may continue while fields remain draft.

## Repository reuse and implementation notes

- Canonical description: docs/ROADMAP.md:14–31 and docs/control/PROJECT-MAP.md:6; marketing/context/PRODUCT.md explicitly says production capability must be verified.
- `LegalPolicy` already exists (`prisma/schema.prisma:1406`) with title/content/version/updatedAt; admin GET/POST `/api/admin/legal-policies` exist in routes/admin.ts:475–493. It has no explicit publication status, document type or effective date. A newly created draft must not automatically replace accepted live terms. Version selection/publication needs a deliberate contract.
- `Page` and admin GET/POST `/api/admin/pages`, PUT `/api/admin/pages/:id` already exist (routes/admin.ts:497 onward). Reuse for About/Contact rather than another competing CMS. Public renderer should return published content only and a minimal field whitelist; render plain text or sanitized allowlisted markup, never arbitrary stored HTML/script.
- Scoped search found no actual public About/Contact/platform Terms renderer in current React/admin sources. Glossary examples are not implementation proof.
- Flutter auth_screen.dart:494 contains a Terms/Privacy sentence; provide real keyboard/screen-reader links. `routes/orders.ts:1121` checks boolean agreedToTerms; no platform legal-policy acceptance version was found in sampled schema/auth/order paths. Do not claim auditable versioned acceptance merely because the boolean exists.
- Keep platform Terms separate from each order's `termsMarkdown`/contract version. One cannot silently overwrite the other.
- Account/privacy route `routes/gdpr.ts` currently immediately anonymizes selected user fields while its response says deletion scheduled after30days. No complete purge workflow was established by this scoped review. Do not advertise guaranteed30day total deletion or blanket GDPR/PIPEDA compliance from this route name.

## About Us — implementation-ready base copy

**Title:** About Neighborly

**Body:**
Neighborly brings local discovery, community updates and service requests together in one place. People can explore local services and connect with businesses, while businesses use workspace tools to organize their listings and day-to-day work.

Our aim is to make local information clearer and help people understand the services available to them. Availability depends on the area, the service and the participating business. Before arranging a service, review the provider's details, the scope of work, pricing and any relevant requirements.

Identity or business verification, where shown, describes the particular check recorded by the platform. It does not guarantee the quality of a service, someone's future conduct, insurance coverage or professional qualifications beyond the checks expressly described.

For questions about the platform, use the contact details on our Contact Us page.

**Publication condition:** Last sentence requires a reachable Contact Us page. No city, market-leader claim, fake testimonial, “fully vetted”, “all providers insured”, payment guarantee or instant-response promise should be added without evidence.

## Contact Us — base copy and required configuration

**Title:** Contact Neighborly

**Intro:**
Have a question about your account, a service request or the platform? Contact the Neighborly team using the support details below. For an existing request, include its reference number and a brief description of the issue.

Please do not send passwords, payment-card details or identity documents through a general contact form or email. Use the designated verification upload flow if the platform asks for documents.

For privacy questions, access or correction requests, use the privacy contact shown below. If there is immediate danger or a medical emergency, contact the appropriate emergency service; this contact page is not an emergency-response service.

**Configured fields, not fabricated copy:** operator name; notice address; support email or verified working form; privacy contact; actual hours/languages only when approved. General support/privacy may share an inbox only if a named owner handles both. Keep contact form fields minimal (reply address, subject, request ID, message); no ID-document attachment control. Do not precheck marketing consent. If a form cannot deliver, display an honest error and preserve the message; never show “sent” on a no-op.

**Local preview fallback:** “Contact details are being confirmed for launch.” This is an honest development state, not an acceptable final public-launch support channel. Do not generate a fake mailto link.

## Terms and Conditions — DRAFT copy v0.1

**Admin-only metadata:** working version `0.1-draft`; effective date is unset until approved; operator fields are not substituted with invented values. Do not expose unresolved `[[...]]` tokens as a live contract. In local preview use a prominent “Draft for review — not the final launch terms” notice. The following is original proposed wording; business-specific schedules below remain unresolved.

### 1. About these terms
These terms describe use of the Neighborly platform operated by [[LEGAL_OPERATOR]], whose notice address is [[NOTICE_ADDRESS]]. You can contact us at [[SUPPORT_CONTACT]]. The version and effective date of the terms are shown at the top of the published page. Please read these terms and the Privacy Notice before creating an account or confirming an order.

### 2. Using the platform
Neighborly provides tools for local discovery, community content, service requests and business workspaces. Features and availability may differ by location and account. Use the platform lawfully, provide information that is accurate to the best of your knowledge and keep your sign-in details private. If you act for a business, you must be authorized to do so.

Do not impersonate another person, submit deceptive listings or reviews, harass others, upload unlawful material, attempt unauthorized access or use the platform to facilitate prohibited services. Publish only content that you have the right to share and avoid exposing another person's private information.

### 3. Service requests and agreements
Before confirming a service, review the identified supplier, the description and limits of the work, location, timing, total price, currency, taxes, fees and the cancellation and refund terms presented for that transaction. Correct errors before accepting. Keep a copy of the confirmation and any service agreement.

A service listing is not a guarantee of availability or suitability. Any verification status relates only to the check expressly described; it is not a promise of safety, performance or an unlisted professional licence. A provider remains responsible for accurately describing the qualifications and permissions required for the services it offers.

[[COMMERCIAL_ROLE_SCHEDULE_REQUIRED: identify whether the service contract is with a provider, the platform or another named supplier; who receives payment; responsibilities of each; and applicable category-specific requirements. Do not publish a contradictory “we are only an intermediary and have no responsibility whatsoever” clause.]]

### 4. Charges, subscriptions, cancellation and refunds
Any amount payable, including a recurring charge, must be presented before the relevant purchase is confirmed. Review the transaction's price and conditions rather than assuming a listing price includes every item. Do not confirm a payment that you do not understand or have not authorized.

[[APPROVED_COMMERCIAL_SCHEDULE_REQUIRED: platform fees and taxes; subscription amount/currency/billing period/trial/renewal timing; how cancellation works and when it takes effect; refund/no-show/change rules; exceptions and statutory rights; contact and complaint route. Display this schedule before purchase, not solely in a footer. No policy is created by this draft.]]

### 5. Community content and third-party links
Information posted by users and businesses may be incomplete or change. Do not treat community posts or news links as professional advice. Linked websites have their own content and practices. Report misleading content or suspected abuse through the support channel. You retain your rights in your own content; any licence needed to operate the platform must be defined in a reviewed content policy rather than an unlimited transfer of ownership.

### 6. Personal information and verification
The Privacy Notice explains what personal information is collected, why it is needed, who receives it, relevant choices and how to make a privacy request. Additional information about a verification request must be shown when the information is requested. Do not send identity documents through public posts or general support channels. A completed platform check does not replace a licence or authorization required by law.

### 7. Problems, complaints and account access
If you have a problem, contact us with the relevant account or request reference. Describe the issue without including unnecessary sensitive information. Where an order involves a separate supplier, its identity and applicable complaint route should be shown with the order. You may still use any complaint, regulator, court or other remedy available under applicable law.

[[ACCOUNT_RESTRICTION_AND_APPEAL_SCHEDULE_REQUIRED: specify authorized grounds/process, immediate safety exception, notification and review/appeal owner. Do not silently invent unilateral suspension powers or a response-time guarantee.]]

### 8. Your legal rights
Nothing in these terms excludes or restricts a right, warranty, remedy or responsibility that applicable law does not allow to be excluded or restricted. These terms do not require a consumer to waive protected statutory rights, accept mandatory pre-dispute arbitration, or give up a protected right to participate in a class proceeding.

### 9. Changes and contact
Published revisions must identify their version and effective date. Material changes must be communicated appropriately; where consent or renewed acceptance is required, the updated terms should be presented for that purpose. A later website edit does not by itself establish that you accepted a changed order or a new recurring charge.

For questions or legal notices, contact [[LEGAL_OPERATOR]] using [[SUPPORT_CONTACT]] and [[NOTICE_ADDRESS]].

**Not supplied by this draft:** a governing-law/exclusive-forum clause, liability cap, indemnity, broad “as-is” disclaimer, escrow guarantee, insurance promise, no-refund rule, age limit or marketing consent. These require actual business facts and appropriate review; omitting an invented clause is not a claim that the eventual commercial contract is complete.

## Privacy/KYC requirements before public collection or claims

1. Publish a factual Privacy Notice separate from Terms. Inventory actual profile/contact/location, posts, order/transaction and verification information; collection purpose; mandatory versus optional fields; processors/recipients and cross-border handling; retention/deletion; access/correction/withdrawal/complaint contacts. Do not claim “no sharing”, “Canada-only storage”, “encrypted everywhere”, “never retained” or a fixed deletion deadline without verification.
2. Explain sensitive verification collection at upload time, not only in a footer. The proposed purpose is identity/business/credential review and marketplace abuse prevention, subject to the actual approved workflow. Determine the minimum documents; do not request SIN or full payment-card data as generic KYC.
3. Use private document references and authorized reviewer access; test unauthorized and cross-tenant denial, document download paths, logs, state transitions, rejection reasons and appeal routing. Keep raw documents out of Git, reports and public pages. Record status/reference and reviewer/audit evidence only.
4. Do not auto-approve real KYC or infer transaction eligibility from a draft, unknown, expired or conflicting check. Synthetic admin feature tests are not approval of a real provider. “Verified” labels must state exactly what was checked and what was not.
5. Approve a retention schedule with actual minimum/maximum periods, legal holds and safe deletion; explain why retention after a decision may be needed to allow access/review. A consent checkbox does not authorize disproportionate collection or waive privacy responsibilities.
6. Terms acceptance, necessary service notices and marketing opt-in are separate. Commercial email/SMS requires a documented CASL basis, sender/contact identification and a working unsubscribe mechanism; no prechecked consent or invented all-business exemption.

## Implementation/acceptance checklist

- Public About/Contact routes work without login; legal links work from signup/login, order confirmation and footer on mobile/desktop/keyboard.
- Drafts, unresolved operator tokens and private admin/KYC data do not leak from public CMS endpoints. A published record has an intentional version/effective date; server—not merely the browser—controls which terms apply.
- Do not replace accepted terms in place. Present the approved relevant version before acceptance and retain permitted acceptance evidence. LegalPolicy storage alone and a boolean `agreedToTerms` are not proof of versioned assent.
- Disclose transaction and subscription conditions before confirmation; provide an opportunity to correct errors and retain a copy. General website Terms do not replace required order/subscription disclosures.
- Contact form success means a real authorized delivery or durable intake; no fake success. Retain input on delivery failure. No secrets/ID attachments.
- Existing rights are preserved. Do not offer a forced arbitration/class-action waiver or blanket exclusion of mandatory consumer protections.

## Official source register and current-law limitation

These sources were researched by generic public queries only; no private project material was transmitted. Review date: 2026-10-30. Most official pages expose modification/currency dates that differ from this review date; do not rewrite them as a new publication date.

1. [Ontario: Contracts — best practices and types](https://www.ontario.ca/page/contracts-best-practices-and-types): consumer internet transactions require a clear chance to accept/decline and correct errors; disclosure defects can produce cancellation rights. Exact applicability depends on actual supplier/consumer location and transaction. Draft preserves rights rather than inventing universal cancellation periods.
2. [Ontario: General information about agreements](https://www.ontario.ca/document/business-guide-consumer-protection/general-information-about-agreements): written agreement requirements apply to specified agreement types/thresholds. This is a reason to implement retainable confirmations, not a claim that one footer page suffices for every booking.
3. [Ontario Consumer Protection Act, 2002](https://www.ontario.ca/laws/statute/02c30): relevant areas include consumer-right protections and internet-agreement disclosure/copy/cancellation provisions. Direct open returned403 in this tool; official e-Laws search excerpts were available, including an historical-version URL. Do not rely on the historical /v2 result as a complete current consolidation; final clause-specific review must use the current operative text/regulations.
4. [Ontario Consumer Protection Act, 2023](https://www.ontario.ca/laws/statute/23c23): current official search result checked on this date expressly says NOT YET IN FORCE (enacted December6,2023). Do not describe enactment as commencement or build a launch contract on assumed future regulations. Recheck before launch.
5. [OPC: Guidelines for obtaining meaningful consent](https://www.priv.gc.ca/en/privacy-topics/privacy-for-businesses/appropriate-handling-of-personal-information/collecting-personal-information-and-consent/consent/gl_omc_201805/): emphasize actual information collected, purposes, recipients and meaningful risks; distinguish necessary processing from optional choices. Sensitive/unexpected/risky processing generally calls for express consent. Consent does not make inappropriate purposes acceptable.
6. [OPC: PIPEDA fair information principles](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/): collection minimization, safeguards, openness, access and challenge mechanisms remain distinct operational obligations. PIPEDA applicability must be assessed for actual operations rather than claimed from a route named gdpr.
7. [OPC: Limiting use, disclosure and retention](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/principles/p_use/): keep information for identified necessary purposes, limit employee access and define retention/disposal periods with legal/appeal requirements in mind.
8. [CRTC: CASL — Act, regulations and guidelines](https://crtc.gc.ca/eng/internet/anti/reg.htm): commercial electronic messaging generally requires a consent basis, sender/contact information and functioning unsubscribe. No outreach or subscription email was sent in this task.

## Handoff status

About base copy: READY_FOR_LOCAL_IMPLEMENTATION (subject to actual feature truth and working Contact link). Contact: READY_AS_LOCAL_DRAFT; actual channel/operator facts missing. Terms: DRAFT_NOT_APPROVED_FOR_BINDING_PUBLIC_LAUNCH; local renderer/editor can be implemented now, approved policy schedule and operator facts remain release gates. Privacy/KYC: requirements and truthful-claim review only; no real KYC approval or compliance certification.
