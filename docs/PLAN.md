# PLAN: what the team does next

کاوه، مدیرعامل شماره ۱۰، owns this list and proposes the order. The team works on the first task marked NEXT, one at a time.
States: NEXT, WAITING, IN REVIEW (pushed, waits for کاوه), DONE.

## 1. سبز کردن چک‌های GitHub — DONE
Who: `devops`, then `tester` and `reviewer`. Branch: `task/1-green-checks`.
Why: with red checks nobody can tell a new mistake from an old one.
- Docker build in `ci.yml`: bring in the commit on `claud/project-thread-jgyvkz` (loads `config/ports.env` and the `app` profile). If the build then shows a real error, fix that too.
- Release manifest: `migrationCount` and `latestMigration` in `release-manifest.json` are behind `prisma/migrations/`. Read the newest migrations first, then update. Follow `docs/launch/release-runbook.md` for the ledger.
- Flutter: `hasFlag` is deprecated at two places in `flutter_project/test/customer_booking_preview_test.dart` (lines 306 and 453). Use `flagsCollection`, and keep what the test checks.
- Daily copy from Version2: that repository is deleted. Bring in the change of PR 30, which removes the workflow.
Limits: no app code, and no check is skipped or made weaker.
Done when: `npm run release:manifest-check`, `flutter analyze` and `flutter test` pass, the images build with the command from `ci.yml`, and CI and Code Quality are green on the pushed branch.

## 2. تعریف دقیق رزرو — DONE
Who: `scout`, then `product`. Branch: `task/2-booking-spec`. Output: one page, `docs/product/booking.md`.
Compare what the code does today with a complete booking for the customer and the business: choose, request, offer, accept, confirm, change, cancel, full slot, refusal. Mark what works, what is missing and what was never decided. End with small build tasks in order.
Limits: no code changes. Decided already: a full slot is not booked, and the order and its offers stay open.
Done when: every step has a status with a file reference, and Amir has at most three business questions to answer.

## 3. بستن راه رزرو برای کسب‌وکار غیرمجاز — DONE
Who: `backend`, then `tester`, `reviewer` and `security`. Branch: `task/3-booking-eligibility`.
BOOKING-ELIG-002: a provider who stops being eligible can still slip through select-provider, quotes and rebook. Use the same eligibility check in all three.
Limits: do not touch `lib/matching/`.
Done when: a test for each of the three paths fails without the fix and passes with it.

## 4. امن کردن راه‌های دیگر رزرو — DONE
Who: `backend`, then `reviewer` and `security`. Branch: `task/4-safe-booking-doors`.
Guest checkout, walk-in and custom orders follow the same eligibility check. A guest token covers one order. A business moves an order to accepted or later only after the customer chose it, and does not reopen a cancelled one.
Limits: no change in `lib/matching/`, chat, schema or UI.
Done when: every new rule has a test that fails on the old code, and the normal flows still work.

Tasks 5 to 14 come from `docs/product/booking.md`, which says when each one is finished. The first version uses ready package prices only (Amir, 2026-12-26); custom quotes come later.

## 5. برداشتن دکمه Counter-offer در وب — DONE
Who: `web`, then `tester`. The button must not accept an invitation by accident.

## 6. شروع و پایان کار بدون پرداخت آنلاین — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. Show the text for payment by agreement.

## 7. قطعی شدن رزرو با انتخاب کسب‌وکار — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. The contract is optional: only where the business asks for one.

## 8. ثبت درخواست در موبایل — DONE
Who: `mobile`, then `tester`. The request is really sent, with the package price and the text for payment by agreement.
With it, on the server, web and mobile: after an automatic or admin match the customer confirms the business; the business alone cannot.

## 9. پذیرش و رد دعوت برای کسب‌وکار در موبایل — DONE
Who: `mobile`, then `tester`. Also start and finish the work, and approve or reject a sent contract as the customer.

## 10. لغو برای مشتری و کسب‌وکار — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. Before the work starts, with a reason. Stock comes back only when it was really taken, which happens at the start of the work.
With it: the customer can refuse a business that was found for the request and look for another one, and the business is told when the customer picks or confirms it.

## 11. پیام ظرفیت پر — DONE
Who: `web`, `mobile`, then `tester`. Every way to confirm a booking checks the room of the business in the same way.

## 12. رزرو دوباره — DONE
Who: `backend`, `web`, `mobile`, then `tester`. From a finished or cancelled order, with today's price and a new time. The earlier business is asked first when its package takes direct bookings.

## 13. تغییر زمان با پیشنهاد و قبول — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. One side proposes, the other side accepts or declines; until then the old time stays.
With it: only a confirmed booking takes room at its time.

## 14. تست واقعی صفحه‌های رزرو روی وب و موبایل — DONE
Who: `tester`. The whole path, cancel, refusal and full slot, on sample data. Results: `docs/product/booking.md`.

## 15. قانون‌های باقی‌مانده رزرو — first five parts DONE, rest WAITING
Who: `backend`, then `tester`, `reviewer` and `security`. First part (`task/15a-booking-polish`): contact details of the customer only after the choice (`lib/customerContact.ts`), contracts and quotes for the business side only, a declined match ends its contract, and the findings of the screen test. Second part (`task/15b-booking-rules`): who is told of a cancellation, the time of the driver, providers who left, suspended accounts, limits on reasons and proposals, one plan per person, and the full order list on the web. Third part (`task/15c-booking-rules`): a booking keeps the price the customer agreed to (`lib/agreedPrice.ts`). Fourth part (`task/15d-booking-rules`): a suspension and a booking at the same moment, disputes and CRM stages, the states in which a payment or an admin match changes an order, real package ids at guest checkout and walk-in, the types of uploaded files (`lib/uploadedFile.ts`), the total of a custom bundle in its contract, the addresses of an ended delivery, and more bookings in the mobile app. Fifth part (`task/15e-booking-rules`, two changes allowed by Amir): a request that was cancelled or changed is not given to a business, and the business is checked again when a match or an invitation is saved (`lib/openOrder.ts`); the order chat follows the contact rule until the customer picks the business. Still to add, each with a test:
- Decide whether an admin may override the eligibility check in a manual match.
- Rejecting a quote changes only an order that is still waiting. Needed before the quotes router is connected. `routes/quotes.ts` writes contract amounts in cents while contracts use dollars; use one unit first.
- A guest can turn the guest account into a full account after proving the email address.
- A request that starts from one package goes to every business that offers the service. Decide whether it goes to that business first. This is in `lib/matching/`: ask Amir first.
- Looking for another business keeps a database connection while it searches (`lib/matchRefusal.ts`). The matching now guards the order itself, so this can go.
- Saving an admin match and ending the old price and contract in the same step is in `lib/matching/`: ask Amir first.
- A quote changes an order only in the states that allow it.
- The pages for group and repeated sessions of an order let nobody in; repair them with the same rule for who acts for a business.
- Order chat: members with the `client` role and providers who left do not read it, a new business does not read the messages of the earlier one, notes of support stay with support, and errors do not show their cause. These are chat files: ask Amir first.
- A contract draft that is being written while an admin matches another business is not saved for the new one.
- The name on a public profile, the staff who can be assigned to an order, and the reason of a cancellation follow the same contact rule. Also check the older direct requests, tickets and delivery routes.
- The documents of a verification check the type from the content too (`lib/uploadedFile.ts`), and uploads get a limit per account.
- Decide how long a driver reads the exact address after a finished delivery.
- Photos of an order lose their hidden data (place, device) at upload. Decide what happens to photos already stored.
- Subcontracting: its sign-in check never lets anybody in. Repair it together with the role check, and end an assignment when the match ends.
- A contract made from an accepted quote names its sender, so the customer can approve it.

## 16. رمزهای آزمایشی داخل scripts قبل از انتشار حذف شوند — DONE
Who: `devops`, then `security`. Known places: `scripts/p1.1-verify.ts:13`, `frontend/e2e/utils/auth.ts:150`.
The CI secret scan misses single-quoted values; fix it in the same task.
Done when: no password is written in the code, the scan catches a single-quoted one, and CI is green.

## 17. چک انتشار سابقه‌های قدیمی را عوض نکند — DONE
Who: `devops`, then `tester` and `reviewer`.
`release:manifest-check` makes every old ledger entry match the newest migrations. Only the newest entry should have to match.
Done when: adding a migration leaves old entries unchanged and the check passes, with a test for it.

## 18. امتیاز مشتری و امتیاز کسب‌وکار از هم جدا شوند — WAITING, must be finished before public release
Who: `backend`, then `tester` and `reviewer`.
A review by the business about a customer and a review by the customer about the business are two different things. Each order can hold both, and only reviews by customers count in the score and on the page of the business. Probably needs a schema change: ask Amir first.
Done when: both reviews of one order are saved, and a test shows that the score of the business uses only the ones by customers.

## 19. ساختن و فرستادن قرارداد روی صفحه — DONE
Who: `web`, `mobile`, then `tester` and `reviewer`. The business opens the contract on the card of a confirmed booking, changes the starting text and sends it.
Done when: a business writes and sends a contract for a confirmed booking, and the customer approves or declines it, on web and mobile.

## 20. ایرادهای ظاهر وب — DONE
Who: `web`, then `tester` and `reviewer`. Seen on 2026-12-27 when Amir asked to see the app: amounts 100 times too small on the dashboard and in Finance (also the monthly revenue in the mobile app), an empty client list, a bottom bar over the buttons, a painted phone frame and clock.
Done when: these are right on screen at phone size and on a wide screen, with tests.
Seen but not done: the general request limit is 60 a minute for each address, which someone who opens pages quickly reaches (an order then reads "Order Not Found"); long order ids as titles; the empty weather card; time fields cut off in the setup wizard; `CRMPage.tsx` and `HomeScreen.tsx` are used nowhere and still have the old amounts and clock.

## 21. ساده‌تر کردن ظاهر برای مشتری — DONE
Who: `web`, then `tester` and `reviewer`. Amir asked on 2026-12-27 for a more user-friendly look. Home starts with the search and a list of services; empty cards, filters that did nothing and "Coming soon" rows are gone; the customer reaches the orders from Home and Profile; an order shows its service, time and price in place of an id and an invented progress bar; sign-in returns to the page the person came from.
Done when: these pages are right on screen at phone size, with tests. The business pages and the mobile app come after Amir has seen this.
Later: keep the signed-in person the same across open browser tabs; `pages/services/OrdersTab.tsx` (no link leads to it) still has its own status words.

## 22. ظاهر آبی، ساده با نوشتهٔ درشت — DONE
Who: `web`, then `tester` and `reviewer`. Amir did not like the look of task 21, chose this one from three pictures on 2026-12-27 and asked for a light and a dark mode. One set of colours for all pages (`frontend/src/index.css`), a choice of mode in the profile that follows the device until the person chooses, a blue home with the next booking, orders in the bottom bar, an order that starts with its day and time.
Done when: the customer pages are right on screen in both modes at phone size, with tests, and Amir likes them.
Next in the same look: business pages in depth (they have the colours, not yet the simpler layout), then the mobile app.
Seen but not done: a request saved as a draft on the server has no phase, so `GET /api/orders/me` never returns it (set the phase in both places that create drafts, and match old rows). `/services/:id` shows an invented business with "Add to Cart" and must become real or go.

## 23. ایرادهای اکانت، ورود و ثبت‌نام — DONE
Who: `backend`, `web`, `mobile`, then `tester`, `reviewer` and `security`. Amir asked for this on 2026-12-27.
Corrected: people fell out of the mobile app after 15 minutes; a short loss of connection or a second tab ended a web session; the username check and change failed; two people could not have the same name; sign-in with a phone number written another way; the account forms on the web lay under their own shadow, so a tap closed them; forms closed and lost the text when saving failed; sign-in and sign-up lost the page the person came from; business accounts could not open their own profile. New: change the password (web and mobile), changing the email asks for the password and tells the old address, a limit on reset emails per person, a phone number in the profile, "Forgot password" in the mobile app. A reset link is sent only when the email service is set (`POSTMARK_*`, `APP_URL`); until then the page says so.
Done when: these work on screen on web and mobile, with tests.
Several devices at once: task 24. Needs Amir: an email service for password resets.
Seen but not done: an access token stays valid for up to 15 minutes after a password reset; the share link of a profile opens nothing on the web; pictures of posts and stories on mobile do not resolve paths of the server (`ApiService.mediaUrl` does).

## 24. چند دستگاه هم‌زمان، و حفظ اطلاعات کسب‌وکار — DONE
Who: `backend`, `web`, `mobile`, then `tester`, `reviewer` and `security`. Amir asked on 2026-12-27 to do what is needed before starting.
Each device has its own session (`user_sessions`, `lib/userSessions.ts`): signing in somewhere else no longer signs the first device out, at most ten devices. Signing out ends this device only; "Sign out other devices" is in the profile on web and mobile; a new password signs out everywhere. The business routes save only the listed fields of a business (`lib/companyInput.ts`).
Done when: two devices stay signed in, the button signs out the other one, and a business can save only its own details, with tests.

# Before the first real business (meeting of 2026-12-27)
A booking works with sample data. A real business cannot start yet. Tasks 25 to 30 are in this order. Which service and which part of the city come first is Amir's choice; the proposal is home cleaning in fixed packages with three to five businesses.

## 25. کسب‌وکار خودش ثبت‌نام کند — DONE
Who: `web`, `backend`. `/profile/upgrade` creates a business with its place and shows what is left; `/profile/kyc` sends the documents of the person's own business, and sends them again after they were returned.
Done when: a new person creates a business, sends it for verification, and an admin approves it, all on screen.
Not done: the email link and the SMS code of level 1 need a service (Amir). The place of a business cannot be changed on screen yet. The search for a postal code (OpenStreetMap) has to be tried with real codes; the cloud container cannot reach it.

## 26. کسب‌وکار تازه پیدا شود — DONE
Who: `web`, `backend`. A package that leaves its way of booking open is saved as `direct_booking`. Packages saved before stay as they were until somebody saves them again; there are only sample ones. `routes/__tests__/business-sign-up.postgres.integration.test.ts` goes from sign-up to the first request through the routes.
Done when: a business that was just approved receives the request of a customer nearby, without touching the database by hand.

## 27. کسب‌وکار از درخواست تازه باخبر شود — DONE
Who: `backend`, `web`. After every search for a business, `lib/requestNotices.ts` tells each business that holds the request, once. The web shows a bell with the number of new notices, and a notice opens the request.
Done when: a business sees a notice for each new request.
Not done: it is seen only while the app is open, checked every minute. Email needs a service (Amir). The mobile app lists the notice, but it does not open the request. `Notification` has no index on `userId` and `link`: add them with the next database change, before there are many notices.

## 28. درخواست برای کسب‌وکاری برود که مشتری انتخاب کرد — IN REVIEW
Who: `backend`, `web`, then `reviewer`. Amir allowed the change in `lib/matching/` on 2026-12-28. Same branch as tasks 34 to 37.
What: a customer who presses "Book" at a package is connected to that business first. A package at a fixed price is found at once; a business that sends offers is invited alone, for the usual window. When it is full, says no or does not answer, the others are searched and the customer is told on the order page, and with a notice when that happens after sending. Nothing is booked before the customer confirms.
How: the web form sends `packageId`, kept in `Order.customerPicks`; `lib/chosenBusiness.ts`, `packageToAskFirst` and `askedFirst` in `lib/rebooking.ts`, `roundRobinInviteOffer` with `onlyPackageId`, and in `lib/requestNotices.ts` what happens after a no or a silence (also from the timer `scripts/matchingWindowExpiry.ts`). A business asked alone has half of the usual time: 12 hours, 1 hour when urgent, and never more than half of the time until the appointment. The order answers with `rebookedFrom` for both cases, because the mobile app reads that name.
Left out: the mobile form does not send the package yet; the order pages are English until their turn; buying goods alone does not exist.
Third round (Amir's yes on 2026-12-28): `fullPackagesOfChosen` in `lib/chosenBusiness.ts` is read before every invitation, so the chosen business is not invited while it is full, not with another package either and not after a later no. Nothing is saved for it, so it does not see the request.
Known and small: the extra day after an accept is saved just after the accept, not in the same transaction.
Small, older, open: after a no, the search for a fixed price package (`search` in `lib/matchRefusal.ts`, inbox decline in `routes/workspaces.ts`) does not look at the business's own appointments, so it can offer a business that is busy with its own customer; confirming is then refused.

## 29. قوانین، حریم خصوصی و صفحه‌های ساختگی — IN REVIEW, texts WAITING FOR AMIR
Done (`task/29-invented-pages`): the invented business at `/services/:id` is gone, old links open the request form; the link in the confirmation email opens a page that confirms it (`/verify-email`).
Open: sign-up asks people to agree to texts that are not published. The texts need Amir.

## 30. جایی که اپ در اینترنت اجرا شود — test site READY, SERVER WAITS FOR AMIR
Amir allowed a test site on 2026-12-27, about 15 dollars a month, and buys the server and opens the accounts. `deploy/` holds the setup for one server (`deploy/README.md`): only the web server is reachable, HTTPS without a domain at first, a copy of the data before every update. Tried in a container here, from sign-up to a finished booking.
Then, one at a time: the server, Postmark, Twilio, a domain. Real customers need a yes of their own, and before that the texts of task 29 and copies of the data kept outside the server.

## 31. دسترسی‌ها پیش از شروع محکم شوند — DONE
Who: `backend`, then `tester`, `reviewer` and `security`. Found by the security review of task 24.
Who may change which account in the admin panel (`lib/adminRights.ts`), who may change how a business is paid (its owner), what visitors see of a business (`GET /api/companies`), the password before a new way to sign in is added, and a verified business keeps its name.
Done when: tests show each rule.
Before online payment: a payout can be sent twice (`stripe-payout` in `routes/adminPayments.ts` records nothing and sends no idempotency key).
Second part, with task 25: old contracts (`routes/contracts.ts`) only for their two people; a `client` of a business sees nothing of its inside; customers get a rough distance and, only after booking, the phone; lists of staff hold no email or phone.
Not done: a person is added to a business without being asked (an invitation to accept needs the database); a customer who moves a draft around can still learn an address from where the business stops being found (`lib/matching/`, needs Amir); the order chat still accepts a `client` member (chat, needs Amir); an admin can review their own verification; other routes still answer with the text of an internal error; tell the person when a way to sign in is added.

## 32. یک رزرو کامل، از ثبت‌نام کسب‌وکار تا پایان کار — DONE
Who: `web`, `backend`, then `reviewer` and `security`. Done on screen with sample people: sign-up, documents, admin approval, a package, a request, the notice, the confirmed booking, start, finish. Only the confirmation of email and phone was set by hand, because both services are missing (task 30).
Fixed: a request without a position was offered to businesses anywhere, now the postal code or city is looked up (`lib/orderPlace.ts`); a new package shows at once; the form says "From" before the lowest price; the match score, made from the exact distance, is hidden until the customer picks the business.
Later: separate fields for city and postal code would replace reading them out of one line.
Not proven: real answers of OpenStreetMap for Canadian postal codes (the cloud cannot reach it). While it does not answer, a request still goes out without a position. The public `/api/places/current-location` shares its queue.
For task 30: notices about a match, the start and the end of the work need the NATS service of `docker-compose.yml` to run.

## 33. صفحهٔ وضعیت سرویس‌ها — IN REVIEW
Who: `devops`, then `reviewer`. Amir asked on 2026-12-27 for a page that says which service is up on which port. `npm run status` on the laptop, then http://localhost:9099 (`scripts/status-page.mjs`): read-only, reachable from the laptop only. Database and Redis count as connected only when the backend says so.
It runs on the laptop and opens in the Windows browser.

## 34. صفحهٔ اول «امروز نزدیک من» به هفت زبان — IN REVIEW
Who: `backend`, `web`, then `reviewer` and `security`. Part 1 of the first version for Richmond Hill, asked by Amir on 2026-12-28. Branch `task/34-today-near-me`.
Languages: words in `frontend/src/i18n/`, `useLanguage()` in a component, no page text in the code. The shell and the home page are done; every other page stays English and left-to-right until it is moved. New pages use it from the start. The words were translated by AI: a fluent person reads money and legal texts before real users.
Data: `lib/today/`, public at `/api/home/today`, `/places` and `/ask`. Every section has a source and a time, and is hidden when the source is silent. Weather: Environment Canada. Gas: Ontario, average of Toronto. Events: City of Toronto, up to 25 km. Places: Overture Maps, a file written by `scripts/build-places.py`; run it again for newer places.
Done when: a person without an account sees real data on a phone in each language, with no text left over.
Left out: closed roads (the feed of York Region answers 404) and events of Richmond Hill itself (the city refuses automatic reading and asks for permission). The question box stays hidden until `GEMINI_API_KEY` is set, which costs money: Amir decides. It was never tried with the real service.
Changed on the home page: the search moved out (it is in Explore) and the admin's utility links are no longer shown. `ServiceList`, `SearchBox`, `NeighbourhoodBanner` and `UtilityIconsRow` are unused; delete them when Amir agrees.
Seen but not done: after Redis stops for a second, `lib/redis.ts` gives up until the server restarts.

## 35. نوشتن کاری که لازم داری، با جملهٔ خودت — IN REVIEW
Who: `backend`, `web`, then `reviewer` and `security`. Part 2 of the first version. Same branch as task 34. No database change, nothing changed in `lib/matching/`.
What: `/request` (seven languages: text, up to 4 photos, when, address; a visitor writes first and signs in at the end). An admin (owner, platform_admin) sees it at `admin/requests` and connects it by hand to a business with a fixed price. The customer sees the price and confirms.
How: `lib/writtenRequests.ts`. An ordinary order under the hidden service `written-request`, marked `schemaSnapshot.written`, which only the server writes. When the customer or the business says no, it returns to the admin and no other business is asked automatically.
The address: before the customer confirms, the business reads only the text and the area that the admin wrote (`hideContactInOrder`), because no rule finds a street in every language. Photos are written again without the place of the camera (`removePhotoDetails`, package `sharp`).
Done when: writing takes under a minute, the admin sees it, and the exact address reaches only the chosen business.
Left out: the sign-in page and the order page are still English; the mobile app says "no business is available" for a request that waits for an admin; HEIC photos from the mobile app are not cleaned; photos of older uploads still have their details (changing them needs Amir's yes); a photo link keeps working for a business that was refused; free text of ordinary orders in Persian, Chinese, Hindi or Urdu can still show a street before the choice; a booking can be confirmed after its chosen time has passed.

## 36. اکسپلور پر از روز اول — IN REVIEW
Who: `backend`, `web`, then `reviewer` and `security`. Part 3 of the first version. Same branch. No database change.
What: `/explore` opens with "Around you" in seven languages: city events of the next 9 days by day and distance, with a filter. Above them the posts of the app itself, such as "5 free things this weekend". The posts of people stay in the other two tabs, in English for now.
How: `lib/today/explore.ts` (`POST /api/home/explore`) and `lib/today/picks.ts`. A post is a `HomeNewsArticle` of the category `picks` with JSON as its body, which every news list leaves out. An owner or platform_admin makes a draft from the event list at `admin/explore`, chooses 2 to 5 events and publishes. The title is written in the language of the reader.
Done when: Explore is full without any user, and every item has a source. No accounts or posts in the name of people, no photos or texts of others.
Left out: drafts come from the event list by rules, not from AI, so they cost nothing; the "translate" button for posts and requests waits for the AI key; nothing from Richmond Hill itself until the city gives permission. After a start with an empty Redis the first visits see no events for about a minute, until the city's file is read.

## 37. پنل ساده و رایگان کسب‌وکار — IN REVIEW
Who: `backend`, `web`, then `reviewer` and `security`. Part 4 of the first version. Same branch. Database change with Amir's yes (2026-12-28): the table `workspace_customers` and an empty link in invoices and in staff time (migration `20261228200000`). It only adds.
What: `/business/:id` opens with customers, calendar, invoices, prices and the requests from the app, in seven languages. A business adds its own customer by hand, gives them a time, makes an invoice, and sees the commission of the app and its own share next to every price. The other parts are hidden, not removed: the old dashboard is at `/business/:id/full`.
How: `lib/businessPanel.ts` with `routes/businessPanel.ts` at `/api/workspace/:id/panel`, invoices in `routes/invoices.ts` (`workspaceCustomerId`), pages in `frontend/src/pages/business/panel/`. An appointment is a `StaffSlotBlock` with a `workspaceCustomerId`; an app booking cannot be confirmed in that time. The rate that the panel shows is in `lib/appFee.ts`; nothing is charged with it.
Done when: a sample business signs up, adds a customer, gives them a time and makes an invoice, all on screen.
Left out: the search in `lib/matching/` still offers a business that is busy with its own customer, and the customer then reads that the time is taken (changing it needs Amir's yes); changing a customer also changes the name on invoices that were sent, which needs one more column; a removed customer who has an invoice keeps all contact details and the job text of past appointments, also when that invoice is a draft thrown away later; `PUT` of an invoice can set `SENT` or `PAID` without the date; the older `/crm/invoices` routes in `routes/workspaces.ts` still take the totals from the request unchecked; the older PDF of the server cannot write Persian or Chinese names; the app does not send invoices, the owner prints or saves a PDF; appointments are only for whoever writes them; `lib/stripeService.ts` and `lib/orderPayments.ts` still have a fixed 15% that must go before any online payment; the sign-up pages, the requests page and the names of the service kinds are English.

## Conditions for later work
- Online payment: a payment that arrives late never moves started, finished or cancelled work back to `paid`, and is returned when the order was cancelled. A refund entry is written only after the money was really returned. The states are done (task 15, fourth part); a payment that arrives after a cancellation is recorded, but nothing returns it yet. The provider gets the amount in cents while a contract holds dollars: convert once in `routes/orderPayments.ts`. Two payment pages of one order at the same moment must use one payment. Add these rules and their tests before any online payment work.

## 38. صفحه‌های ورود و سفارش به هفت زبان — IN PROGRESS
Who: `web`, then `reviewer` and `security`. Same branch as tasks 34 to 37.
Done: sign in, sign up, forgotten and new password, confirm email, each with a language choice on the page and right to left for Urdu and Persian. Answers of the server become words by their `code` (`frontend/src/lib/authErrorWord.ts`); an unknown answer gets a general sentence, never the English text of the server.
Done too: the order form, the list and the page of an order, with cancelling, another time and the contract. Answers of the server become words in `frontend/src/lib/orderErrorWord.ts`. `pages/order/__tests__/languages.test.tsx` fails when English stays on these pages.
Done too: the public page of a business and its requests page, both rewritten in the plain blue look. "Insured" shows only after somebody checked it. The prices page of the panel also changes the words and the length of a service and stops offering it, so nobody needs the old packages page.
The public answers of the server give only the first name of staff and reviewers (`publicName` in `lib/profileVisibility.ts`), and what businesses wrote about a customer needs a sign-in. Before public release: a neutral name instead of the first part of the email when Google or Apple gives none, and no raw error text in the answers of `routes/businessPage.ts`.
English is the language of everybody until they choose another one, whatever the device speaks (Amir, 2026-12-28).
English only for now: profile, notices, my posts, the sign-up of a business, the contract form of a business, the posts of people. A share button for a profile waits for a public page of a person.
Left out: the chat tab of an order (chat files need Amir's yes), the names of services, categories and their questions (data, not words of the app), the notices; no test covers the `SERVICE_UNAVAILABLE` answer when an order is sent; two people with the same name who sign up in the same moment can collide on the username, and the second one has to try again; the terms and privacy pages, the emails, and the dialogs of the profile (password, edit) are still English.

## 39. بررسی و تعمیر سه پنل — IN PROGRESS
Who: the team, one branch and one small PR for each stage (Amir, 2027-01-01). Goal: customer, business and admin panels work in a real browser, each person sees only what they may, and a new person finishes their work without help.
Done when: the checks of `docs/CHECKS.md` pass, the main paths have lasting tests in `frontend/e2e/`, someone else reviewed, and the screens were looked at.

## 40. نقشهٔ وضع موجود (`docs/product/app-check.md`)
## 41. ورود، رمز و دسترسی — DONE (not in main)
## 42. رفتن از حالت مشتری به کسب‌وکار — DONE (not in main)
## 43. صندوق پیام هر سفارش — IN PROGRESS
Done: a business booked after another one reads only what came after; closed access to generic chat rooms, order chat (`client` members, people who left, support notes, text before masking), provider chat answers and tickets. The rule "only the customer and the business side of the order, plus platform staff" is the team's technical choice, not Amir's decision.
In review: one inbox with unread messages (PR 69). Left: the mobile chat screens; the admin mute does nothing.
## 44. استوری — DONE (not in main)
## 45. تنظیمات — DONE (not in main)
## 46. روان بودن و راحتی — DONE (not in main)

## 47. ظاهر و راحتی تازه (UI/UX) — IN REVIEW
Who: the team (Amir, 2027-01-01). Done when: asking for a job is the first thing on the home page and one tap away on every customer page, empty pages lead to a next step, and the screens were looked at at 390 in light and dark.
