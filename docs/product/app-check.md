# App check: customer, business and admin (2027-01-01)

Code checked: `task/34-today-near-me`, sample data in a disposable database.

## What was run
- Each page below was opened in Chromium at 390 wide (light) and 1280 wide (dark), as guest, customer, business, owner, support, and a customer trying the admin panel: 162 visits, with console and network errors recorded.
- 477 calls to the admin API as guest, customer and business: all refused (401 or 403).
- **Not done yet:** clicking every button; pages that need an id (order, invoice, client, admin user, form builder); mobile app; other roles (employee, `client` member, finance, platform admin).

Severity: 1 dangerous, 2 blocks a task, 3 hurts, 4 small.

## Fixed, waiting for merge
| Sev | Who | What was wrong | Where |
|---|---|---|---|
| 2 | admin | form builder said "not found" for every service; hidden | PR 79 |
| 1 | any signed-in user | read and write every chat room; read tickets by id | PR 62 |
| 1 | `client` member, former employee | read order chat | PR 62 |
| 1 | next business of an order | read the earlier business's chat, also through contracts | PR 62 |
| 1 | support, finance | received the Stripe secret key and webhook secret | PR 63 |
| 3 | customer, business | could sign in to the admin panel and see its empty shell | PR 63 |
| 1 | any signed-in user | write a payment record that counts as "order paid" | PR 65 |
| 2 | business | Settings was "Not Found"; the staff page could switch a person's schedules off | PR 66 |
| 2 | everyone | followers-only stories were open to anyone; the wrong person's story opened | PR 67 |
| 3 | signed in | story viewer had no name or caption; marking a story seen could answer 500 | PR 67 |
| 2 | business, employee | both modes had the same bottom bar; no clear way back | PR 68 |

## Access, probed on the API (2027-01-01, sample data)
| Data | Who gets it | Everyone else |
|---|---|---|
| one order and its chat | its customer, the chosen business (owner, employee), platform staff | refused (guest 401, others 403) |
| a business's panel, customers, invoices, money, members, inbox | its owner and employees | 403, also other businesses, `client` members and platform staff |
| admin lists | support, finance, platform admin, owner | 403 |
| admin decisions (money, verification, public content) | owner, platform admin (commission also finance) | 403 (PR 71, checked by tests) |

## Open, seen in the browser
| Sev | Page | Role | What happens | Steps |
|---|---|---|---|---|
| 2 | admin at 390 wide: users, orders, contracts, payments, moderation, home content | owner, support | page is much wider than the phone (up to 588 px over) | open on a phone width |
| 2 | `/admin/content-moderation` | owner, support | its list call answers 404 | open the page |
| 3 | `/admin/requests`, `/admin/explore` | support | the menu shows them, the server answers 403 | sign in as support, open |
| 3 | `/business/:ws/social` | business (sample provider) | posts call answers 403 | open the page |
| 3 | `/contact`, `/terms`, `/privacy` | everyone | "This page is not ready yet" (texts wait for Amir) | open |
| 3 | `/business/:ws/full` | business | "Coming soon" payment settings in the menu; old dark look in a phone frame on desktop | open on desktop |
| 4 | home, explore, inventory, onboarding | all | several touch targets under 32 px (target is 44) | phone width |

Speed, built web app, slow phone, median of 5 loads, main content (2027-01-01), before task 39 -> task 39 -> PR 77: home 2.75 -> 2.85 -> 2.09 s, explorer 2.82 -> 2.94 -> 2.36 s, sign-in 2.51 -> 2.60 -> 2.04 s, request 2.24 -> 2.29 -> 1.86 s. With PR 77 all are under the 2.5 s target; sample data in the cloud, not a real phone.

Booking a package from a business page: 5 taps (Book, Continue, Continue, Send order, Confirm booking) plus description, address and time. Task 39 did not change this path.

Touch targets: 44 px or more on the customer and business pages measured after sign-in. Admin menu pages: PR 78; detail pages of one user or order not measured.

Browser tests, PR 75 to 79 combined (2027-01-01): 146 of 146 pass on desktop and on phone size, with the mobile web build served on 7357. The old failures came from out-of-date tests; the only app break found among them was the admin crash fixed in PR 75. Missing lasting tests: admin menu by role, customer settings. Explore's post list has English-only words in seven-language mode.

Not checked: wide admin tables on a phone, mobile screens on a device, dead buttons outside the main paths.

## Open, read in the code only (not reproduced)
| Sev | What |
|---|---|
| 2 | forms published by an admin never reach the order wizard: it reads the service's own schema. The hidden builder page also lets an old published version be overwritten, and the server does not check field contents |
| 1 | fixed in PR 65: any signed-in user with an id could read and change a service request |
| 2 | no shared inbox: business Messages shows offers and orders only; customer message list reads old requests |
| 2 | fixed in PR 69 and 74: mobile called chat routes that did not exist, and showed invented chats and reviews |
| 3 | admin "mute" of a chat user is saved but never used |
| 3 | panel Stripe keys are stored as plain text and payments do not read them |
| 3 | fixed in PR 71: support and finance could refund, verify, and change public pages |
| 4 | many routes return the raw error text |
| 2 | fixed in PR 66: no screen for business details and opening hours |
| 2 | the sign-up wizard saves opening hours to another place than the one bookings read |
| 3 | opening hours cannot run past midnight; a new address does not move the map point |

Publishing a story and the Stories tab are on the web (PR 67); mobile is still open. The path from a new customer to an approved business with a price was walked in the browser and works, except that the email check needs an email service.
