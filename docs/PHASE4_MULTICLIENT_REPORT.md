# Actual multi-client report

The real service was exercised with independently authenticated HTTP/WebSocket clients. Every scenario below passed in the full 146-test run.

| Scenario | Observed result |
| --- | --- |
| Two accounts enter DSA | Same room ID and both profile IDs; capacity rejects extra join |
| Movement and jump | Independent controls yield authoritative changed body/jump snapshots on the other socket |
| Invalid controls | Replayed sequence and coordinate claims rejected; delayed controls remain simulation-bounded |
| Chat/quick commands | Actual authorized socket delivery with block/rate checks |
| Private OS room | Invite code/capacity enforced; owner transfers |
| Reconnect | Same body/membership restored during grace while other client remains |
| Four accounts | Four independent connected profiles share one four-capacity OS instance |
| Ready squad | Real friend request/accept/invite/accept; both ready members matchmake into same room |
| Revival | Distance and continuous timer enforced; other client observes health/status |
| Cooperative roles | Distinct assignments, input-driven travel, correct terminal contributions and JOIN support unlock |
| Shared combat | Real projectiles damage shared enemies; both see the same death/kill state |
| Completion | SQL validation plus three defenders completes objective; both contributors get one 600 XP reward |
| Frontend network class | Two actual RealtimeClient instances predict/reconcile/interpolate/reconnect against backend |

These are automated loopback protocol/engine tests, not human or rendered-browser acceptance. See PHASE4_TEST_REPORT.md for deterministic server fixture controls. The browser could not reach workspace loopback; visible avatars, smoothness, UI, camera/touch and Android remain pending. No FPS claim is made.

Reproduce with npm ci and npm run test:multiplayer. For browser acceptance use PHASE4_ACCEPTANCE.md and separate browser profiles on one staging backend.

## Hosted HTTPS/WSS check (5 November 2026)

Two separate frontend RealtimeClient instances connected to the actual Render service and PostgreSQL database. All ten checks in phase4-hosted-checks.json passed. They include one bounded OS practice instance, server acknowledgements and remote interpolation, real friend/invitation/readiness flow, party/room chat and pings, invalid coordinate rejection, verified 200 XP with replay deduplication, interrupted transport/reconnect, and logout HTTP-token revocation with explicit client disconnect. The adapter supplies the browser Origin and uses the environment's configured HTTPS agent.

This strengthens the protocol evidence; it does not render React, the character meshes or WebGL and does not replace the pending manual acceptance list. The connected Chrome browser became unavailable during hosted preview navigation. Real Android remains untested. Hosted full DBMS cooperation, shared combat and timed revival still have local protocol evidence only. See the deployment result for earlier failed attempts and provider close-frame timing limitations.

Hosted persistence is verified across controlled staging redeploy: the same two account IDs, password logins, friendship, 200/0 XP and exactly one practice reward row remain. See docs/phase4-hosted-persistence.json (or phase4-hosted-persistence.json within this documentation directory). This is not a backup/restore test.
