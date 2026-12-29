# BACKEND-PILOT-041: packaged Flutter login works; navigation proof incomplete

2026-12-07 UTC. Two bounded executor runs of the 040 compiled web
artifact with exact checked hashes and the 034 routes, real Chrome at
390×844, fresh disposable PostgreSQL and a synthetic owner. Each run
used a new no-egress namespace and migrated its own verified scratch DB.
The unmodified compiled app loaded and real owner login returned 200.
After navigating, Orders rendered its heading, tabs and loading indicator;
the private server logged two successful order list reads. The screenshot
is of loading, not a populated list or contract screen.

The first harness timed out waiting for detail read after matching-card
role lookup. The second tightened the selector to the matching accessibility
label, but it also found no match before the bounded timeout. No order
detail read or selection POST was observed in this packaged exercise, so
do not infer an app failure or a packaged success beyond login/initial
Orders. 039 remains the successful real-HTTP widget recovery evidence.
No app code changed; both private service pairs stopped cleanly. No
release, native or independent acceptance.

Next valid method: after observing both order-list responses, inspect a
settled screenshot/state and the response envelopes before acting; use a
verified visual interaction or report a reproducible app-level gap. Do not
repeat the same semantics locator. Lesson: record visual state after the
async data boundary, not just page navigation.

Evidence SHA-256:

~~~text
06e95a7d83cb80e935a22e3e912eae62b2a3cb560002343a7ee2c27447a205bc  /tmp/neighborly-pilot-packaged-041-ATZMhigY/result.log
0f6aacc585394e32fd61ce238b5f568fadf36f7dac557baf3ecb54adc2c72a3b  /tmp/neighborly-pilot-packaged-041-ATZMhigY/browser.cjs
7fe934230283c37c2dd3b8429cf2e6ca669767ea85f0b638881e329b9e253bb5  /tmp/neighborly-pilot-packaged-041b-1P2oonb1/result.log
a9e252046b9b4b5da534540ae3938cce3deea17de7bf2c619d51ff662838cc6e  /tmp/neighborly-pilot-packaged-041b-1P2oonb1/browser.cjs
5a54a1fa8f1e027b60c8bb05d63b1ce3af8c3a2e8525da32a53c34eae971695f  /tmp/neighborly-pilot-packaged-041b-1P2oonb1/00-orders.png
~~~
