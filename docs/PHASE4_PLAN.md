# Phase 4 plan

Base: saved Phase 3 release d6fa840. Branch: phase-4-multiplayer. Preserve the offline game and production deployment.

- Add a persistent Node/TypeScript WebSocket backend, parameterized PostgreSQL persistence, migrations and a disk-backed PGlite development database. Production requires a PostgreSQL connection; no in-memory stand-in.
- Add password hashing, expiring opaque sessions, single-use authenticated WebSocket upgrade tickets, origin checks, authorization and bounded input/rates.
- Synchronize authoritative input-driven bodies, predict/reconcile locally and interpolate actual remote player snapshots. Reuse existing movement, worlds and combat rules.
- Add friends, 1/2/3/4-person parties, room privacy, ready checks, topic communities, bounded chat/pings, moderation and reconnect grace.
- Validate learning, cooperative roles, restricted challenge submissions, combat, revival and idempotent rewards on the server.
- Add online lobby, avatars, roster, social/learning panels and gameplay integration without replacing offline controls.
- Run regressions, real HTTP/WebSocket multi-session integration, database restart checks and both production builds. Attempt interactive browser acceptance; report its actual scope.

The backend runs as a persistent process/container. Vercel remains the existing frontend host. No production changes or paid provisioning in this development phase.
