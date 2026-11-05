# CodeVerse — Phase 4 Multiplayer

The existing React/Three.js learning game now has a real Node/TypeScript WebSocket service: accounts, friends, Solo/Duo/Trio/Squad parties, shared rooms, chat, cooperative combat and persistent server-validated learning. Phase 1–3 solo gameplay remains available.

**Verified:** 146 automated tests pass (104 earlier regressions plus 42 multiplayer tests). Frontend and backend production builds pass. All 19 compiled frontend files pass HTTP/hash checks; the compiled backend passes authentication/HTTP smoke checks. Two rendered multiplayer browsers, Android controls and sustained device performance remain unverified.

Phase 3 production is already live at https://codeverse-game-smoky.vercel.app/ and was not overwritten. Earlier packaging reports saying it was unpublished predate its subsequent deployment. The latest protected Phase 4 frontend and invitation-gated Render backend are live in staging; see docs/PHASE4_DEPLOYMENT_RESULT.md. Ten separate hosted network checks pass; rendered browser and Android acceptance remain pending.

## Run multiplayer locally

Use Node 24 and two terminals in this directory:

```bash
npm ci
npm run dev:server
```

```bash
npm run dev
```

Open http://localhost:5173 in two separate browser profiles or browsers. Choose PLAY ONLINE → PROFILE, use backend http://localhost:8080, and register different accounts. Passwords require at least 12 characters. The endpoint is public configuration; do not put credentials in it.

Create a room in one profile and join from the other. For squads, search the other username, accept the friend request, create a Duo/Trio/Squad and invite that accepted friend. Every member must connect and mark ready before leader matchmaking. Public topic parties and public rooms are discoverable in online panels.

For Database Restoration, select DBMS City and Cooperative Mission, join at least two real players, mark each ready and let the owner start. Complete the assigned Primary Key/JOIN/Index roles near their terminals, defeat three shared defenders, then have the validator submit the matching Restricted SQL at the Primary Key terminal. Contributor rewards commit atomically and once per round.

Without DATABASE_URL, development uses actual PostgreSQL in PGlite, persisted in .codeverse-data. Restart retains accounts, sessions, progress, inventory and history. Combat rooms are process instances and close on restart. Production requires separate PostgreSQL.

## Play the packaged build

Extract the archive and enter CodeVerse_Phase4:

```bash
python3 PLAY_GAME.py
```

This serves the included offline-capable frontend on http://127.0.0.1:5173 without Node. For multiplayer also run npm ci and npm run start:server, then configure http://localhost:8080 in Profile. The compiled server is included; npm installs its dependencies. Use consistent localhost/127.0.0.1 origins if cookie restoration matters.

## Implemented scope

| Area | Behavior |
| --- | --- |
| Identity | Salted scrypt hashes, expiring opaque sessions, rotating HttpOnly refresh cookie, one-use WS tickets, three avatar palettes, privacy |
| Real players | Server-owned positions/health/gear, prediction/reconciliation, remote interpolation, actual lobby teammates, reconnect grace |
| Social | Accepted friendships, invitations, public topic parties, capacities 1/2/3/4, readiness, private/friends/public/squad rooms |
| Worlds | DBMS City, DSA Forest, OS Station with shared exploration and individual server-validated lessons |
| Cooperation | Assigned DBMS restoration roles, recorded contributions, shared weapon support, result and recap |
| Practice | Bounded Restricted SQL/Algorithm Steps, evaluated output, run/submit and one-time XP |
| Combat | Shared AI/projectiles/damage, gear, shield support, EMP, timed teammate revival and recovery |
| Communication | Room/party chat/history, quick commands, pings, emotes, local mute, persistent block and basic reports |
| Persistence | PostgreSQL schema for users, sessions, friends, parties, rooms, lessons, inventory, rewards, badges, chat, reports |

Structured assigned-role missions currently cover DBMS restoration. DSA/OS provide shared exploration, learning, practice and combat. Restricted exercises do not execute arbitrary JavaScript, Python or SQL against application tables. Collaborative source editing and voice chat are future work.

## Validate and deploy

```bash
npm test
npm run build:all
node scripts/verify-build.mjs
```

Frontend: Vercel/Vite, npm ci, npm run build, output dist, Node 24.x. Set public VITE_REALTIME_URL to the HTTPS backend origin before building. Backend: persistent Node/container host with WS upgrades, DATABASE_URL, NODE_ENV=production and exact ALLOWED_ORIGINS. See docs/PHASE4_DEPLOYMENT.md and the prepared Render staging setup in docs/PHASE4_RENDER.md.

Dockerfile.multiplayer and local PostgreSQL Compose are provided but were not container-tested (Docker unavailable). The external pg adapter is exercised by hosted authentication, social, room and XP checks; container execution remains unverified.

WASD/arrows move; Shift runs; Space jumps; E interacts/revives; I inventory; N Nex; Escape local controls; drag looks; wheel zooms. Combat: left-click fire, R reload, 1/2/3 equip, Q EMP, F shield. Existing touch controls remain. Online panels pause local controls while the server continues.

## Source and history

Branch phase-4-multiplayer, base Phase 3 d6fa840c0d8fa8d1dcf5dee6a44abd6c7d9d43cf. RELEASE_COMMIT.txt identifies the packaged commit; codeverse-history.bundle preserves local history.

```bash
git clone codeverse-history.bundle codeverse
cd codeverse
git switch phase-4-multiplayer
```

Private repository verified on 5 November 2026: https://github.com/sujalgiriiitp-source/codeverse-game (owner sujalgiriiitp-source). The original seven Phase 1–4 commits were imported unchanged into phase-4-multiplayer; see the deployment result for remote/deployment details.

Read docs/PHASE4_REPORT.md, PHASE4_TEST_REPORT.md, PHASE4_MULTICLIENT_REPORT.md, PHASE4_ARCHITECTURE.md, PHASE4_ACCEPTANCE.md and ASSET_LICENSES.md. Previous README retained in docs/PHASE3_README.md.

Latest continuation: the private GitHub repository, live Render/PostgreSQL staging and protected Vercel preview are verified. Private staging requires PRIVATE_PREVIEW=true and a SHA-256 PREVIEW_ACCESS_HASH on the backend. Invited players enter the corresponding preview key in Profile; it stays in memory and is cleared on logout or backend change. Never embed this key in a VITE_ variable, URL or source package. Hosting and rendered acceptance status are recorded separately.

Hosted persistence is verified across controlled staging redeploy: the same two account IDs, password logins, friendship, 200/0 XP and exactly one practice reward row remain. See docs/phase4-hosted-persistence.json (or phase4-hosted-persistence.json within this documentation directory). This is not a backup/restore test.
