# Phase 7 deployment status

6 November 2026. Private staging only. No production promotion or prior service replacement is authorized.

The source is prepared on phase-7-adventure in the existing private repository. The Vercel project remains codeverse-game with authentication enabled for all previews. Phase 7 preview outcome will be recorded after a successful remote push/build. No bypass/share URL is created.

render.phase7.yaml proposes a separate codeverse-adventure-staging free Node service in Singapore with one instance, auto-deploy off, health /health, codeverse_phase7 schema and the existing private PostgreSQL connection. Manual values are a fresh independent PREVIEW_ACCESS_HASH, exact ALLOWED_ORIGINS and the proposed one-time SEED_ACCOUNT_SCHEMA=codeverse_phase5. No paid plan/database change is proposed.

The Render plan must be reviewed before applying; backend resources have not been deployed. The previous Phase 6 Blueprint also remains unapplied. Applying the latest reviewed Phase 7 process would include the preserved Phase 6 implementation without creating a separate Phase 6 server.

Existing production and Phase 4/5/6 frontend URLs, Phase 4/5 backend services and private PostgreSQL settings are preserved. Vercel serves the frontend only; persistent authenticated HTTP/WebSocket state belongs on the Node host. Older backends cannot operate Phase 7 adventures. Free compute sleeps and the database expires 5 December 2026; no uninterrupted production SLA, backup or restore is claimed.
