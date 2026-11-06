# Phase 7 network and rendered acceptance

6 November 2026.

## Actual independent network clients

The automated adventure integration starts a real Node HTTP/WebSocket server and two separately authenticated RealtimeClient sessions using real TCP sockets. A third authenticated outsider verifies late-join rejection. No bots represent players and no server teleport/health fixture is used in this network test.

The two clients join the same private DBMS room, receive both participants, mark ready and launch through the owner. Client input prediction plus authoritative walking moves both from spawn into Citizen Archives. Forged position/completion and non-owner launch requests fail. Both collect their own kit and operate their own key/foreign-key mechanism. An actor field cannot operate a teammate's role. One socket actually disconnects/reconnects and retains its original mission contribution. The route opens only after both contributions. Both walk onward and fire real server-validated projectiles into shared defenders, retrieve the core and receive exactly 250 account XP in live bootstrap/HUD state. A repeated completion request is denied. Own persistent history is checked.

The existing suite also retains independent network checks for movement, delay handling, replay rejection, chat/block/rate limits, invite privacy, ready squads, four-client capacity, shared combat, proximity/channel revive, reconnect and AlgoArena. These are automated network observations, not two rendered human play sessions.

Other adventure unit/room tests explicitly use fixtures for travel/enemy defeat to check stages, boss phases, four-participant health scaling, checkpoints, SQL quota, rollback and reward deduplication. They are not presented as genuine traversed playthroughs.

## Rendered and device acceptance

Local Chrome browser navigation to http://127.0.0.1:4177 failed with ERR_CONNECTION_REFUSED: this browser could not reach workspace loopback. No WebGL render, human controls, visual remote avatar, sustained FPS or Android success is inferred from that attempt. Hosted preview acceptance is recorded separately in PHASE7_DEPLOYMENT_RESULT.md if performed.

Still required: two rendered devices/accounts in one deployed adventure; visible remote avatars, camera/tower/ramp traversal, role interaction, actual boss attack readability and full completion; phone touch/keyboard/layout; network interruption during combat; sustained Low/Medium FPS and battery; hosted PostgreSQL state/restart. Do not mark these accepted based only on source tests or HTTP asset hashes.

## Actual protected hosted solo browser check

The protected Phase 7 preview at runtime commit 2057f9b7bdfaa1adf8c090413a1ae354f33d98e4 opened in the already connected Chrome session without changing Vercel authentication. Actual Three.js WebGL, avatar, DBMS geometry and HUD rendered at the normal desktop viewport and a 390×844 browser override.

Using the visible virtual joystick, the player physically walked from [0, 0, 17] around the Archive's exterior wall through its southern entrance, recovered the kit with the visible Interact button, and walked to the key terminal. The rendered sample contained a repeated student name. Choosing the wrong name socket produced the correct unique/non-null feedback without advancing; selecting students.id and then marks.student_id → students.id advanced the validated trace and opened the physical route (stage 4/6). No state injection, coordinate override or teleport was used.

Save checkpoint and leave, actual page reload, then Continue local checkpoint restored the learned route and resumed at the encounter checkpoint (stage 5/6 with rendered shared-engine defenders). This verifies a partial solo journey and actual local checkpoint reload, not mission completion, boss victory, account XP, two rendered clients or real Android. Brief keyboard automation is not treated as sustained desktop movement acceptance. No browser error/warning was captured in the first learning interaction check.

The 390×844 inspection exposed navigation over the dialog and stacked controls overlapping gameplay. A subsequent UI-only patch isolates modal overlays and compacts adventure HUD/control groups while preserving menu access. That patch received a fresh frontend/backend production build and compiled HTTP verification; final rendered layout outcome is recorded in the deployment report. Sustained FPS/battery was not measured.

Final UI patch acceptance boundary: after the responsive build, the connected browser stopped responding and its troubleshooting-document request stalled. The final protected preview was then opened in the fallback cloud browser, which reached Vercel Login. No bypass was created. The UI patch's final visual recheck is therefore pending; the earlier actual solo observations remain valid for the shared gameplay implementation.

## Actual approved hosted network acceptance

After approval, the separate private Phase 7 backend was deployed to Render with external PostgreSQL. Ten social/network regression checks passed over actual HTTPS/WSS. Two further independent clients completed the first cooperative adventure using actual input movement and projectile damage, received 250 XP each and rejected duplicate completion. No server travel/health fixtures were used. After the seed-disabled live redeploy, four QA accounts retained practice/adventure XP, friendship, clear history and Phase 6 learning availability. See phase7-hosted-*.json. These are real automated network sessions; two rendered devices and the full boss playthrough remain pending.
