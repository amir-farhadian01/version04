# QA — Order-detail terminal-access Retry scratch candidate

**Verdict:** `ACCEPTED_STATIC_CANDIDATE_ONLY` — not an approval to apply or release.

## Pinned evidence

| Item | SHA-256 |
| --- | --- |
| MobileGate candidate report | `d46ac658498f7227fa31091a0bee4e1fb131f5fbfa7866dca59d8967be085b2e` |
| Recoverable patch | `c82a661148a5a31b142ab36a08ad7791ae9b81dcab69db7d622c6845639fbb00` |
| Current original screen | `06faea10108cffadd424c3fce5fe5933f8d26352bdd0283ae97e90b749839af0` |
| Current original localization | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` |
| Current original test | `8db7160c6c781d19efd73ed88a6791cbe492c22fb3002d9610c2650f8b5d2d5a` |

## Static review

The patch targets only `flutter_project/lib/screens/customer/order_detail_screen.dart` and `flutter_project/test/customer_order_detail_test.dart`.  In the terminal 401/403 (`_accessDenied`) branch it removes the Retry button; the existing header Back is outside the patch.  The generic `_orderError` Retry and the known-empty `_offers.isEmpty` Refresh order remain outside the patch and unchanged.

The added fake-service widget case is limited to 403 at 320x568 with `TextScaler.linear(2)` in EN and `fr-CA`; it asserts unavailable copy, Back icon, absent Retry labels, one detail read, and no framework exception.  It does not claim a live API, authorization bypass, release, browser, native, or assistive-technology result.

The corrected candidate report now records the exact current three original hashes above.  Its retained temporary-copy path is not a Git worktree (no `.git`); the source checkout hashes stayed unchanged during this QA review.

## Limits and required gate

The executor's recorded `flutter test --no-pub test/customer_order_detail_test.dart` result (`15/15`) was **not rerun** by QA and remains `UNVERIFIED` runtime evidence.  A documented, current owner must still release the named inherited screen/test scope before applying anything to the main checkout.  This static acceptance is not that release and does not authorize application, commit, push, deploy, AA2, or a product-release verdict.
