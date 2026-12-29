# Order detail — MobileGate offline inspection

**Status:** `BLOCKED — inherited ownership conflict`  
**Scope:** static inspection of the actual customer order-detail surface and fake-service tests; no preview, edit, test, API or runtime activity.

## Pinned inputs

| Path | SHA-256 | Dirty delta versus HEAD |
| --- | --- | --- |
| `flutter_project/lib/screens/customer/order_detail_screen.dart` | `06faea10108cffadd424c3fce5fe5933f8d26352bdd0283ae97e90b749839af0` | `+77/-21` |
| `flutter_project/test/customer_order_detail_test.dart` | `8db7160c6c781d19efd73ed88a6791cbe492c22fb3002d9610c2650f8b5d2a` | `+245/-3` |
| `flutter_project/lib/l10n/order_localizations.dart` | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` | `+29/-0` |

The actual screen separates generic detail-read failure, offer-read failure, and known-empty offers; no static mislabel was found in those paths. The demonstrated gap is terminal access-denied Retry, as specified by the separate Product & UX handoff. Existing fake-service coverage has no delayed-loading/offer-error or `320×568`/200% EN/fr-CA evidence.

No safe edit is available: all candidate files are inherited dirty and no current owner released them. Smallest next scope after release is the existing fake-service test plus, only if needed, the access-denied branch; it must prove Back remains available, terminal 401/403 has no retry/read call, and temporary failure/known-empty retain their distinct CTAs. No amount, booking, order-open or API outcome may be inferred.
