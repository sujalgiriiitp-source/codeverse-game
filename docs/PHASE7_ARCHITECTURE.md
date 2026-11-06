# Phase 7 architecture

6 November 2026. Additive implementation on Phase 6, not a replacement game.

## Shared runtime and integration

src/game/adventure/catalog.ts defines ten chains, landmarks and three boss types. mechanisms.ts implements bounded, seeded learning operations; runtime.ts validates stages and owns checkpoints, contributions, shield windows and shared encounters. The same pure modules power device solo and authoritative Node rooms. bridge.ts is the narrow integration boundary with the legacy store. Old worlds, learning labs and modes remain separate and callable.

Each run advances through approach, own kit, own mechanism, physical route, encounter and core retrieval. Commands carry the current run/revision. The server resolves the authenticated actor, current room, actual position including height, allowed stage and operation. Client coordinates, actor overrides and completion flags do not grant progress. Late joins are rejected during assigned runs. Capacity remains 1–4. Owner starts only with an alive, connected and ready actual roster. Every roster member supplies an initial mechanism contribution; boss control subsequently rotates.

src/game/adventure/geometry.ts supplies shared collision and walkable surfaces to prediction, reconciliation, backend movement, projectiles and camera. Adventure JOIN Tower uses an enterable lower shell, ramp and upper floor while preserving its tall landmark above. Legacy exploration retains its prior collider. Dynamic route barriers are removed only after all owned roles validate. Graph descent reuses the existing lower forest level.

## Networking and combat

AdventureRoom extends RoomSimulation and existing HTTP/WebSocket authentication, movement, room authorization, bounded inputs, snapshot interpolation, combat, teammate health and revive. Positions are advanced from inputs, never accepted as authoritative coordinates. New optional crouch/slide/aim inputs are bounded in the shared controller; legacy messages remain valid. Typing clears movement/action input, including a slide. Server enemies and damage remain authoritative.

The three bosses are actual mutable Enemy instances. Their original procedural models read live positions/health/shield/telegraphs. Guardian/Sentinel/Titan differ in fan size and movement/timing; all use existing pooled energy bolts, cover collision, damage and health phases. A solved fresh assigned mechanism exposes a shield for 14 seconds, then phases/re-exposure require more learning. A solo player uses the same path without fabricated teammates. Index Recovery also supports actual movement to an extraction target without awarding invented kills.

Grace reconnect preserves an active room/body/run and original roles. Permanent roster loss fails the run. Durable checkpoint resume consumes its source once, keeps immutable learning-proof IDs and requires the exact original real roster. Process restart suspends active adventures; checkpoint replay reconstructs the encounter rather than pretending to restore transient projectile or boss HP state.

## Educational evidence and rewards

The shared SQL module is the existing read-only bounded parser, moved from server to shared code with a server re-export. It evaluates supplied mission tables only; it does not query application PostgreSQL. Mission SQL grades the current sample. Phase 6 labs still use their hidden cases. Shared scheduling preserves arrivals, idle periods, FCFS, non-preemptive SJF/Priority and RR quantum 2.

JOIN, binary search, BFS and CPU scheduling have exact compatible Phase 6 mastery mappings. Other mission variants do not falsely claim equivalent mastery. Initial owned reasoning produces immutable evidence with mistakes/hints/independence; boss resets cannot erase that contribution. Resumes preserve the original proof-run ID. Server rewards atomically persist state, hashed action fingerprint, evidence, first-clear XP, clear history and room status. Duplicate actions/replays do not duplicate account XP or prior mastery. A SQL sample run with an error/wrong result counts as a mistake, preventing a later submission from falsely appearing independent.

Commands are serialized per room, limited to 12 actions/second and persisted daily budgets: 30 starts, 360 actions, SQL 60 executions shared with Phase 6 in UTC. No raw submitted SQL is retained. Own checkpoint/history endpoints require authentication and original participation. Secrets are backend-only. Production requires external PostgreSQL and validated schema isolation.

## Persistence, presentation and performance

Migration 004 adds adventure_runs, adventure_actions, adventure_clears and adventure_learning_evidence with foreign keys, unique constraints and indexes. codeverse_migrations records versions 1–4 so old migrations do not reintroduce an obsolete room-mode constraint on reopen. Existing schemas are not modified by a new phase schema. Initial seed copies durable account/progression/social/completed-arena data, not live sessions or rooms. Phase 6 lab aggregates are not part of this seed path.

Device story state and gear use codeverse-adventure-v7. Original exploration saves are retained byte-for-byte and original inventory is restored on exit. Competitive matches retain their fresh isolated loadout. Local evidence never becomes account XP.

CharacterMachine resolves 18 action/locomotion states through one existing licensed locomotion clip plus damped procedural poses; these are not 18 newly authored animation clips. Priorities prevent a victory pose overriding a knocked player. The camera clips both requested and smoothed segments against actual height volumes and offers aim/reduced-motion options. Quality caps, reused assets, pooled projectiles, lazy world geometry and shared snapshot infrastructure limit additional cost. No measured device FPS or scale claim is made.
