# AUTH-SESSION-001 — Independent manager QA
2026-10-28; Codex manager, Cline executor, dirty checkout HEAD d453f13. Existing logout transport and SPA navigation only; no policy or role changes.

Scope review: two stores capture bearer before synchronous clear; null token never forged. Profile uses existing React Router navigation instead of hard unload. Focused tests exercise actual Axios adapters/interceptors. Permanent E2E fixed to await login response JSON rather than fire-and-forget capture; no weakened denial assertions. Executor report34lines within65 cap. Unverified PostgreSQL MCP rejected; only explicit disposable PG55440 fixture mutation performed by manager.

| Gate | Independent evidence | Result |
| --- | --- | --- |
| T1 | client store3+API recursion4+adminstore3; manager10PASS; frontend TypeScript+productionbuild0 after Profile fix | PASS bounded case |
| T2 | real isolated API/PG; logout200, held access401, cookie refresh401 | PASS logout case |
| T3 | permanent Playwright desktop+Pixel5 sequential2PASS8.6s; manager separate500ms delayed-dispatch harness200/401/401; admin owner realUI200/401/401 from prior replay | PASS changed journey; broader UI pending |
| T4 | real old bearer and refresh denied; local state clear preserved; existing owner/member denial evidence remains scoped; no role/policy grant | PASS logout boundary |
| T5 |500ms outgoing dispatch survives navigation; network-failure unit preserves local clear; no recursive401 loop; bounded prior API latency evidence excludes new load certification | PASS bounded reliability, no full load claim |

Fingerprint SHA256: client store13A9FD525B45E565D88420A979DE037B990BA0F8EE234BF656842832D127E6CA; admin3A0D85E4A9079B34E36DADEA3BFC8DB30F7D9614C4F5E63C3313C699A3655F21; Profile7A14D019C6B112B40445E3942BE0B9D44F7C89651370CB382EBF08E35CED0052. Permanent spec final hash recorded separately below. Local task transport case verified; whole product remains NOT_ACCEPTED pending workspace/onboarding/font/registration and final cross-surface gates. Best-effort request cannot guarantee server logout on real network loss; distributed revocation requires shared Redis. No release action.
Permanent spec SHA256 1C5106B0916B1A3C28954DCC078043EA9D6EFE2408CEC848192D9971F3A76463
