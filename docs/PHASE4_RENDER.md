# Render staging deployment

The connected Render account was inspected on 4 November 2026. Its only returned workspace is My Workspace (`tea-d6ucr97gi27c73e650kg`). Existing services are unrelated to CodeVerse; no Postgres instance was present. None of those services was modified.

The GitHub connection was searched and its 50 accessible repositories were listed (the next page was empty). No CodeVerse repository was found. The earlier `sujalgiriiitp-source/codeverse-game` lookup returned 404. Render's connected create-service operation requires a Git repository URL. A local archive is not a deployable Git URL.

## Prepared configuration

`render.yaml` defines a new staging Node service and separate PostgreSQL database in Singapore. It pins Node 24, keeps exactly one service replica, installs build dependencies explicitly, compiles the backend, prunes development packages, starts the compiled server and checks `/health`. Database credentials flow from Render's database connection reference; no credential is committed. The database denies public IP connections. ALLOWED_ORIGINS must be supplied as the exact intended frontend preview origin, with no wildcard. Existing production URLs are not deployment targets.

Both resources explicitly use the free staging plan; free-plan usage remains subject to the workspace’s shared quotas and any provider overage billing settings. Render's free web services can spin down after 15 minutes without inbound traffic and take time to start again; free PostgreSQL expires after 30 days. These are demo/staging limitations, not a durable public multiplayer hosting guarantee. No paid plan is authorized or provisioned by this file. See the current [free instance documentation](https://render.com/docs/free) and [Blueprint reference](https://render.com/docs/blueprint-spec).

## Release sequence

1. Resolve/create the correct private CodeVerse repository under the verified GitHub account, preserving all local commits/trees and branch `phase-4-multiplayer`. Do not upload into an unrelated existing repository.
2. Confirm Render has access to that repository, then create the new staging resources from the prepared configuration. Do not modify unrelated services.
3. Set the exact Phase 4 frontend origin in ALLOWED_ORIGINS. Confirm `/health` reports PostgreSQL, test durable records across a controlled restart, and verify real authenticated WebSocket traffic.
4. Set the frontend public VITE_REALTIME_URL to the new HTTPS backend origin, rebuild and deploy a new Vercel preview. The earlier preview predates the hardening changes and is not evidence that the latest code is deployed.
5. Exercise two rendered clients and the cooperative flow, then Android. Production promotion remains a separate explicit decision.

At the time this guide was prepared, no CodeVerse Render service/database had been created and no public backend deployment succeeded. The available Render tools do not create GitHub repositories. The GitHub browser requires sign-in before repository setup can proceed. The final report records the actual later status; this configuration alone is not a deployment result.

Vercel's current Functions documentation includes WebSocket support with maximum-duration reconnect requirements. This game keeps an authoritative room registry in one persistent process, so it is not being moved into stateless/duration-limited Functions as part of this release. See [Vercel WebSockets](https://vercel.com/docs/functions/websockets).
