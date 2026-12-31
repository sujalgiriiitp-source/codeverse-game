# CodeVerse

**Learn computer science by playing inside it.**

CodeVerse is a 3D multiplayer learning game. Instead of reading about
databases, algorithms and operating systems on a flat page, you drop into
living worlds — **DBMS City**, **DSA Forest** and **OS Space Station** —
walk to physical terminals, solve real exercises with your squad, and level
up together.

Built by [Sujal Giri](https://github.com/sujalgiriiitp-source).

[Read the engineering roadmap, device budgets and release checklist](docs/CODEVERSE_ROADMAP.md)

## Play

- **Live now (solo):** https://codeverse-game-smoky.vercel.app/
  The public deployment currently runs the Phase 3 solo experience.
- **Latest code (this branch, Phase 10):** multiplayer, squads, Nexus social
  hub, study rooms and group voice. Production deployment of Phase 10 is in
  progress; until it is verified live, run it locally (below).

## Graphics quality

Choose **Settings → Graphics quality** in the lobby or pause menu.
**Auto** starts at Low on coarse-pointer devices and High elsewhere.
It adjusts resolution, shadows and scene detail during active play. To
lock a preset, choose **Low**, **Medium** or **High**. The browser saves
your choice locally when storage is available. Returning to Auto keeps
the current level until the game has enough fresh measurements.

Auto checks a rolling three-second window of frame times about once per
second. It steps down after five slow reports and up after ten comfortable
reports, with at least 30 active seconds before recovering from a drop.
Loading, pauses and in-game panels interrupt sampling. While Auto is
active, the game canvas exposes the latest average FPS, 95th-percentile
frame time in milliseconds and tier decision in `data-graphics`.

## What's inside

| Area | What you get |
| --- | --- |
| Worlds | DBMS City, DSA Forest, OS Space Station — shared exploration, server-validated lessons |
| Multiplayer | Real accounts, friends, Solo/Duo/Trio/Squad parties, shared rooms, chat, pings, emotes |
| Nexus hub | Shared 3D social hub, Study Together rooms (1–4 seats), opt-in group voice |
| Learning | 49 exercises, restricted SQL / algorithm workspaces, mastery tracking, one-time XP rewards |
| Combat | AlgoArena survival, cooperative combat, shared defenders, knock/revive |
| Championships | Squad tournaments with server-controlled rounds and Elo, separate from learning XP |
| Persistence | PostgreSQL schema for users, sessions, friends, parties, rooms, lessons, inventory, rewards, chat |

Rewards are validated on the server — the client cannot fabricate XP,
progress or match results.

## Tech stack

- **Frontend:** React 19, TypeScript, Three.js, React Three Fiber, Zustand, Vite
- **Backend:** Node 24, TypeScript, WebSockets (`ws`), authoritative game state
- **Database:** PostgreSQL (`pg`); PGlite for zero-setup local development
- **Auth:** salted scrypt password hashes, expiring opaque sessions,
  rotating HttpOnly refresh cookie, one-use WebSocket tickets
- **Deploy:** Vercel (frontend), Render (backend), PostgreSQL database

## Run locally

Use Node 24. In two terminals:

```bash
npm ci
npm run dev:server
```

```bash
npm run dev
```

Open http://localhost:5173 in two separate browser profiles. Under
**Game Hub → Profile**, set the backend to `http://localhost:8080` and create a
separate account in each profile (passwords need at least 12 characters).
Create a room in one profile and join from the other.

Without `DATABASE_URL`, the server uses embedded PostgreSQL (PGlite)
persisted in `.codeverse-data`, so accounts and progress survive restarts.
Production requires a real PostgreSQL database.

## Verify

```bash
npm test          # full test suite
npm run build:all # frontend + server production builds
```

Last verified 17 December 2026 on a clean install: **244 tests — 243 pass,
0 fail** (1 multiplayer test timed out under parallel load and passed on
re-run), and both production builds pass.

## Project structure

```
src/        React + Three.js game client
server/     Authoritative multiplayer server (auth, rooms, combat, learning)
tests/      Automated tests (multiplayer, arena, learning, championships…)
extension/  Phase 9 browser practice bridge (Manifest V3 companion)
docs/       Phase-by-phase architecture, plans and verification reports
scripts/    Build and verification scripts
```

## Documentation

- [Phase 10 — Nexus social universe](docs/PHASE10_SOCIAL_UNIVERSE.md)
- [Phase 9 — Browser practice bridge](docs/PHASE9_BROWSER_BRIDGE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Asset licenses](docs/ASSET_LICENSES.md)

Earlier phase reports live in `docs/` (`PHASE1_*` … `PHASE10_*`).

## Status

CodeVerse is an actively developed startup project. The solo game is live;
the Phase 10 multiplayer production deployment is being set up and will be
announced here only after it is verified with real players. This repository
is private while the product is being built.
