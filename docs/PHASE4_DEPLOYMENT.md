# Phase 4 deployment guide

## Current state

Phase 3 production remains https://codeverse-game-smoky.vercel.app/. Vercel reports dpl_4nf9quqxDikWUExDEuRrBBJboTg6 READY in codeverse-game (prj_FhEc1klJyixC81y0n1xvmyegueeS), team team_kw4GuLzObINesVvGPVYufeLM. Production was not overwritten. A Phase 4 preview, if created, is recorded in PHASE4_DEPLOYMENT_RESULT.md.

GitHub identity is sujalgiriiitp-source; the new repository https://github.com/sujalgiriiitp-source/codeverse-game is verified private on 5 November 2026. The original native history import completed successfully at runtime commit 657efc6; the result report records the verified deployment and remote head. A full history bundle is packaged.

## Persistent backend

Use a Node 24/container host supporting long-lived HTTP and WebSocket upgrades. Build: npm ci and npm run build:server. Start: npm run start:server from repo root so server/migrations/001_init.sql exists. Dockerfile.multiplayer supplies that layout and runs as node; Docker execution is untested here.

Configure in the host's config/secret UI:

| Name | Value/purpose |
| --- | --- |
| NODE_ENV | production |
| DATABASE_URL | Backend-only PostgreSQL connection with provider-recommended verified TLS |
| ALLOWED_ORIGINS | Comma-separated exact HTTPS frontend origins, including intended preview |
| PORT | Host listening port; default 8080 |
| PRIVATE_PREVIEW | true for invitation-only staging |
| PREVIEW_ACCESS_HASH | Backend-only SHA-256 digest of a strong random preview key |

Never prefix secrets with VITE_, commit real .env files, put DB credentials in frontend, or disable certificate verification. The browser never connects to PostgreSQL. Use a scoped database role, private networking where possible, backups and staging isolation. Startup runs the initial schema; operational migration coordination is not implemented.

Run one replica per database. Multiple replicas would interfere with ephemeral room ownership/startup cleanup. Restarts close encounters while durable accounts/progress remain. Configure WS upgrades, proxy idle timeouts and TLS/WSS. Do not deploy this listener as a request-scoped Vercel Function.

Check /health for ok:true and database:postgresql; verify auth, persistence after restart, two real browsers, reconnect and team rewards externally before public use. The private Render staging backend and PostgreSQL are provisioned and exercised by ten hosted checks; rendered acceptance and production operations remain separate.

## Vercel frontend

Existing Vite settings: Node 24.x, install npm ci, build npm run build, output dist. Set public VITE_REALTIME_URL=https://<backend-origin> before building. Only an origin is accepted, without path/query/credentials. Rebuild after changes. Profile also accepts a public origin override.

Create a preview, add its exact origin to ALLOWED_ORIGINS and run acceptance. HTTPS cross-site refresh uses SameSite=None; Secure. Third-party-cookie restrictions can prevent session restoration; username/password login still works. Same-site frontend/API domains improve restoration reliability.

Verify team/project/commit, READY status and deployed assets. Promoting over production requires explicit user approval. A frontend-only preview supports solo play and configuration panels but does not supply internet multiplayer.

## Optional local PostgreSQL via Docker

Set a strong URL-safe/URL-encoded POSTGRES_PASSWORD in the shell, then:

```bash
docker compose -f compose.multiplayer.yml up --build
```

A named volume persists PostgreSQL; backend is loopback 8080. The example uses HTTP/development cookies for localhost, not public deployment. Docker was unavailable for testing.

## Build evidence

Both production builds passed. scripts/verify-build.mjs launched the compiled backend with disposable development PostgreSQL, checked health/auth and served/compared all 19 frontend files over HTTP. This does not verify external PostgreSQL or hosted WS.

## Prepared Render continuation

Render is connected and inspected. The separate staging configuration is render.yaml; see PHASE4_RENDER.md for prerequisites and free-plan limits. The private preview gate protects all account/API/ticket routes; only /health and CORS preflight remain public. The key is never placed in a WebSocket URL; sockets use short-lived single-use tickets from gated HTTP. The latest protected frontend preview and backend are now deployed from runtime 657efc6. See the result report for actual deployment status and test scope.
