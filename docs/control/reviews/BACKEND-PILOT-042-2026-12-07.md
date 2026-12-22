# BACKEND-PILOT-042: packaged Flutter visual capacity recovery

2026-12-07 UTC. Bounded executor T3 evidence with exact checked 034
backend and unchanged compiled 040 Flutter bundle. In private headless
Chrome at 390×844, using live Auth and Order routers and a new migrated
synthetic-only PostgreSQL database, real login returned 200 and active
Orders rendered a matching order. Visually verified clicks opened detail,
selected the occupied provider (HTTP 409 CAPACITY_EXCEEDED), then the
alternative (HTTP 200). The conflict screen showed the existing generic
unavailability text and both Select buttons. The final screen showed
CONTRACTED and no offer buttons; SQL confirmed contracted.

Why 041 stalled: actual list envelopes were both empty and the settled
screen showed No active orders. The synthetic matching row lacked the
phase that actual submission/matching uses and the list requires.
Setting the scratch fixture's matching phase to order (and the occupied
row's phase to job) exposed the order. No app or frontend code changed.
Both run namespaces had no egress and both private database/API pairs
shut down without listeners. API cache fallback was used in this runner.

Four viewport screenshots inspected and recorded. No claim for native,
keyboard/a11y, additional viewport, UI-specific capacity wording, entire
request-creation journey, or independent verdict. No deployment,
publication or external output. Lesson: start with settled data and
fixture parity rather than guessing selectors from an empty screen.

Evidence SHA-256:

~~~text
e1efe4e699c3a4a424575fcd937269593778bb10daf9748939aa8962fe0b9064  /tmp/neighborly-pilot-visual-042-EBRO8QFv/browser.log
af1f3719ad7f0590004d96b771160d9dd0ae084d04d5946ebc30554205176c58  /tmp/neighborly-pilot-visual-042-EBRO8QFv/01-list.png
dbd06e0fa8c6e5a07d786aa7c5951d76f00066a37411cef959537071ffd7261c  /tmp/neighborly-pilot-visual-042b-zW7pEaBZ/api.ts
fab75ccd30193e96d0c94117656f6eebc05991093645856c4a805b06095bf3a6  /tmp/neighborly-pilot-visual-042b-zW7pEaBZ/browser.cjs
1776549e5250bec959de742a9b5665cd434ebb55aa42d7ec3c8b7a37ebc17d1d  /tmp/neighborly-pilot-visual-042b-zW7pEaBZ/result.log
8ecb229f2bf6efe68b222cd4d3ccaeb45548a97f1f262a3c928e853fe38b0e86  /tmp/neighborly-pilot-visual-042b-zW7pEaBZ/01-list.png
a7db19f2091f2c9f629975a10bc7a968f6cad29f910cfbf9f060cbd167eba8f7  /tmp/neighborly-pilot-visual-042b-zW7pEaBZ/02-offers.png
619fed889605858376d9cd2ec890f77177b00f91cc981108ea1b0e601b7ea383  /tmp/neighborly-pilot-visual-042b-zW7pEaBZ/03-conflict.png
fa9e9196be6a0bc5f6e6244a2ba19df8e20df2648a70cf30b28cb8cba031f2b3  /tmp/neighborly-pilot-visual-042b-zW7pEaBZ/04-contracted.png
~~~
