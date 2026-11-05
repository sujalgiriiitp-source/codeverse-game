# Phase 5 rendered and hosted acceptance — 5 November 2026

The original independent Phase 5 invitation key was recovered when the workspace resumed. It was used without rotating credentials or changing access. Both rejected recovery alternatives remain unapplied.

## Rendered browser sessions

Two real Chrome tabs used different newly registered game accounts on the protected hosted frontend. These are two agent-operated sessions in the same browser/profile, not two human devices or two separate browser profiles.

Observed in the actual UI:

- Both authenticated accounts joined the same private Solo competition; both rosters showed two players/two teams.
- A screenshot visually shows both actual 3D characters side by side in the waiting arena, with the second account's username above its character. No AI opponents are present.
- A room chat message sent in one tab appeared in the other tab's real message log.
- Both players marked ready; organizer start showed the normal eight-second countdown, followed by ACTIVE in both sessions and distinct server spawns [-21,0,18] / [21,0,-28].
- Loot collection enabled the Energy Blaster on the second client. First-client inventory also showed collected match gear.
- A later DOM position sample for the first client was [-12.5567,0,0.8869], changed from its spawn. Browser key tap/press attempts were not a controlled navigation benchmark; canvas focus failed for one Playwright press, and concurrent interaction makes precise attribution inappropriate.
- The second client's actual result screen showed COMPLETE, Knowledge Storm phase 2, health 0, last surviving team, winner ArenaQAOne1105, placements 1/2 and 141 seconds survived. Both had 0 kills, 0 correct and 0 XP. This establishes storm/survival termination and no unearned learning XP, not a PvP elimination.
- Reopening the competition panel showed the second account's persisted complete/placement-2 history row.

No successful browser walkthrough of contested-answer submission, PvP damage, teammate revival or transport reconnection is claimed. Those paths retain separate automated/network coverage. Multiple independent human devices and real Android remain pending.

## Hosted PostgreSQL and socket check

phase5-hosted-checks.json records **11/11 passing functional checks** using two additional independent frontend RealtimeClient sessions against the actual Render/PostgreSQL deployment. It verifies registration/authentication, shared admission, normal ready/countdown/spawn, proximity loot, validated movement inputs from spawn through the building entrance to a terminal, correct answer and 75 XP, duplicate-reward rejection, terminated transport and secure same-room reconnect, deliberate opposing forfeit/winner, stored completed history and a fresh password login retaining 75 XP. There are no injected server coordinates or accelerated production timers. The forfeit is not represented as PvP.

The reproducible owner-invoked script is scripts/verify-hosted-arena.ts; private access JSON stays outside source. First attempt: authentication timed out because the Node socket adapter omitted the environment's HTTPS agent. Second attempt reached the terminal and solved correctly but the harness queried nonexistent GET /api/profile instead of GET /api/me. Both failed artifacts are retained as phase5-hosted-attempt1.json and phase5-hosted-attempt2.json. The corrected script passes; neither failure required a gameplay-server change.

## Other evidence and limits

The original four-client automated integration and eight-client synthetic load remain distinct from rendered acceptance. Eight-client load measured 20.432 seconds, zero errors and a controlled reconnect; p95 tick work 0.248303 ms, snapshot interval 101.685 ms, delayed ping 113 ms. CPU/RSS combine server, clients and PGlite and are not isolated free-Render headroom.

DBMS City was visually rendered with one WebGL canvas, character/HUD/map and no console/graphics errors; DSA Forest was entered; OS Station combat supported an actual weapon pickup. The first 150 DBMS rendered frames reported 59.24 FPS over 2.532 seconds at high quality, not a sustained benchmark. A requested 390×844 viewport override did not change the actual desktop dimensions, so responsive/mobile acceptance was not established and the override was reset.

Configured 4/4/6/8 admission bounds are not a human capacity certification. Real Android, 4–8 human operators, full-duration balance, adverse internet conditions and 12–60 participants remain unverified.
