# Phase 8 implementation plan

6 November 2026. Verified Phase 7 source: remote 3d227bce, local e550a5b, common tree 154aa6acce8fa313338f933b2231adc1cc9b4171. Phase 7 is actually live at its separate private Render service, one-time seed disabled. Hosted social/adventure and restart-persistence checks passed; baseline 210/210 regressions reran before Phase 8. Full boss, final responsive and real Android acceptance are still pending. Private PostgreSQL remains available with external allowlist empty, expires 5 December 2026; backup/restore has NOT been performed.

Implement a coherent small-capacity championship milestone in the actual game:

1. Server-controlled UTC event lifecycle, organizer authorization, private/public-practice discovery, real Solo/Duo/Trio/Squad roster registration, immutable registered rosters, ready checks and bounded match rooms.
2. Reuse Phase 6 restricted SQL/Safe Flow and interactive DSA/OS validators. Give equivalent seeded challenges to opponents, own participant tasks, physical terminal proximity and a documented first-completion rule. No question countdown, hidden-case disclosure, arbitrary code or live AI.
3. Support two/four actual teams with semifinal/final advancement, server standings, idempotent results/rewards, separately documented Elo ratings for authorized ranked events and a clearly staged season. Reuse the existing ArenaSimulation for championship survival when feasible; never duplicate combat or fabricate outcomes.
4. Add original championship landmarks/portals and functional in-game hub, terminal workbench, scoreboard/history and Nex rules/recaps. Preserve camera, controls, legacy saves and all existing modes.
5. Add tests for state/schedule/roster/authorization/validation/ties/ratings/rewards/restart, actual independent networking, builds and available rendered checks. Explicitly report missing topics and acceptance gaps. Prepare a separate private frontend and exact new-backend plan; provision no Phase 8 cloud resource without approval.

Design constraints: maximum four teams; at most two opposing teams per bounded room. A squad must use the exact complete existing ready party; no proxy contributions. Equal objective progress at the global event deadline produces a void/cancelled result, not a fabricated winner. Rankings, XP and learning mastery remain separate. Private ordinary-player tournaments do not modify competitive ratings. Scheduled/ranked public organization requires backend-granted organizer permission.

All migrations are additive and local until a separately approved isolated Phase 8 deployment. Preserve Phase 7 process/schema and its deployed source. Seed migration must retain Phase 6/7 durable learning and adventure history when a later schema fork is approved. Scope the delivered milestone around a complete actual tournament loop, and document unfinished long-term topics, capacity and real-device acceptance.
