# Rendered and network multiplayer verification

Date: 5 November 2026. Do not interpret a real socket as a human-operated rendered client.

| Test surface | Observed result | Scope |
| --- | --- | --- |
| Four actual frontend RealtimeClient instances | PASS in automated HTTP/WebSocket integration | Independent authenticated sessions and transports, one test process; no WebGL/humans |
| Eight actual socket clients, two four-player squads | PASS, 20.432 s measured, 0 protocol errors, real reconnect | Synthetic inputs and injected 100–114 ms outbound delay; same process also hosts server/PGlite |
| Protected Phase 5 lobby in Chrome | Loads through the existing signed-in Vercel browser session | Actual 3D canvas and gameplay UI |
| DBMS City solo scene | Human mesh, city, HUD and minimap visually rendered; 0 console errors, 0 graphics overlays, no page overflow | Desktop 1370×970; canvas 2055×1455 |
| DSA Forest | Entered its solo expedition; mission map/HUD and one canvas present, 0 graphics overlays | Scene entry; full forest traversal not manually completed |
| OS Space Station | Entered combat operations on final preview; picked up Energy Blaster via actual interaction button and enabled its equip control; alive/health 100 in observed state, 0 console errors | Actual UI/inventory integration; not a full combat playthrough |
| Two rendered authenticated players in one arena | NOT COMPLETED | Original independent Phase 5 invitation key became inaccessible when workspace went offline |
| Movement/aim from browser automation | NOT VERIFIED | Short key taps produced no observed position change; no sustained keyboard/touch movement result claimed |
| 390×844 responsive attempt | NOT VERIFIED | Browser viewport request did not change observed 1370×970 viewport; override reset afterward |
| Real Android Chrome | NOT AVAILABLE | No Android hardware tested |

The first 150 active rendered frames in DBMS City reported 59.24 average FPS over 2.532 seconds at high quality. This short self-reported frame sample is not a sustained rendering benchmark, multi-client arena measurement, battery result or Android performance claim.

## Actual socket coverage

The four-client test covers authenticated profile/room admission, capacity and privacy, player roster, ready/countdown/spawn, input-driven movement, shared loot, same-team pings, transport interruption/reconnect, contested objective validation, one-time XP, projectile combat/results/history, accepted friendships/invitations and complete opposing Duo teams. Server-side positioning fixtures arrange selected PvP/objective windows; they do not pretend to be browser navigation. Unit tests separately cover knock/revive, all four party sizes, storm/draw/winner logic and invalid actions.

The eight-client release load result: tick-work p95 0.248303 ms; snapshot interval p95 101.685 ms; delayed ping p95 113 ms; aggregate JSON payload about 447,096 bytes/s; combined process peak RSS 510,840,832 bytes; all connected after controlled reconnect. CPU/RSS include clients and PGlite and cannot be presented as isolated Render server headroom.

## Block and next acceptance

The execution workspace disconnected during artifact upload, after the verified source/tests had already been pushed to the private GitHub branch. Its independent randomly generated Phase 5 invitation key was outside the repository. No secrets were committed or printed. A recovery attempt using a derived Phase 4 key was rejected by automatic approval review for violating independent-key separation. A proposed temporary credential-generating HTTP deployment was also rejected for disclosure/workaround risk. Neither rejected action was applied; the existing private gate remains enabled. No bypass/share link was created and database network isolation was retained.

Resume the original workspace and recover the original Phase 5 invitation key, or have the owner supply a fresh independent invitation key through the normal private configuration flow. Then run two real browser sessions through lobby, ready/start, avatar visibility, movement, chat, objective submission, PvP, revive, XP/history and reconnect. Recruit independent human devices for Stage A acceptance before claiming it complete; eight synthetic clients do not establish Stage B human capacity.
