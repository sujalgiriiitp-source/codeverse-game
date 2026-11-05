# Phase 6 private deployment status

Checkpoint: 5 November 2026.

Existing production and Phase 4/5 services/previews remain unchanged. The Vercel project still enforces Authentication on all previews. No public share URL, authentication bypass or database network change was created.

render.phase6.yaml prepares a separate free single-instance Singapore Node service named codeverse-learning-staging on phase-6-learning-engine, with automatic deployment off. It references the existing PostgreSQL resource without managing its plan/access. Target schema is codeverse_phase6; optional one-time source is codeverse_phase5. A new independent random invitation key is held outside the repository; only its digest belongs in backend environment configuration. ALLOWED_ORIGINS must match the eventual protected frontend preview exactly.

At this checkpoint the new backend has not been deployed and hosted migration/seeding has not run. The Blueprint must be pushed and its actual plan reviewed before applying it. A provider plan approval is distinct from test/build success. No Phase 6 working hosted URL is claimed here. The Phase 5 preview remains https://codeverse-game-h82lnd2p5-sujalgiriiitp-sources-projects.vercel.app/.
