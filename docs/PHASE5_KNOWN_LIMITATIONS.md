# Phase 5 known limitations

This release is the compact AlgoArena gameplay milestone, not the complete long-term battle royale specification.

- Configured admission bounds are 4/4/6/8 for Solo/Duo/Trio/Squad. Eight synthetic WebSocket clients are a load test, not eight human players or measured free-Render production capacity. 12–20 and 50–60 are unverified targets.
- The map is a compact procedural flat arena with open-entry buildings, obstacles and subject landmarks. Cinematic air drop, selectable landing, broad vertical terrain, tactical high ground, advanced navigation and a large island are not implemented.
- Arena items reuse verified existing gear and challenge abilities. Armor upgrades, every proposed specialized item and optional debugging revive bonuses are not all implemented.
- Twelve deterministic structured exercises are implemented; the entire proposed DBMS/DSA/OS topic list and general-purpose programming languages are not. No arbitrary submitted code executes. Collaborative source editing and voice chat remain future work.
- Public/private competitions, configurable live lobbies, scheduled starts, scoreboard and personal history are implemented. Global ranked ladders, tournament brackets, durable scheduled-job orchestration and offline tournament notifications are not.
- All competitive instances live in one server process. A restart cancels unfinished matches; completed history and XP persist. There is no hot failover, live-match persistence or horizontally distributed simulation. A disconnected player is protected only by the configured grace period.
- The optional existing-account seed is a nondestructive staging fork. Source Phase 4 data stays untouched; later logins/progress/friend changes do not sync between phases. Independent phase sessions are intentional.
- The free PostgreSQL service expires 5 December 2026. A recovery strategy is documented; no database export or restore is claimed. Durable competition use requires a verified backup and approved migration before that date.
- Adaptive graphics and desktop responsive/touch controls do not establish real Android performance, battery use or WebGL compatibility. Real Android remains unverified. A short DOM graphics sample is not a sustained FPS benchmark.
- Synthetic tests include selected deterministic position fixtures and accelerated timers. They do not replace multi-device playtests, full-duration match calibration, adverse internet conditions or independent security review.
- Basic chat moderation/rate limits/block/report are inherited, not a staffed moderation service. Nex uses predefined explanations, not a live AI integration.
- Private staging retains Vercel Authentication plus the backend invitation gate. The API health endpoint is intentionally unauthenticated and contains no player data. The existing Phase 4 and production deployments remain separate.

Next: complete the remaining browser PvP/revive/contested-learning walkthrough; then recruit 4–8 real devices for full-duration combat/learning/storm balance tests, verify Android on hardware, complete encrypted backup/restore, measure an isolated persistent server under sustained load and only then expand concurrency/infrastructure.
