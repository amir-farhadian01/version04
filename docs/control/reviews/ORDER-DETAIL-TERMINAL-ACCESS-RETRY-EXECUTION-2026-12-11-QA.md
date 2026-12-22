# QA — Order-detail terminal-access Retry execution

**Verdict:** `T1 PASS (offline widget scope only)`; no release-readiness or broader acceptance verdict.

## Pinned execution evidence

| Item | SHA-256 |
| --- | --- |
| MobileGate execution evidence | `134cf37eb6d04fba037eae42b9d1a124801976328082181c1a99f75a61f5a17a` |
| Approved recoverable patch | `c82a661148a5a31b142ab36a08ad7791ae9b81dcab69db7d622c6845639fbb00` |
| Final screen | `2459c03962e76ddeda17479645aff4a26baa66f7f6b22d0ed536cd5a05e145ae` |
| Final localization | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` |
| Final test | `ffc5db426a79266565652628148c12f95ae6fd7f5b9e7e3768f1aaec9a44be36` |

## Independent static scope check

`git apply --reverse --check` accepted the recorded patch against the final screen/test pair.  The retained isolated scratch candidate compared byte-for-byte equal to those two final files.  Therefore this execution is exactly the recorded two-path patch: the terminal `_accessDenied` branch no longer renders Retry, while the header Back control is outside the hunk.  The generic `_orderError` branch still has Retry and known-empty `_offers.isEmpty` still has Refresh order.

The localization file equals its documented pre-execution hash and is not named by the patch.  It remains dirty versus repository HEAD due to inherited V2 work; that inherited difference is not attributed to this execution.  No unexpected execution hunk was found in the two applied paths.

## Independent focused test

Command, from `flutter_project/`: `flutter test --no-pub test/customer_order_detail_test.dart`.

Exit `0`; **15/15 passed**.  This includes the fake-service terminal 403 case at 320x568 with `TextScaler.linear(2)` for EN and `fr-CA`: localized unavailable copy and Back icon present, both Retry labels absent, one detail read, no framework exception.  Existing tests cover generic failure/Retry and known-empty/Refresh; static source confirms their untouched branches.

## Limits

This is no-network, fake-service widget evidence only.  It does not prove live API/auth behavior, browser/native/assistive-technology behavior, AA2, legal readiness, release readiness, or authorize commit, push, deployment, or further changes.
