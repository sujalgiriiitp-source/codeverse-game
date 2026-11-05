# Phase 6 architecture and security

## Integration

The Phase 5 source tree 01f765214bf3303cabde474088e9ad7a74645ea1 was verified against remote commit 93b36edf088de4d1224064de1bb14390fa8a9ffc and local commit 2b172d3e80f1153e44c10b2417843f4132ad4274. The metadata differs but the source is identical. Development continues on phase-6-learning-engine. Existing worlds, movement, combat, inventory, social authentication and arena code are extended, not replaced.

The game-integrated learning panel uses the existing authenticated RealtimeClient HTTP API. The learning state store clears attempts, feedback and worked hints on account/room change and ignores stale requests. The server validates account, actual room, peaceful mode, alive/connected state, world and distance before lab actions. Accepted submissions broadcast learningChanged and refreshed personal bootstrap records so XP/level changes reach every affected teammate's HUD.

Lab definitions and public protocol live in src/game/learning. Server-only curriculum, hidden cases, bounded interpreters, simulations, mastery and orchestration live in server/learning. Shared definitions contain no hidden expected answers. Practice guides are never served in competitive context. The legacy CODE ROOM is also locked in arena mode to avoid a practice-answer bypass.

## Restricted evaluation

| Engine | Boundary |
| --- | --- |
| SQL | Custom bounded tokenizer/parser over generated in-memory tables; no pg connection, filesystem, eval, process or network API |
| SQL limits | 4,000 source characters, 256 tokens, 8 selected expressions, 64 rows per input table, 20,000 operations, 100 output rows, 12,000 output characters |
| SQL grammar | SELECT, DISTINCT, projections/aliases, one equality INNER JOIN, AND comparisons to constants, GROUP BY, COUNT/SUM/AVG/MIN/MAX, selected-column ORDER BY and LIMIT |
| Safe Flow | INPUT plus at most 12 allowlisted filter/map/order/deduplicate/reduce operations, 64 input values, bounded operands and numeric results; reductions last |
| Mechanisms | Reconstruct state from the server-owned operation trace; validate each next physical operation; no client completed=true or coordinates accepted |
| Grading | Public sample run and seeded hidden cases; compare actual resulting data, not keyword presence; hidden inputs/expected outputs stay server-side |

General Python and JavaScript are rejected. There is no remote sandbox, arbitrary code runner or browser-trusted grading. Compile/runtime feedback refers to these restricted interpreters. Sample results may be displayed; hidden failing inputs and solutions are not returned. The SQL subset is deliberately not full PostgreSQL semantics.

## Persistence and fairness

003_learning_engine.sql adds lab_mastery, lab_attempts, lab_events, lab_daily, lab_expeditions and lab_arena_evidence with foreign keys, ownership indexes and unique constraints. Migration is additive within the chosen schema. No old table or world is removed.

The bounded single-process learning engine serializes requests. Submission evidence, mastery, daily status, expedition contribution and reward ledger update in one database transaction. Source text is not stored: only SHA-256 fingerprints, results and metadata. An exact duplicate submit is rejected; daily concept rewards use a stable unique ledger key. Failed transactions can be retried without invented XP. Competent achievements require independent distinct variants. Existing rewards, inventory and competitive rankings remain authoritative.

Limits: 15 authenticated lab actions per second, existing HTTP/IP controls, 120 attempt starts per UTC day, 60 persisted run/submit calls per UTC day and 240 mechanism steps per UTC day. Opening another session does not reset quotas. On startup, lab event/attempt history older than 30 days is pruned; aggregate mastery and reward history are retained. This cleanup is not a scheduled background service.

Mastered requires three independent successes, three distinct variants and two UTC review days. Any hint, wrong sample, wrong decision or wrong submission removes independent status from that attempt. Increasing review intervals use distinct independent review days. Guided practice stays on a short review interval. These are transparent learning indicators, not a measured retention guarantee.

Expeditions require 2–4 actual connected players. Each assignment is tied to that user; another player cannot submit it for them. Completing every assignment pays each contributor 25 XP once, alongside normal capped personal rewards. Interrupted expeditions can be cancelled by the owner; startup cancels unfinished ones. Live expedition/process recovery and automatic offline role reassignment are not implemented.

Existing correct arena_submissions may create one deduplicated concept-evidence record per user/match/objective. They do not create extra XP or count as independent untimed practice. Existing arena first-correct claims, fresh loadouts and tactical rewards remain. Practice equipment does not automatically grant competitive abilities; the authoritative arena snapshot supplies them.

## Nex and integrations

Nex uses accurate predefined directional, conceptual, different-input worked-example and guided-practice explanations. No authorized live provider is configured; there are no external AI calls or transmission of player context. Free-text prompt injection cannot change a predefined hint or invoke tools. Request budgets and server validation apply to hint requests.

The external platform module defines a future authorized official-API/owner-export adapter contract. Its registry is empty. LeetCode and CodeChef are not connected; no scraping, external credentials, imported rewards or browser extension is implemented.

## Deployment boundaries

Vercel hosts the frontend preview with project authentication preserved. Persistent Node/WebSocket hosting is separate. Phase 6 uses one process and an isolated PostgreSQL schema; no distributed coordination or large-player capacity claim is made. The Blueprint references the existing private PostgreSQL connection on the same Render region without modifying its network access or plan. Optional seeding reads Phase 5 durable records and excludes sessions/live rooms; only completed/cancelled arena history is copied. Later changes do not synchronize between staging forks.
