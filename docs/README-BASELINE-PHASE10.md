# CodeVerse

Phase 10 adds the **Nexus** shared 3D hub, **Study Together** rooms, and opt-in
group voice controls. See the [Phase 10 runbook](docs/PHASE10_SOCIAL_UNIVERSE.md)
for local setup, verification, and private staging requirements.

## Phase 9 Practice Bridge

Phase 9 adds a desktop Manifest V3 companion and an authenticated **Profile → External Practice** form for mobile and desktop. Use the [installation and release notes](docs/PHASE9_BROWSER_BRIDGE.md) to build, pair and test the local release. The championship baseline is described below.

A championship milestone inside the existing 3D game. Real accounts register, form complete squads, enter a bounded arena, move through physical terminals, validate their own learning work and advance through server-controlled tournament rounds. Coding Arena and the existing AlgoArena survival engine keep separate results and Elo. All three original worlds, 49 exercises, social features, inventory, Phase 6 labs and Phase 7 adventures remain available.

**Status:** implemented and tested locally; Phase 8 is not deployed. GitHub upload requires destination-specific approval after automatic review rejected the attempted upload. The proposed additional staging service also requires explicit approval. Phase 4–7 hosts and production remain unchanged. Rendered Phase 8 gameplay and Android acceptance are pending; this is not a production-readiness claim.

## Run locally

Use Node 24. In two terminals:

```bash
npm ci
npm run dev:server
```

```bash
npm run dev
```

Open http://localhost:5173 in two independent browser profiles. In PROFILE configure http://localhost:8080 and create/login to separate accounts. Open **CHAMPIONSHIPS**, create a private Coding Arena draft, open registration and register solo. Give the actual invitation code to the second player; that player opens it and registers. The organizer assigns the real matches. Each participant enters their assigned 3D room and marks ready. Approach the active terminal; press E or use its workbench, and solve each of your three tasks. The shared shortcut opens after validated first work. The first complete team advances; the hub shows actual results, history and the next assigned round.

For Duo/Trio/Squad, form the exact existing ready online party of 2/3/4 players first. Only its captain registers the frozen roster. Each match contains two opposing teams (2/4/6/8 players); an event accepts two or four teams. There are no fake players, bots or empty bracket opponents. The global event window covers every round; there is no per-question countdown.

Public practice is unrated. Public scheduled and ranked organization needs existing account UUIDs explicitly granted through backend-only CHAMPIONSHIP_ORGANIZERS. No self-grant endpoint exists. Default grants nobody this role. Rankings use documented team-mean Elo K=24, initial 1000, separate per mode and staging quarter; learning XP/mastery stays separate.

AlgoArena events use the existing actual loot, combat, storm, knock/revive and survival placement implementation. The last surviving team advances; objective counts never replace survival placement. The mode's rules and actual placements are shown separately. Browser PvP/revive inside a championship still needs real-device acceptance.

## Learning and controls

Nine reused restricted labs cover bounded SQL selection/JOIN/grouping, two Safe Flow transformations, binary search, BFS, CPU scheduling and FIFO/LRU paging. DBMS, DSA, OS and mixed pools each assign three owned tasks per person; the OS pool repeats scheduling with another variant. These are the initial pools, not the full requested future topic catalogue. No unrestricted Python/JavaScript, external judge or live AI is connected. Nex provides predefined rules during competition and concept recaps afterwards.

Existing WASD/mouse/touch, jump, sprint, interaction, inventory, chat, combat and adventure controls are preserved. Typing in a championship workbench stops local movement while the networked world continues. Fresh competitive equipment does not overwrite account inventory or offline saves. Learn the original adventure route in [the preserved Phase 7 instructions](docs/PHASE7_README.md).

## Verification and release

```bash
npm test
npm run test:championships
npm run build:all
CODEVERSE_HTTP_REPORT=docs/phase8-http-checks.json node scripts/verify-build.mjs
```

The source archive includes complete versioned source, migrations, tests, built frontend/backend, evidence reports and a verified Git history bundle. It excludes secrets, QA credentials, databases and node_modules. The included prebuilt frontend can be served with `python3 PLAY_GAME.py`; set http://localhost:8080 in PROFILE for a local backend because the packaged default is the proposed Phase 8 staging origin, which is not live.

Read [delivery report](docs/PHASE8_REPORT.md), [architecture and scoring](docs/PHASE8_ARCHITECTURE.md), [test evidence](docs/PHASE8_TEST_REPORT.md), [multiplayer acceptance](docs/PHASE8_MULTICLIENT_REPORT.md), [known limitations](docs/PHASE8_KNOWN_LIMITATIONS.md), [database status](docs/PHASE8_DATABASE_RECOVERY.md) and [exact deployment plan](docs/PHASE8_DEPLOYMENT_PLAN.md).
