# AlgoArena architecture

## Integration

Phase 5 reuses the Phase 4 session service, social parties, WebSocket protocol, RoomSimulation, shared movement physics, projectile/weapon code, inventory, prediction/reconciliation and Character renderer. ArenaSimulation subclasses RoomSimulation and overrides competitive actions/state; it never writes fresh match gear into exploration inventory. The original room types and all three original worlds remain intact.

Shared src/game/arena/map.ts defines the collision walls, entrances, team spawns, terminals and loot for both the server and ArenaWorld renderer. The compact map uses the existing movement bounds and a flat floor. Subject landmarks provide several approaches and cover, not a large island or vertically layered map.

## Authority and lifecycle

ArenaMatchmaker serializes admission operations. Only eligible party leaders can admit exact complete teams; privacy, codes, blockers, online presence, readiness and capacity are checked by the server. Legacy room endpoints cannot bypass competitive admission. Public queues wait for real compatible opponents. Optional scheduled starts apply to a live lobby; a restart cancels an unfinished instance.

A fixed 20 Hz monotonic server clock owns movement and combat. Limited wall-clock catch-up prevents a delayed event loop granting an unbounded movement budget. Snapshots publish near 10 Hz. Input sequence, duration, speed and aim checks remain active. Clients predict only while alive in an active/final arena and reconcile to acknowledged server state. Remote characters use the existing interpolation.

State transitions are waiting → countdown → landing → active → final → complete, with cancelled for interrupted lobbies. Lobby characters are placed within sight. Landing moves each complete team to a valid shared-map spawn; an eight-second ready countdown and two-second coordinated spawn transition are used in staging. Test timing overrides exist only in in-process tests, not an exposed production environment switch.

PvP reuses weapon cooldowns, energy/ammo, swept projectile segments and map collision. Clients cannot claim hits, health, victory or XP. Friendly fire is disabled. Solo zero-health players eliminate immediately; grouped players knock while recovery is possible. Revive requires a living teammate, range, line of sight and completion of the server timer. Breaking range cancels it. Squad wipes and expired disconnects update eligibility. Spectators can select living players only after elimination and cannot act.

The last surviving eligible team wins. Learning XP never selects the winner. The global 10/18/30-minute schedule drives storm geometry, periodic validated outside-zone damage and the final arena. If multiple teams still survive 30 seconds after the duration target, the match ends as a draw. Finished elapsed time and placements stop changing.

## Learning and persistence

Twelve structured tasks cover keys, restricted JOIN, index DDL, array indexing, insertion-sort steps, BFS, stack operations, binary-search traces, Round Robin, paging, resource order and mutex synchronization. Descriptions and permitted grammars are sent on admission/reconnection, not every snapshot. Judges use bounded deterministic parsing; no application SQL or arbitrary player source executes.

A player must reach an actual terminal while eligible. A correct submission transaction inserts the unique player reward, first-correct objective ownership and submission record atomically. The objective key is (match_id, objective_id), and correct individual submissions are unique by match/player/challenge. Concurrent first-correct claims resolve in the database. Individual correct work receives 75 XP at most once per match/objective; tactical first-claim rewards are independently assigned. Failed transactions leave no partial XP or ownership. Nex provides predefined concept hints, validation feedback and post-match concepts, without live AI claims or editor disruption.

Migration 002 adds arena_matches, arena_participants, arena_objectives and arena_submissions with constraints/indexes. Results commit idempotently. Existing rewards/history and exploration progression remain separate. A backend restart cancels unfinished matches without inventing a winner.

Hosted Phase 5 uses a new process and dedicated schema to avoid the existing startup cleanup closing Phase 4 rooms. Optional one-time nondestructive account seeding copies durable records; source data is never modified. Sessions/parties/rooms remain phase-local. Later account/progress changes are not synchronized. Completed records depend on the expiring staging PostgreSQL instance; see PHASE5_DATABASE_RECOVERY.md.

## Relevance and boundaries

Arena snapshots retain self and teammates, nearby opponents within 26 m, nearby projectiles within 35 m and nearby loot within 26 m. Storm, objective claims and the live scoreboard remain shared. Quick tactical pings go to the same team only. Server-held reconnect grace reserves a participant's identity/team; there is no fake replacement opponent.

Capacity is bounded at 4 Solo, 4 Duo, 6 Trio and 8 Squad participants. Eight synthetic clients were measured, not eight humans. This is a single process without a match broker, Redis, horizontal simulation ownership or global competition rankings. Scaling requires measured device playtests, sustained load, an appropriately sized persistent host, match-instance routing and a durable database plan.
