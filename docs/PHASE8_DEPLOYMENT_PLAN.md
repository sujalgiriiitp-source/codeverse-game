# Phase 8 private staging — exact proposed plan

6 November 2026. **Not provisioned. No Phase 8 deployment URL exists.** The repository's Phase 8 feature source is local only: automatic approval review rejected the attempted GitHub tree upload because it requires explicit approval for sending this private source to the identified destination. No alternate push, browser bypass or indirect upload was attempted. Existing remote phase-8-championships still contains the Phase 7 starting point.

## Requested destinations and resources

| Item | Exact proposal |
| --- | --- |
| Source backup | Existing private https://github.com/sujalgiriiitp-source/codeverse-game, branch phase-8-championships; fast-forward with expected-head lease, preserving history; no merge into production/main |
| Frontend | New protected preview in existing Vercel project prj_FhEc1klJyixC81y0n1xvmyegueeS / team_kw4GuLzObINesVvGPVYufeLM; keep inherited Vercel authentication; no public promotion/share/bypass URL |
| Persistent backend | One new Render Node web service named codeverse-championships-staging, workspace tea-d6ucr97gi27c73e650kg (My Workspace), Singapore, free compute (0.1 CPU / 512 MB), exactly one instance |
| Source and build | Same private repository, phase-8-championships, render.phase8.yaml; Node 24.22.1; npm ci --include=dev && npm run build:server && npm prune --omit=dev; npm run start:server; /health |
| Automation | autoDeployTrigger off; Blueprint autoSync false; no PR preview services |
| Database | Reuse existing private dpg-dblvnb61egvs73arq390-a by fromDatabase connectionString; create isolated codeverse_phase8 schema inside it. No new database resource, resize or allowlist change |
| Initial data | One-time transactional durable snapshot from codeverse_phase7, then disable SEED_ACCOUNT_SCHEMA after sampled identity/progression verification and controlled redeploy. No ongoing synchronization |
| Access | PRIVATE_PREVIEW=true; independently generated new invitation key kept outside source, SHA-256 only in backend secret settings; exact newly created protected frontend origin in ALLOWED_ORIGINS |
| Ranked permissions | CHAMPIONSHIP_ORGANIZERS empty by default. Nobody gains public/ranked organizer permission; later grant only an explicitly chosen existing player UUID |
| Excluded resources | No disks, workers, queues, domains, paid plan, additional database, auth provider, AI/voice/execution provider or autoscaling |

The new service name is unused in the current service inventory. The existing Phase 4, Phase 5 and Phase 7 services have auto-deploy off and retain their previous branches. The Phase 6 Blueprint remains unapplied. Production/frontend history and all old backend resources remain unchanged by this plan. Free shared allowance limits or insufficient memory must be reported; do not silently upgrade to a paid plan.

Current Render Blueprint/compute/private-network/environment documentation was retrieved successfully on 6 November. Local render.phase8.yaml passes the current public JSON schema. CLI/platform-aware validation and an actual remote Blueprint plan have NOT run: CLI is absent and the new manifest is not yet pushed. The reviewed intended change is one CreateService and no existing resource edits. After source upload approval, generate the actual remote plan and compare it against this scope before applying; unexpected replacements, paid changes or existing-resource changes require a fresh decision.

Database is available, PostgreSQL 17, Singapore, free, external ipAllowList empty, expiry 5 December 2026 at 03:44:45 UTC. **No backup or restore has been performed.** A schema fork is not a backup. Live Phase 8 schema migration/seeding and hosted acceptance have not been performed. See PHASE8_DATABASE_RECOVERY.md. Approval of Phase 7 resources does not authorize this additional service.

## Apply and acceptance sequence after explicit approval

1. Upload the committed reviewed Phase 8 tree only to the exact private repository/branch and verify remote tree equality.
2. Create a new protected Vercel preview from that runtime commit; preserve authentication. The branch default targets the proposed new backend hostname, not an old backend.
3. Generate an autoSync=false Render plan from render.phase8.yaml. Inspect every planned resource change. Provision only when it matches the approved scope.
4. Privately configure fresh access hash, exact frontend origin, existing internal database reference, target schema and one-time Phase 7 snapshot. No secret is committed or printed.
5. Monitor the actual deployment to live and check authentication/origin/gate, real HTTP/WSS tournament/squad clients, shared grading/progression, results and reconnect against hosted PostgreSQL.
6. Verify source data unchanged and sampled copied profiles/mastery/adventure history, disable initial seeding, then verify earned Phase 8 progression after redeploy.
7. Use the protected signed-in browser for rendered game/tournament checks. Keep Android, full human 4/8-device play and sustained FPS unverified until actually tested. Do not create a protection bypass to complete testing.

Expected URL, only if Render allocates the requested name: https://codeverse-championships-staging.onrender.com. **This is a proposed hostname, not a live URL.** Final actual preview/backend/deploy IDs must be recorded after successful deployment.
