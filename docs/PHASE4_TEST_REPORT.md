# Phase 4 automated verification

Date: 5 November 2026. Node 24.22.1. Branch phase-4-multiplayer, base d6fa840.

| Check | Actual result |
| --- | --- |
| npm test | 146 passed, 0 failed/cancelled/skipped; about 58.9 seconds |
| Previous regressions | 104 passed within the full run |
| New multiplayer checks | 42 passed, including integration parent |
| npm run build:all | Frontend TypeScript/Vite and backend TypeScript/esbuild passed |
| node scripts/verify-build.mjs | 19 static HTTP 200/hash matches; compiled backend health/register/profile passed; anonymous profile 401 |
| Rendered local browser | Attempted; ERR_CONNECTION_REFUSED to workspace loopback |
| Hosted network/PostgreSQL | Ten hosted checks pass with two independent real HTTPS/WSS clients; see phase4-hosted-checks.json |
| Hosted persistence | Account IDs/password login, friendship, 200/0 XP and a single practice reward survive controlled redeploy |
| Private frontend protection | Anonymous HTTP redirects to Vercel authentication; no bypass used |
| Hosted harness TypeScript | Separate no-emit check passes |
| Docker | Not run; Docker unavailable |
| Android / sustained FPS / load scale | Not measured |

Raw evidence: phase4-test-output.txt, phase4-build-output.txt, phase4-http-checks.json.

## Coverage

multiplayer-unit.test.ts (8): salted password verification, correct rate windows, finite/bounded input, reconciliation/collision, earned lift/room time, remote interpolation, restricted JOIN grammar, bounded algorithm commands.

multiplayer-persistence.test.ts (6): real disk PostgreSQL close/reopen retaining account/session/XP/inventory/lessons; concurrent duplicate rewards/rollback; atomic teammate reward rollback/retry after injected DB write failure; production configuration refusal; all party capacities and public joins.

multiplayer-client.test.ts (2): two actual frontend RealtimeClient instances over real HTTP/WS, prediction, acknowledgements, interpolation/reconnect; endpoint TLS/credential rejection. A Node WS adapter supplies the Origin header. It does not render React/WebGL.

multiplayer-integration.test.ts (18 including parent): authenticated HTTP and four independent fixtures; ticket/origin security; friend duplicate/recipient checks; bounded shared rooms; movement replay/coordinate rejection; delayed controls/jumps; chat/quick/block/rates; private codes/owner handoff; reconnect; four-client OS room; ready friend-squad matchmaking; timed revival; mission owner/readiness/roles; input-driven proximity lessons; shared projectiles/health/kills; SQL-only final validation and duplicate XP; refresh/logout.

multiplayer-hardening.test.ts (6 including parent): logout invalidates pending WS tickets; DB revocation is checked at upgrade; public-party chat reports reference an authorized message; outsiders cannot report that channel; voluntary departure transfers unfinished roles while preserving completed contributions; knocked final validators are rejected. The frontend client test also verifies that switching sessions closes the previous socket and clears the replaced client’s room/prediction state. A lesson-reward write failure rolls back both progress and XP and allows a clean retry.

multiplayer-private-preview.test.ts (2): fail-closed configuration and bounded constant-time hash comparison; missing/wrong key rejection for registration/profile/WS tickets; correct-key actual client socket connection; CORS header support; key cleared on logout/origin change.

Render configuration is prepared with free staging plans, one replica, private database ingress and the invitation gate. Service-level deployment validation remains separate from these local tests. The private CodeVerse repository and native seven-commit history import are verified; the Blueprint was accepted and staging is deployed.

## Exact limits

Connections are real HTTP/WebSocket and database queries use real PostgreSQL. No prerecorded teammate rendering is substituted. The full mission uses two independent clients; the four-player scenario checks shared OS membership/roster, not a human four-player playthrough.

Deterministic server fixture controls arrange knock/invulnerability windows and disable unrelated attacks after the revival test. Lessons use input-driven travel and kill checks use actual projectiles. These fixture changes are not client permissions. The atomic reward test injects a write failure and verifies real transactional rollback/retry.

Loopback delay is not internet packet-loss/jitter testing. No two-rendered-browser pass, Android result, independent security audit, container execution or production load result is claimed. Hosted PostgreSQL is now exercised by the ten separate hosted checks. Passing automated tests is not production certification.

## Separate hosted verification

The 146-test count refers to the local regression suite, not the ten hosted checks. The actual Render/PostgreSQL service and latest Vercel preview are recorded in PHASE4_DEPLOYMENT_RESULT.md. Hosted checks use fresh non-personal QA accounts and the real frontend network class. Earlier failures remain in phase4-hosted-attempt1.json, phase4-hosted-attempt2.json and phase4-hosted-attempt3.json. No secret key, password or session token is included in those reports. Provider server-close-frame timing after HTTP logout is not certified; the UI clears its own session and disconnects explicitly.
