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

## Reviewed persistent backend plan — not applied

Blueprint: exs-dbmntau7bikc73biemtg, automatic sync false, resources empty, status created.
Latest successful plan: exe-dbmo3qmgekts73e24k2g at runtime commit 089854e, no notices.
Review: https://dashboard.render.com/blueprint/exs-dbmntau7bikc73biemtg/sync/exe-dbmo3qmgekts73e24k2g

The complete plan contains exactly **one CreateService**:

| Setting | Planned value |
| --- | --- |
| Name | codeverse-adventure-staging |
| Runtime / region | Node 24.22.1 / Singapore |
| Compute / instances | free / 1 |
| Git branch / automatic deployment | phase-7-adventure / off |
| Build | npm ci --include=dev && npm run build:server && npm prune --omit=dev |
| Start / health | npm run start:server / /health |
| Schema | codeverse_phase7 |
| Database | Existing codeverse-multiplayer-staging-db through its private connection |
| Access | PRIVATE_PREVIEW=true; fresh independent backend-only PREVIEW_ACCESS_HASH |
| Allowed frontend | Exact final preview origin above, supplied privately as ALLOWED_ORIGINS |
| One-time seed | Proposed SEED_ACCOUNT_SCHEMA=codeverse_phase5; disable after verification |

There is no update/delete/database-resource action. The existing database resource is referenced, not adopted/managed/resized. Its external allowlist remains empty. No paid resource is proposed. The prior Phase 6 Blueprint exs-dbmcd4nf3r2c73a2ke1g also remains unapplied. Deploying the latest reviewed Phase 7 process would include preserved Phase 6 code without requiring a separate Phase 6 server.

Render requires authorization after the user reviews this concrete plan before it can be applied. No permission is inferred from Continue, test success or the presence of manual configuration fields. No Phase 7 backend host exists yet, no hosted migration/seed has run, and the frontend's proposed backend URL is not an operational deployment. Multiplayer APIs require that approved persistent process; Vercel hosts the frontend only.

After approval, generate a new independent invitation key outside source, supply its hash and exact origin to the reviewed plan, verify private PostgreSQL migration/account snapshot, remove the seed, test actual hosted accounts/sockets and repeat rendered/device acceptance. Free compute can sleep; no production SLA is claimed.

## Preserved resources

Production remains https://codeverse-game-smoky.vercel.app/. Phase 4/5/6 frontend deployments are unchanged. Phase 4 codeverse-multiplayer-staging and Phase 5 codeverse-algoarena-staging backend services remain on their own branches with auto-deploy off. The private free PostgreSQL instance dpg-dblvnb61egvs73arq390-a remains available in Singapore with ipAllowList=[] and expires **5 December 2026 03:44:45 UTC**. No backup, restore, network widening or paid change was performed.
