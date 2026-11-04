# Actual multi-client report

The real service was exercised with independently authenticated HTTP/WebSocket clients. Every scenario below passed in the full 144-test run.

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
