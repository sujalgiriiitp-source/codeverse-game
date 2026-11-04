# Phase 4 architecture

## Runtime

Vite renders the existing game. src/network/client.ts authenticates by HTTP, obtains a 15-second single-use ticket and opens /socket with it as a WS subprotocol. Reusable session tokens never appear in the socket URL. Access tokens remain in memory; the public backend origin alone is saved locally. Refresh uses an HttpOnly cookie.

server/server.ts validates origins, identity, membership, privacy and rates. server/simulation.ts owns movement, collision, enemies, projectiles, damage, gear, proximity, puzzle reducers and mission state. It consumes contiguous controls at most three fixed 1/60-second steps per 50 ms tick. Extra inputs cannot increase simulation speed. Snapshots target approximately 10 Hz and input batches 20 Hz under an unstalled event loop; these are configured rates, not production performance measurements.

The client predicts with the existing movement rules, drops acknowledged controls and replays pending ones. Remote interpolation targets 100 ms behind receipt. Excessive pending input reconnects/resynchronizes. Terrain and the earned Stack lift share room time. Rendering uses authoritative combat snapshots rather than a second enemy simulation.

The narrow bridge captures solo state on join and restores it on leave. Online progression never writes the solo save. All 104 earlier regression tests pass.

## Social and cooperative gameplay

Friends require recipient acceptance. Party capacity and room membership use locked transactions. Parties support 1/2/3/4 actual players, world/topic selection, invitations, readiness and public discovery. Rooms support public, accepted-friend, private-code and squad privacy. Empty lobby slots are never filled with fake players.

Rooms have a shared encounter and separate authenticated players. Controls never contain authoritative coordinates, XP or damage. Enemy targeting selects the nearest living connected player. Swept projectiles hit walls/enemies/players; friendly fire is disabled. Timed revival needs a living nearby teammate and line of sight throughout. Disconnect retains room/body for 30 seconds; expired owners/leaders transfer and unfinished roles reassign.

DBMS restoration distributes four roles across 2–4 ready participants. Terminal answers require proximity. Final restricted JOIN validation requires prior roles; all four tasks plus three defender kills complete the objective. A single transaction commits room completion and all contributor XP, allowing retry after DB failure. Unique user/reward keys prevent duplicate XP.

Restricted SQL is an allowlisted SELECT/INNER JOIN grammar over fixed educational arrays. Algorithm Steps is bounded SORT ASC. Neither evaluates arbitrary source or queries application tables. Practice rewards are per exercise/language, not a general code-runner sandbox.

## Persistence

| Concern | Tables |
| --- | --- |
| Identity | users, player_profiles, sessions |
| Friends/privacy | friend_requests, friendships, blocks |
| Parties/rooms | parties, party_members, party_invites, game_rooms, room_members |
| Learning | learning_progress, mission_results, player_inventory, achievements |
| Communication | chat_messages, reports |

PGlite is actual disk-backed PostgreSQL for development. DATABASE_URL selects pg.Pool; production refuses embedded fallback. server/migrations/001_init.sql creates the initial schema on startup. It is not a general migration manager.

One server process per database is supported. Startup closes stale ephemeral rooms; durable accounts/social/progress/history remain. Several replicas sharing this database are unsafe: distributed rooms, shared presence and encounter recovery are not implemented. Graceful shutdown flushes inventory; abrupt termination can lose recent unflushed transient resources.

## Security boundaries

SQL uses bound parameters. Passwords use random salts and asynchronous scrypt with a 64 MiB cap. Session hashes, not raw tokens, are persisted. Refresh rotates access and refresh. Origins, one-use upgrades, session expiry, room/role authorization, input sequences, proximity and earned gear are server-checked. HTTP/WS payloads are limited to 16 KiB. Chat is bounded plain text with rate/channel/block checks and React text rendering. Mute is local; block is server-persistent. Reports save target/reason and an optional authorized message reference; public-party teammates can report without an accepted friendship. There is no moderator console.

This is not an independent penetration test. Production needs TLS, exact origins, trusted-proxy design for IP controls, backups, retention/account recovery/deletion, abuse operations, observability and load testing. Arbitrary X-Forwarded-For is not trusted. No external DB or backend was provisioned, and no public-production readiness is claimed.

## Session and persistence hardening

The WS upgrade rechecks the database session after consuming a ticket. Logout revokes issued/in-flight session tickets and rejects further socket actions. Switching accounts closes the prior socket; a replaced session clears its local room and prediction state. Voluntary departures and expired disconnects reassign unfinished roles without erasing completed contributions. Knocked players cannot finalize a mission. Lesson/puzzle completion and XP share one transaction; runtime learning changes follow successful commit, so a failed reward write stays retryable.
