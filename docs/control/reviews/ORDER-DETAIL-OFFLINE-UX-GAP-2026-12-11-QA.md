# Order detail offline UX gap — independent QA

**Verdict:** `ACCEPTED_STATIC` for the Product & UX handoff only.  
**Release verdict:** `BLOCKED`

| Input | SHA-256 | Result |
| --- | --- | --- |
| Product & UX handoff | `7dab75d5a1d8a39f1b6abe1ef9b319d11ccd3b287f14ce7a6c2702117b82ed90` | Exact match. |
| Actual screen | `06faea10108cffadd424c3fce5fe5933f8d26352bdd0283ae97e90b749839af0` | Exact match. |
| Fake-service test | `8db7160c6c781d19efd73ed88a6791cbe492c22fb3002d9610c2650f8b5d2a` | Exact match. |
| Localization | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` | Exact match. |

`_loadOrder` maps only API `401/403` to the access-denied state. That branch presents unavailable copy and Retry bound to the same read; generic read failure has separate failure copy/Retry, while successfully loaded matching orders with no offers present known-empty copy and Refresh order. EN/fr strings and the header Back control exist, but the current 403 test proves concealment only; it does not prove Retry absence or compact/2× EN/fr behavior.

The handoff's MobileGate criterion is therefore accurate and non-duplicative. No test or runtime action occurred. The screen, test and localization files are all inherited dirty; QA cannot attribute them or authorize edits. A named owner must release the exact files before any narrow test/source change. AA2, legal and release holds remain unchanged.
