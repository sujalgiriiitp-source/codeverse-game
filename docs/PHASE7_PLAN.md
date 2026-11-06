# Phase 7 implementation plan

Verified base: remote Phase 6 0f90660 and matching local 62f22de, tree 2ea5c9911a9a60af15ae13b4503b1decc9839e46. Private repository access confirmed. New branch phase-7-adventure. Phase 6 Render Blueprint has no resources and is not deployed. No approval to apply it is inferred from starting Phase 7.

1. Implement a shared event-driven adventure runtime: ten connected missions, fresh physical mechanisms, doors/bridges, checkpoints, three moving/telegraphed bosses and optional recovery events.
2. Reuse bounded SQL and accurate scheduling through shared pure modules. Preserve Phase 6 labs, mastery and all existing world exercises. No arbitrary code or live AI.
3. Add an authoritative Adventure room subtype, additive persistence, validated actions, actual per-player learning roles, deduplicated rewards and reconnect/checkpoint handling. Keep competitive loadouts separate.
4. Integrate offline solo adventures with isolated local saves, physical missions, camera comfort controls, movement/animation states and touch actions. Keep legacy save formats and all existing modes intact.
5. Run original regressions plus mission, boss, networking, route, privacy and persistence tests. Build frontend/backend and perform real-browser testing only where supported. Package source/history/reports and report remaining scope honestly.

Risks: the legacy controller uses 2D obstacles; new vertical tower surfaces require shared prediction/server geometry. Preserve old collider behavior and apply height-aware walls only to the adventure interior. Offline adventure saves must never overwrite legacy exploration saves. A process restart must preserve checkpoints but may reset live encounter health/projectiles. No production or old staging changes; any new host requires a separately reviewed deployment plan.
