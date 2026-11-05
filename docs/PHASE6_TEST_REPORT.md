# Phase 6 test and build report

Date: 5 November 2026. Tested source: Phase 6 branch, based on the exact verified Phase 5 tree.

| Check | Actual result | Evidence |
| --- | --- | --- |
| Original baseline | 161/161 passed before Phase 6 changes | Historical Phase 5 report plus initial baseline run |
| Final complete suite | 179/179 passed, zero failed/skipped/cancelled; 70.391 s | phase6-test-output.txt |
| New Phase 6 tests | 18 passed: 17 learning tests and one two-client HTTP/WebSocket scenario | tests/learning.test.ts and tests/learning-network.test.ts |
| Frontend production build | Passed TypeScript and Vite; 2,182 transformed modules; 14.16 s Vite build | phase6-build-output.txt |
| Backend production build | Passed server TypeScript and esbuild packaging | phase6-build-output.txt |
| Compiled frontend HTTP | All 19 files served 200 and SHA-256 matched local artifacts | phase6-http-checks.json |
| Compiled backend HTTP | Health, register, authenticated profile passed; unauthenticated profile returned 401 | phase6-http-checks.json |
| Rendered Phase 6 browser | Not completed: connected browser calls stopped responding; fallback browser could not reach loopback (ERR_CONNECTION_REFUSED); hosted preview then reached the Vercel login wall | PHASE6_MULTICLIENT_REPORT.md |
| Hosted Phase 6 PostgreSQL | Not tested/deployed at this report checkpoint | PHASE6_DEPLOYMENT_RESULT.md |
| Real Android / FPS / large capacity | Not tested; no measurement or capacity claim | PHASE6_KNOWN_LIMITATIONS.md |

New coverage includes real SELECT/JOIN/GROUP BY results and ordering, SQL denial of application tables/functions/DDL/multiple statements, Safe Flow grammar and limits, all nine concepts across eight variants and hidden cases, CPU arrivals/idle/RR ordering/metrics, FIFO versus LRU hit recency, four Nex hint levels, wrong-run independence, distinct-variant/multi-day mastery, due review, ownership/world/proximity/competitive/language restrictions, duplicate submissions and daily XP, persisted execution quota, balanced daily assignments and no missed-day penalty, individual cooperative roles/fair XP, transactional rollback, arena evidence deduplication/no extra XP, disk reopen persistence, source privacy and HTTP authorization/spoofed coordinates.

The two-client scenario uses real TCP HTTP and WebSocket transports and the frontend RealtimeClient. It verifies two player rosters, unauthorized cross-account attempt rejection, learningChanged events, personal and expedition XP, and refreshed bootstrap XP for both clients. A server-only position fixture shortens the second player's travel to JOIN Tower; it is explicitly not a client capability or rendered traversal test.

Issues corrected before the final run: selected-column ORDER BY resolution, a JSX brace, a test harness that created without joining a room, immediate XP HUD bootstrap updates, practice precision restoration and authoritative arena precision snapshots, and context validation after asynchronous quota checks. Earlier failed runs are not counted as passes.

PGlite-backed tests execute PostgreSQL-compatible migrations and transactions locally. They do not establish hosted PostgreSQL schema seeding or a backup/restore result. Passing automated tests do not establish production readiness or real-device usability.
