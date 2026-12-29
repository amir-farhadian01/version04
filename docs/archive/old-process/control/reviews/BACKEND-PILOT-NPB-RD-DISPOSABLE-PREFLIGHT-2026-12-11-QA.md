# NPB-RD-001 — disposable preflight QA

**Verdict:** `BLOCKED`  
**Reviewer:** independent QA Acceptance  
**Scope:** independent metadata check of the new preflight evidence only. No service, Docker, app, test, migration, network probe, secret/config/current-DB access, or repository write.

## Exact reviewed input

| Input | SHA-256 | Result |
| --- | --- | --- |
| `BACKEND-PILOT-NPB-RD-DISPOSABLE-PREFLIGHT-2026-12-11.md` | `6c804c589b03e3469f688b20b299b3d81671c0b5e012c2dcb2f7fbd62e759483` | Exact hash matched. |

## Independent checks

- The report correctly limits authority to preflight; `DPF-AUTH-001` for an NPB-RD booking/Redis-loss test remains absent and blocked.
- PostgreSQL 16.14 binaries exist at absolute paths `/usr/lib/postgresql/16/bin/{initdb,pg_ctl,postgres}`; they are not on `PATH`. This is executable metadata, not authorization to start them.
- UID `1000` is `amir`; `/tmp` has mode `1777`; no preflight namespace/service identity was created.
- `redis-server` and `redis-cli` are absent. `ss` showed no listeners on candidates `55460` and `56390`, which does not reserve them.
- A default route exists. Read-only `iptables` and `nft` inspection exit codes `4` and `1` do not establish denial of egress. No service or network probe was run.

## Acceptance finding

All `DPF-REV/TARGET/DB/NET/PORT/FIXTURE/SECRETS/AUTH` remain `BLOCKED`; none is PASS. The missing Redis provider and positive enforceable no-egress proof stop this work before instance creation. Docker was not needed to reach this blocked preflight verdict. No booking, runtime or teardown evidence exists; NPB-RD-001 and AA2 remain held.
