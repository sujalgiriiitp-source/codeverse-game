# Phase 5 AlgoArena implementation

Base: preserved Phase 4 local 4d7b0aa; remote 06d4d18 has identical tree. Remote server/server.ts blob a4f346b matches local. Branch phase-5-algoarena created locally and remotely. Baseline: 146/146 tests passed on 5 November 2026.

1. Add a bounded authoritative arena simulation reusing body physics, session validation, projectile weapons and prediction. Keep legacy worlds and rooms intact.
2. Add a compact three-subject battleground, global storm schedule, full-party matchmaking, ready checks, PvP/knock/revive/elimination, spectator and survival-based winner/draw termination.
3. Add contested structured challenges, atomic first-correct ownership, learning rewards, results/history and private/custom scheduled lobbies. No arbitrary code execution or per-question timer.
4. Add 3D scene/HUD/map/editor and responsive controls. Preserve solo and co-op bridges.
5. Verify unit/real-socket integrations and measured synthetic capacities; distinguish these from rendered human/device acceptance. Build and package exact evidence.
6. Use separate protected Phase 5 preview and separate backend process/schema. Never run two processes over Phase 4 room tables. Seed durable account/progress records nondestructively into isolated staging, with independent sessions. Record data migration/backup before the 5 December free database expiry. Existing Phase 4 hosts/credentials remain unchanged.

Initial configured capacity: 4 for Solo/Duo, 6 for Trio, 8 for Squad, always at least two complete opposing teams. These are admission bounds, not human capacity claims. Higher capacity is deferred until measurements justify it. Paid resources require approval.
