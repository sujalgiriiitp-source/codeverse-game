# Phase 6 network and browser acceptance

## Verified automated real-network scenario

Two independent authenticated RealtimeClient instances communicate with the actual Node server over loopback TCP HTTP and WebSockets. They are not AI characters and do not share an account.

1. Register and connect both accounts, create a private two-player learning room, and explicitly join both.
2. Both snapshots contain the two real players.
3. Player A opens Safe Flow; player B is rejected when requesting A's private hint session.
4. A's server-validated solution grants 50 XP; B remains at zero. Both receive learningChanged and current bootstrap XP.
5. The room owner launches an expedition. Each player receives a different own-account DBMS role.
6. A completes SELECT, B completes JOIN. The shared expedition completes, with 125 total XP for A and 75 for B, including a single 25 XP contribution bonus each. Both HUD bootstrap values refresh.
7. Switching server context to arena rejects practice hints. Personal profile XP matches the persisted totals.

A server-owned test fixture places B near JOIN Tower to avoid a long walking route in this test. No client coordinate override endpoint exists. Latency, PvP, revival and reconnect retain the existing automated regression coverage; the new learning scenario is not a new rendered latency or live-host benchmark.

## Browser attempts and limits

The connected browser plugin stopped responding to navigation, tab listing and its troubleshooting-document request. Calls were terminated without performing a deployment mutation. The available fallback cloud browser was opened for the compiled local game, but http://127.0.0.1:4176 returned net::ERR_CONNECTION_REFUSED because that browser could not reach the workspace loopback server. No Phase 6 UI interaction or screenshot is claimed from these attempts.

The previous Phase 5 two rendered account sessions and eight synthetic clients remain historical Phase 5 results. They are not presented as Phase 6 browser or load evidence. Full rendered new SQL/hints/skills/expedition walkthrough, touch input, mobile editor usability and actual Android hardware remain pending. No FPS, battery or 50–60-player result was measured.

After the new protected Vercel preview became READY, the fallback cloud browser reached its Vercel login screen. This confirms the access boundary but does not verify the game rendering. No login, share URL or authentication bypass was attempted. An authorized signed-in browser session and the approved backend are still needed for the new hosted walkthrough.
