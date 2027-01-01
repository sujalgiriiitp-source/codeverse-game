# CodeVerse — Phase 6 learning engine

A usable learning milestone built on the actual Phase 5 game. DBMS City, DSA Forest, OS Space Station, the existing 49 exercises, accounts, friends, parties, cooperative combat and AlgoArena remain in place. Nine new concepts add server-validated labs, contextual Nex explanations and persistent learning evidence. This milestone does not implement the entire requested DSA/OS expansion.

Verified 5 November 2026: **179/179 automated tests pass** (161 existing regressions + 18 Phase 6 tests). Frontend and Node backend production builds pass. All 19 compiled frontend files match their served HTTP hashes, and the compiled backend passes registration/authentication smoke checks. Two independent real loopback HTTP/WebSocket clients verify assigned cooperative learning and live XP refresh. Phase 6 rendered browser, hosted PostgreSQL and real Android acceptance remain unverified.

## Run

Use Node 24 and two terminals:

```bash
npm ci
npm run dev:server
```

```bash
npm run dev
```

Open http://localhost:5173. In Profile configure http://localhost:8080, create or log into an account, then create AND join a peaceful learning/practice room. For multiplayer, join the same room with a second account and its private invite code. Passwords require at least 12 characters. Hosted private previews additionally require the owner's invitation key; never put it in a URL or a VITE_ variable.

Open **NEX 2.0 · LEARNING LOG** or press L. Approach a cyan lab beacon within 8 metres. Energy Pipeline, Signal Selection and Citizen Query are close to the DBMS spawn. Start a variant, inspect the public data, run its sample and submit against hidden cases. Nex offers four graduated practice hints. Open Skill tree, Daily / review and Team expedition for persistent evidence and assigned cooperative roles. Closing the panel lets you manipulate the actual 3D numbered blocks of an active interactive lab. Existing world missions remain available through their original interactions.

## Implemented scope

| System | Actual behavior |
| --- | --- |
| Nex 2.0 | Contextual predefined educational fallback; four practice hint levels; validated mistakes and revision signals; no external AI connection |
| Restricted coding | Safe Flow bounded filter/map/reduce DSL; highlighted editor, sample run, hidden grading and compile/runtime/result feedback |
| SQL | Bounded SELECT, WHERE, one INNER JOIN, GROUP BY aggregates and selected-column ORDER BY; actual in-memory result tables; application data is inaccessible |
| 3D decisions | Binary midpoint/range narrowing, graph BFS queue/visits, process dispatch and FIFO/LRU page replacement, represented by interactive numbered meshes |
| OS calculations | FCFS, non-preemptive SJF, Round Robin quantum 2 and non-preemptive Priority; arrivals, idle periods, Gantt and waiting/turnaround |
| Mastery | Independent, distinct variants and multiple real UTC review days; XP alone does not establish competence |
| Revision | Due dates with 1/3/7/21/30-day intervals, fresh variants and three category-balanced daily goals; no missed-day penalty |
| Cooperation | 2–4 real connected players, own assigned tasks, shared progress, individual contributions and deduplicated completion bonuses |
| Arena integration | Existing server-validated structured arena answers feed deduplicated learning evidence; practice answers/hints blocked in competition; no new arbitrary-code arena execution |
| Privacy | Authenticated own records, server world/proximity checks, persisted execution quotas, hashed source fingerprints and bounded retention |

No arbitrary Python/JavaScript execution is provided. Language selection identifies the supported language of the current challenge; it is not a general-purpose multi-language runner. SQL never reaches the application database. No live AI, voice, external coding-profile import or new SQL-operated physical bridge is claimed. Read [known limitations](docs/PHASE6_KNOWN_LIMITATIONS.md).

## Controls and verification

Original keyboard, mouse and touch controls remain. L opens the new learning panel, Escape closes it, and the panel pauses local movement/combat input while multiplayer continues. Text areas participate in the dialog focus trap; the mobile editor uses 16 px text and touch targets. These changes have not received real-device acceptance or FPS measurement.

```bash
npm test
npm run test:learning
npm run build:all
CODEVERSE_HTTP_REPORT=docs/phase6-http-checks.json node scripts/verify-build.mjs
```

See [test report](docs/PHASE6_TEST_REPORT.md), [network/browser report](docs/PHASE6_MULTICLIENT_REPORT.md), [architecture](docs/PHASE6_ARCHITECTURE.md), [delivery status](docs/PHASE6_REPORT.md) and [database recovery plan](docs/PHASE6_DATABASE_RECOVERY.md).

## Private staging

Branch: phase-6-learning-engine in the existing private repository https://github.com/sujalgiriiitp-source/codeverse-game. Existing production, Phase 4 and Phase 5 deployments are preserved. render.phase6.yaml prepares a separate free single-instance process and codeverse_phase6 PostgreSQL schema, referencing the current private database without managing that database resource. It must not be applied to a previous service/schema. See [deployment status](docs/PHASE6_DEPLOYMENT_RESULT.md) for the actual deployment outcome.

Set DATABASE_URL privately, DATABASE_SCHEMA=codeverse_phase6, PRIVATE_PREVIEW=true, a new independently generated PREVIEW_ACCESS_HASH, and the exact ALLOWED_ORIGINS. VITE_REALTIME_URL is public frontend configuration. SEED_ACCOUNT_SCHEMA=codeverse_phase5 optionally copies durable account/progression data and completed/cancelled arena history once, without changing the source. Disable seeding after validation. It is a snapshot, not continuous cross-phase synchronization.

The free database expires **5 December 2026**. Backup and migration are planned, not performed. Never include database dumps, invitation keys, account passwords or connection strings in source archives. Historical Phase 5 documentation is preserved in docs/PHASE5_README.md and the original reports.
