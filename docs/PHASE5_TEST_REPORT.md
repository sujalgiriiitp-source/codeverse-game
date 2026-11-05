# Phase 5 verification report

Date: 5 November 2026. This report separates automated execution, synthetic networking and rendered acceptance.

## Automated and production artifacts

- Before changes: all 146 Phase 1–4 tests passed.
- Final complete suite: **161 tests, 161 pass, 0 fail, 0 skipped**, 58.610 seconds. Output: phase5-test-output.txt.
- New scope: 14 arena unit/integration tests plus one real HTTP/WebSocket multi-client integration test; all earlier tests retained.
- Frontend strict TypeScript/Vite production build and backend strict TypeScript/esbuild build pass. Output: phase5-build-output.txt.
- Compiled HTTP smoke: all 19 frontend files return 200 and match SHA-256; compiled Node backend health, registration and authenticated profile pass; unauthenticated profile is 401. Evidence: phase5-http-checks.json. This smoke uses loopback and temporary development PGlite, not external PostgreSQL.

New tests cover valid entrances/spawns, all twelve challenge judges and invalid input, readiness/team sizes/scheduling/authorization, global loot uniqueness and exploration inventory preservation, authoritative projectiles/cooldown/shields/cover/friendly fire, knock/revive/range cancellation/squad wipe, first-correct races and XP deduplication, storm damage and draw termination, spectator/relevance rules, injected transaction failure/rollback and retry, all four party sizes/placements, disk reopen/history, restart cancellation and namespace validation.

The real-socket integration uses four independent frontend RealtimeClient instances, real HTTP authentication and TCP WebSocket transports. It verifies private admission, no legacy-route bypass, capacity, actual roster and catalog, input-driven movement and physical pickup, private team pings, real transport reconnection, contested rewards, projectiles, results/history, friendships/invitations and a complete two-team Duo match. Server-only position fixtures shorten the PvP/objective setup; this is not a human browser match walkthrough.

## Synthetic load

Run npm run test:arena-load to reproduce the current eight-client bounded load check. It builds two complete four-player squads through real accounts, friendships, invites, readiness and matchmaking. The measured section lasts about twenty seconds, includes artificial 100–114 ms outbound delay for half the interval and an actual controlled transport reconnect. Evidence and exact metrics: phase5-load-report.json.

CPU/RSS represent one Node process including all clients, the server and development PGlite. Snapshot bytes include their JSON transport payload. These are synthetic local-network measurements, not measured free-Render headroom, eight-human Stage B acceptance, sustained frame-rate testing or a 50–60-player result.

An earlier attempt failed because the synthetic driver's fixed 1/60 input duration oversampled a rounded 16 ms timer. The server correctly rejected 160 input-budget violations. The driver now uses measured monotonic wall time. The failed artifact is retained as phase5-load-attempt1.json; it is not counted as a pass.

## Browser/device and deployment

The separate private Phase 5 preview and Render backend are live. Rendered browser and deployment results are recorded in PHASE5_MULTICLIENT_REPORT.md and PHASE5_DEPLOYMENT_RESULT.md. After workspace recovery, two actual rendered accounts passed shared lobby/avatars, chat, ready/start, loot and observed storm result/history checks. A separate hosted PostgreSQL/WSS script passes 11/11 functional checks, including valid input movement, XP integrity, reconnection and fresh-login persistence. Full browser PvP/revive and Android are still unverified. Phase 4's protected lobby rendered in Chrome with one WebGL canvas, no graphics-error overlay and no page overflow before deployment. This does not validate the Phase 5 match.

Real Android, multiple human operators/devices, unreliable internet packet loss, long 10/18/30-minute sessions, 12–20/50–60 participants and backup/restore acceptance remain pending. No production-readiness claim follows from this test suite.

Continuation verification: restored source built successfully again; all 19 compiled files and compiled backend smoke checks pass. New staging harness strict typecheck passes. Two real rendered account sessions passed bounded acceptance described in PHASE5_MULTICLIENT_REPORT.md. Hosted checks: 11/11 pass; earlier two harness failures retained. No gameplay source changes were made after the 161-test full suite.
