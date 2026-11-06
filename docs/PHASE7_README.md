# CodeVerse — Phase 7 adventures

An extension of the actual Phase 6 game: ten event-driven story missions, three original procedural boss models, physical learning mechanisms and bounded authoritative cooperative adventures. DBMS City, DSA Forest, OS Space Station, the original 49 exercises, Phase 6 labs/mastery, social systems, inventory, cooperative combat and AlgoArena remain available. This is an engineering milestone, with full story/boss playthrough and device acceptance still pending; it is not a production-readiness claim.

## Run and play

Use Node 24. In separate terminals:

```bash
npm ci
npm run dev:server
```

```bash
npm run dev
```

Open http://localhost:5173. Press **J** or **ADVENTURE / MISSIONS**, choose a world and launch its first mission. Offline solo works without an account. Follow the objective distance and floor indicator; approach the maintenance kit, interact with E or click/tap its mesh, then operate your own physical mechanism. Restoring it opens an actual door or bridge. Cross the route, fight the defenders and collect the core. Index Recovery also permits escaping the pursuing drones at northern extraction. Subsequent story missions unlock within each world.

For online play, configure http://localhost:8080 in Profile, register/login, and create a private Adventure room with 1–4 slots from the mission board. A second real account joins through Rooms using the actual invite code. All present participants mark ready; the room owner launches. Every assigned participant collects and restores their own mechanism. Boss shield control rotates through the actual roster. No bot substitutes are provided. Hosted invitation-only previews additionally need their owner's private access key, entered in the profile connection form; never add it to a URL or VITE_ variable.

## Story routes

| World | Mission chain | Learning action |
| --- | --- | --- |
| DBMS City | Database Breach → JOIN Tower Infiltration → Index Recovery | Unique/non-null key and foreign-key link; actual Students/Marks JOIN results; ordered lookup and escape |
| DSA Forest | Array Valley Rescue → Binary Search Expedition → Sorting Arena Defense → Graph Maze Escape | Sequential indices; midpoint elimination; adjacent Bubble-sort decisions; FIFO BFS on visible edges |
| OS Space Station | CPU Reactor Failure → Memory Collapse → Deadlock Emergency | Accurate dispatch/Gantt; first-fit and relocation-supported compaction; rollback/restart to break circular wait |

Data Guardian, Algorithm Sentinel and Deadlock Titan move, telegraph and fire real energy projectiles through the existing combat engine. Validated learning exposes each shield for an attack window; later health phases require fresh reasoning. Their attack patterns vary fan size, timing and movement while sharing the same underlying implementation.

## Controls and persistence

Original WASD, mouse camera, jump, sprint, attack, reload, inventory and touch controls remain. C crouches, X while sprinting starts a bounded slide, right mouse/AIM enables the optional aiming camera, J opens the mission board, L opens Phase 6 learning and Escape closes dialogs. Camera sensitivity, follow distance and reduced motion are adjustable in Settings or the adventure board. Low/Medium/High graphics options are available. These are implementations, not measured mobile FPS guarantees.

JOIN Tower has a ground entrance and a real ramp to its upper records floor. Recover both Students and Marks cartridges there before using SQL. Graph Maze uses the existing descent into the underground forest. After finishing a mission, gather at the landing portal [0, 0, 20] to travel between existing worlds. Online world travel requires the owner and all actual participants at the portal.

Offline adventures use the separate codeverse-adventure-v7 save and story inventory. Leaving restores the original exploration save/inventory unchanged. Device progress does not grant account XP. Online first clears award 250 XP per participant only after validated owned learning and shared completion; replay cannot duplicate XP. Saved checkpoints resume with the same real roster; live boss health/projectiles reset. Account history and compatible learning evidence are persisted by the backend.

## Verify

```bash
npm test
npm run test:adventure
npm run build:all
CODEVERSE_HTTP_REPORT=docs/phase7-http-checks.json node scripts/verify-build.mjs
```

See [test report](docs/PHASE7_TEST_REPORT.md), [network/browser acceptance](docs/PHASE7_MULTICLIENT_REPORT.md), [architecture](docs/PHASE7_ARCHITECTURE.md), [known limitations](docs/PHASE7_KNOWN_LIMITATIONS.md), [database recovery](docs/PHASE7_DATABASE_RECOVERY.md) and [deployment status](docs/PHASE7_DEPLOYMENT_RESULT.md). Phase 6 instructions are preserved in docs/PHASE6_README.md.

## Private staging

Branch phase-7-adventure in https://github.com/sujalgiriiitp-source/codeverse-game. The frontend targets a separate invitation-only backend, not an older staging service. render.phase7.yaml prepares one free Singapore Node web service named codeverse-adventure-staging, manual deployment, a new codeverse_phase7 schema and the existing private PostgreSQL connection. It does not manage the existing database resource or change old services. The approved backend is now live at https://codeverse-adventure-staging.onrender.com; use the separately provided private access key. Hosted network/adventure and redeploy-persistence checks passed.

Supply DATABASE_URL privately, DATABASE_SCHEMA=codeverse_phase7, PRIVATE_PREVIEW=true, a new independently generated PREVIEW_ACCESS_HASH and exact ALLOWED_ORIGINS. SEED_ACCOUNT_SCHEMA=codeverse_phase5 is the proposed one-time durable account snapshot because Phase 6 has no live backend; seeding is now disabled after verification. It is not continuous synchronization. Never copy active rooms/sessions or infer fresh XP from local saves. The current free database expires 5 December 2026; no backup or restore has been performed.

No arbitrary Python/JavaScript execution, live AI provider, voice chat or new external coding-profile integration is configured. Existing bounded SQL and accurate scheduling are reused rather than replaced.
