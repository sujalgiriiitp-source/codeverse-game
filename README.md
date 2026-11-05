# CodeVerse — Phase 5 AlgoArena

AlgoArena extends the existing Phase 4 React/Three.js game and persistent Node/WebSocket backend with a compact, genuine multiplayer battle royale. All three learning worlds and solo/cooperative gameplay remain available. This is a bounded staging milestone, not a finished 50–60-player release.

Verified on 5 November 2026: **161/161 automated tests pass**, including all 146 Phase 1–4 regressions and 15 new arena tests. Both production builds pass. All 19 compiled frontend files match their HTTP hashes and the compiled backend passes authentication smoke checks. Synthetic networking and rendered browser acceptance are recorded separately in the Phase 5 reports.

## Run

Use Node 24 and two terminals:

```bash
npm ci
npm run dev:server
```

```bash
npm run dev
```

Open http://localhost:5173 in two independent sessions. Select ALGOARENA, open Profile and register or log in using different accounts. Development backend: http://localhost:8080. Passwords need at least 12 characters. Private hosted staging additionally requires the owner's invitation key in Profile; never place this key in a URL or VITE_ variable.

For a two-player test, choose Solo, create a private competition with capacity 2, share its room code with the second account, join and mark both players ready. The host starts the countdown. Each player gets a separate valid spawn and fresh competitive equipment. There are no bot opponents. For Duo/Trio/Squad, assemble full accepted-friend parties, have every member connect and mark ready, then let the leader queue. A match requires at least two complete opposing teams.

Explore the SQL District, Algorithm Forest, OS Sector and Central Core. Physically approach loot or a learning terminal and press E. Submit structured CS solutions to earn tactical abilities while the world and combat continue. The Knowledge Storm shrinks according to the global match schedule. Battle victory comes from the last surviving eligible team, independently of learning XP. An unresolved final deadline produces a draw.

## Implemented milestone

| System | Current behavior |
| --- | --- |
| Lifecycle | Waiting, ready check, countdown, coordinated spawn, active combat, final storm, victory/draw, results |
| Parties | Solo/Duo/Trio/Squad, exact complete teams; admission bounds 4/4/6/8 respectively |
| Competition | Real public queues and discovery; private codes; organizer name, topic, duration, difficulty, capacity and optional future start |
| Combat | Authoritative projectiles, cover, shields, cooldowns, ammo/reload, friendly-fire prevention, knock/revive, elimination and spectator |
| Loot | Designated shared spawns, proximity checks, single ownership, inventory and permitted elimination drops |
| Learning | 12 bounded structured challenges across DBMS/DSA/OS, first-correct team claims, individual contributions and atomic one-time rewards |
| Storm | Server geometry/damage, current and next boundaries, minimap, final deadline |
| Results | Survival placement, eliminations, correct submissions, objectives, XP, concepts and persistent personal history |
| Networking | Existing authentication, tickets, prediction, reconciliation, interpolation and grace reconnect; arena spatial relevance |
| Presentation | Procedural 3D battleground, actual characters, squad health, minimap/map, challenge editor, Nex hints, results and reduced-motion-aware victory |
| Existing game | DBMS City, DSA Forest, OS Station, solo inventory/progress and Phase 4 cooperative/social systems retained |

Challenges use bounded parsers and deterministic judges. They do not execute arbitrary JavaScript, Python or SQL against the application database. There is no per-question countdown. Voice, collaborative source editing, global rankings, tournament brackets, cinematic drops and the full requested topic breadth remain future work.

## Controls

WASD/arrows move, mouse drag looks, Shift sprints, Space jumps, E interacts/loots/revives, left-click fires, R reloads, 1/2/3 equip weapons, Q uses EMP, F deploys a shield, I opens inventory, M opens the arena map, N opens Nex and Escape closes panels. Existing touch joystick/camera, fire, sprint, jump, reload, interact, inventory, abilities, map and chat remain. UI dialogs stop local control input while the server continues. Real Android acceptance is not established by desktop emulation.

## Verify

```bash
npm test
npm run test:arena-load
npm run build:all
CODEVERSE_HTTP_REPORT=docs/phase5-http-checks.json node scripts/verify-build.mjs
```

The load script uses eight independent real WebSocket clients with synthetic inputs and injected outbound latency. Its CPU/RSS include the development database and clients in the same process. It is not an eight-human or production Render capacity result.

## Private staging and persistence

Frontend: a separate Vercel preview with Vercel Authentication preserved. Backend: a separate single-instance persistent Render web service. The prepared render.phase5.yaml references the existing PostgreSQL service and creates a dedicated codeverse_phase5 schema. It does not manage or alter the Phase 4 service, database resource or public schema.

Production requires DATABASE_URL, a dedicated non-public DATABASE_SCHEMA, exact ALLOWED_ORIGINS, PRIVATE_PREVIEW=true and PREVIEW_ACCESS_HASH. Public VITE_REALTIME_URL is compiled into the frontend. No passwords, invitation keys or connection strings belong in source control.

An optional one-time SEED_ACCOUNT_SCHEMA copies account hashes, profiles, inventory, learning, reward history, friendships and blocks nondestructively into the staging schema. Sessions and live rooms are independent. Disable the seed after initial boot. This is a staging data fork: later changes do not synchronize between phases. Live arenas cancel safely on backend restart; completed rewards/history persist. There is no live-room process recovery or distributed server coordination.

The existing free PostgreSQL instance expires **5 December 2026**. Read docs/PHASE5_DATABASE_RECOVERY.md before relying on competitive records. A migration strategy is documented; an actual backup/restore has not been performed.

## Source and reports

Private repository: https://github.com/sujalgiriiitp-source/codeverse-game, branch phase-5-algoarena. Phase 4 and production branches/hosts are preserved. The complete source is available through the private GitHub branch and its authenticated ZIP download. Git history remains in the repository. A separate complete source/prebuilt archive and private owner access file accompany this release. The archive includes dist, build-server, release commit metadata and a Git history bundle. Run npm ci and npm run build:all after cloning.

Private Phase 5 preview: https://codeverse-game-h82lnd2p5-sujalgiriiitp-sources-projects.vercel.app/ (Vercel account sign-in required). The separate Render backend is live and invitation-gated. Its correct address is compiled into this branch's Vercel build. The original independent invitation key was recovered after workspace restoration. Two rendered accounts passed bounded lobby/chat/start/loot/storm/history checks, and the hosted PostgreSQL/socket check passes 11/11. Full browser PvP/revive and Android acceptance remain pending. Existing Phase 4 and production hosts are unchanged.

Read docs/PHASE5_REPORT.md, docs/PHASE5_ARCHITECTURE.md, docs/PHASE5_TEST_REPORT.md, docs/PHASE5_MULTICLIENT_REPORT.md, docs/PHASE5_DEPLOYMENT_RESULT.md, docs/PHASE5_KNOWN_LIMITATIONS.md and docs/PHASE5_DATABASE_RECOVERY.md. Historical Phase 4 documentation is retained, including docs/PHASE4_README.md.
