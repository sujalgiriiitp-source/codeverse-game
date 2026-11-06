# Phase 7 deployment status

6 November 2026. Private staging only. No production promotion or prior service replacement occurred.

## GitHub and source identity

Private repository: https://github.com/sujalgiriiitp-source/codeverse-game
Branch: phase-7-adventure. Both pushes actually succeeded with expected-head leases and preserved the existing remote parent/history.

| Change | Remote commit | Corresponding local commit | Matching source tree |
| --- | --- | --- | --- |
| Adventure implementation and 210-test evidence | 2057f9b7bdfaa1adf8c090413a1ae354f33d98e4 | 52675c6dd693f47c7f21c8249c8343105a6018a3 | 20db219a1f11fa171b29622e329a3e7c75dbac46 |
| Responsive UI polish and rendered solo observations | 089854e35c161d4e3ad946355437ba8567f14eaa | 54dc0cdabcf61850d50880789690a31838e7c700 | d29151e3f984746a442bfee1dff990daa3f30e12 |

The remote Phase 6 parent is 0f90660582d297873bee8ac20e051beef72e95d4, corresponding local base 62f22debed5172d29217d416c35b41ddd26d945f, common tree 2ea5c9911a9a60af15ae13b4503b1decc9839e46. Different commit metadata is disclosed rather than pretending those IDs are identical. A later report-only commit does not change runtime behavior; RELEASE.json records the final source identity.

## Protected frontend

Final Vercel preview: **READY**
https://codeverse-game-ag9qmbcg0-sujalgiriiitp-sources-projects.vercel.app/
Deployment: dpl_GE9WG1o2nABDAC8JBCSCPVsFmV6H. Runtime commit: 089854e. Preview target (target null), not production. The platform build took about 33 seconds. Existing project authentication is still enabled for all previews. No bypass or share URL was created.

Earlier Phase 7 preview: https://codeverse-game-pggr3y83r-sujalgiriiitp-sources-projects.vercel.app/ at 2057f9b, deployment dpl_7FU4xmgKzBJE99EAru8YqKkbsmtx. In the connected Chrome session, that version actually rendered WebGL, accepted joystick movement, kit collection and learning interactions, opened a route and resumed the checkpoint after reload. This is a partial solo journey, not full mission/boss or multiplayer acceptance.

The phone viewport check exposed overlapping navigation/control groups; the final runtime includes a UI-only fix and a fresh successful local production build/HTTP check. The connected Chrome session subsequently stopped responding, including its troubleshooting request. The fallback cloud browser opened the final preview and reached Vercel Login. Authentication was preserved. Consequently the final responsive fix has not received a rendered recheck, and full story, two rendered devices, Android and sustained FPS remain pending. No login or protection bypass was attempted.

## Approved and deployed persistent backend

The user explicitly approved the reviewed plan on 6 November 2026. Blueprint exs-dbmntau7bikc73biemtg applied sync exe-dbmo3qmgekts73e24k2g. Automatic sync remains false. The one new free Singapore Node service is **live**:
https://codeverse-adventure-staging.onrender.com
Service: srv-dbmp8lajnfac73b4910g. Dashboard: https://dashboard.render.com/web/srv-dbmp8lajnfac73b4910g

Initial live deploy: dep-dbmp8lqjnfac73b4926g (6 November 2026, 08:49:11 UTC). The service actually built remote report commit 5f7ca5a615e42c93c13e70657f16c59cbf2412ed; runtime is identical to 089854e. It binds port 10000 and health reports PostgreSQL, privatePreview=true and protocol 1. It uses codeverse_phase7 and the existing PostgreSQL private connection. A new independent invitation key was generated outside source; only its digest is in backend configuration. ALLOWED_ORIGINS is the exact protected Phase 7 frontend origin. The owner receives the key in a separate private access file; it is not in a URL, source or this report.

The initial codeverse_phase5 snapshot completed. Two existing QA account logins retained their original IDs, XP, learning/achievement and reward counts; these sampled accounts had zero existing learning/reward records, so this is not a full table audit. Direct database inspection was blocked by its existing empty external allowlist. That allowlist was preserved. Verification instead used the authenticated application and actual PostgreSQL-backed mission state.

After verification, SEED_ACCOUNT_SCHEMA was set to the empty string with other variables preserved. The environment update started a deploy, and a subsequent accepted manual deploy ran sequentially; final live deploy is **dep-dbmpd7nbf4ts73873h70**, 6 November 2026 08:59:26 UTC, at the same 5f7ca5a source. No further account snapshots run on boot. Do not re-enable seeding for routine deploys.

Hosted verification passed:

- Ten actual HTTPS/WSS regression checks: private gate, origin rejection, two independent SDK clients, friends/party/ready matchmaking, prediction/reconciliation/interpolation, chat/pings, forged-coordinate rejection, restricted practice with duplicate-safe XP, reconnect and logout.
- Two additional independent actual adventure clients physically walked into Citizen Archives, collected/solved their owned key tasks, reconnected without completing the other player's role, restored the route, fired real server-validated projectiles at shared defenders, retrieved the core and each received exactly 250 XP. No server position or enemy-health fixtures were used.
- After the verified seed-disabled redeploy, four QA accounts retained earned XP (200/0 practice and 250/250 adventure), existing friendship, one adventure clear/reward each and all nine Phase 6 mastery entries. Completed checkpoints remained readable. This is actual service-restart persistence, not a backup/restore result.

Raw evidence is in phase7-hosted-regression.json, phase7-hosted-adventure.json, phase7-seed-verification.json and phase7-hosted-persistence.json. The fresh pre-Phase-8 baseline also passed 210/210 in phase7-pre-phase8-regression.txt. These network clients are automated real network sessions, not rendered human/device clients. Full boss playthrough, final responsive recheck and actual Android acceptance remain pending. The prior Phase 6 Blueprint remains unapplied; the Phase 7 service already includes the preserved Phase 6 implementation.

No new paid resource, database-resource update, production promotion, protection bypass or old-service replacement occurred. Database backup and restore remain unperformed. Free compute can sleep, and the existing free database expires 5 December 2026.

## Preserved resources

Production remains https://codeverse-game-smoky.vercel.app/. Phase 4/5/6 frontend deployments are unchanged. Phase 4 codeverse-multiplayer-staging and Phase 5 codeverse-algoarena-staging backend services remain on their own branches with auto-deploy off. The private free PostgreSQL instance dpg-dblvnb61egvs73arq390-a remains available in Singapore with ipAllowList=[] and expires **5 December 2026 03:44:45 UTC**. No backup, restore, network widening or paid change was performed.
