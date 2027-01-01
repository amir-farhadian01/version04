# App check: customer, business and admin (2027-01-01)

Code checked: `task/34-today-near-me`, sample data in a disposable database.

## What was run
- Each page below was opened in Chromium at 390 wide (light) and 1280 wide (dark), as guest, customer, business, owner, support, and a customer trying the admin panel: 162 visits, with console and network errors recorded.
- 477 calls to the admin API as guest, customer and business: all refused (401 or 403).
- **Not done yet:** clicking every button; pages that need an id (order, invoice, client, admin user, form builder); mobile app; other roles (employee, `client` member, finance, platform admin); speed.

Severity: 1 dangerous, 2 blocks a task, 3 hurts, 4 small.

## Fixed, waiting for merge
| Sev | Who | What was wrong | Where |
|---|---|---|---|
| 1 | any signed-in user | read and write every chat room; read tickets by id | PR 62 |
| 1 | `client` member, former employee | read order chat | PR 62 |
| 1 | next business of an order | read the earlier business's chat, also through contracts | PR 62 |
| 1 | support, finance | received the Stripe secret key and webhook secret | PR 63 |
| 3 | customer, business | could sign in to the admin panel and see its empty shell | PR 63 |

## Open, seen in the browser
| Sev | Page | Role | What happens | Steps |
|---|---|---|---|---|
| 2 | `/business/:ws/settings` | business | 404 Not Found | open the address |
| 2 | admin at 390 wide: users, orders, contracts, payments, moderation, home content | owner, support | page is much wider than the phone (up to 588 px over) | open on a phone width |
| 2 | `/admin/content-moderation` | owner, support | its list call answers 404 | open the page |
| 3 | `/admin/requests`, `/admin/explore` | support | the menu shows them, the server answers 403 | sign in as support, open |
| 3 | `/business/:ws/social` | business (sample provider) | posts call answers 403 | open the page |
| 3 | `/contact`, `/terms`, `/privacy` | everyone | "This page is not ready yet" (texts wait for Amir) | open |
| 3 | `/business/:ws/full` | business | "Coming soon" payment settings in the menu; old dark look in a phone frame on desktop | open on desktop |
| 4 | home, explore, inventory, onboarding | all | several touch targets under 32 px (target is 44) | phone width |

## Open, read in the code only (not reproduced)
| Sev | What |
|---|---|
| 1 | `routes/requests.ts`: a signed-in user with an id can read a request and change its status; `staff`, `developer` and `finance` get every request with emails |
| 2 | no shared inbox: business Messages shows offers and orders only; customer message list reads old requests |
| 2 | mobile calls `/chat/inbox` and `/chat/:id/messages`, which do not exist |
| 3 | admin "mute" of a chat user is saved but never used |
| 3 | panel Stripe keys are stored as plain text and payments do not read them |
| 3 | support and finance can create and delete public pages |
| 4 | many routes return the raw error text |

Story faults and the customer/business mode switch from the request are not checked yet.
