# Phase 6 private deployment status

Checkpoint: 5 November 2026.

Existing production and Phase 4/5 services/previews remain unchanged. The Vercel project still enforces Authentication on all previews. No public share URL, authentication bypass or database network change was created.

render.phase6.yaml prepares a separate free single-instance Singapore Node service named codeverse-learning-staging on phase-6-learning-engine, with automatic deployment off. It references the existing PostgreSQL resource without managing its plan/access. Target schema is codeverse_phase6; optional one-time source is codeverse_phase5. A new independent random invitation key is held outside the repository; only its digest belongs in backend environment configuration. ALLOWED_ORIGINS must match the eventual protected frontend preview exactly.

At this checkpoint the new backend has not been deployed and hosted migration/seeding has not run. The Blueprint must be pushed and its actual plan reviewed before applying it. A provider plan approval is distinct from test/build success. No Phase 6 working hosted URL is claimed here. The Phase 5 preview remains https://codeverse-game-h82lnd2p5-sujalgiriiitp-sources-projects.vercel.app/.

## Validated deployment preparation

The Phase 6 runtime source was successfully pushed to the private GitHub branch at **ade835cba6ca5a9783da0afd16b2700832f0c424**. Its source tree 00fb924b5777f6b45b30c558d5cc47dfe508b237 exactly matches local implementation commit 18b6b5e7b510a26f1df5bff44b9702178e877bb8; both preserve their respective Phase 5 history. Any later release-report commit changes documentation only.

The separate Vercel preview is **READY**:
https://codeverse-game-byy9ks0y3-sujalgiriiitp-sources-projects.vercel.app/
Deployment: dpl_CXpvCrxoGt6VV4GQnbqbGND4fkoa. Target: preview (no production promotion). Runtime commit: ade835c. The Vercel build took approximately 17 seconds. Existing project Authentication remains enabled for all previews; an actual cloud-browser visit reached the Vercel login screen, confirming that anonymous browser access is blocked. No share URL or bypass was generated. The preview's online Phase 6 labs will remain unavailable until the separately planned backend is applied and validated.

Render Blueprint **exs-dbmcd4nf3r2c73a2ke1g** was created with automatic sync disabled. Its first plan **exe-dbmcd57f3r2c73a2kfi0** succeeded with no notices. The reviewed plan contains exactly one CreateService action for codeverse-learning-staging, plan free, Singapore, one instance, health /health and automatic deployments off. It contains no update/delete/database-resource action. It references the existing database privately and configures codeverse_phase6. Actual resources managed by the Blueprint are still empty; status is created, not deployed.

Review link:
https://dashboard.render.com/blueprint/exs-dbmcd4nf3r2c73a2ke1g/sync/exe-dbmcd57f3r2c73a2kfi0

Applying the plan requires the user's authorization after reviewing it. Manual configuration fields are SEED_ACCOUNT_SCHEMA (codeverse_phase5 for the initial snapshot only), PREVIEW_ACCESS_HASH (the independent Phase 6 key digest), and ALLOWED_ORIGINS (the exact new Vercel preview origin). No secret values are committed or printed in this report. After approval, verify hosted migration/seeding, disable the seed, test independent authenticated clients and complete rendered acceptance with an authorized Vercel browser session. No hosted success is claimed in advance.
