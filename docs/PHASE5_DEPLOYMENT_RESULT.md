# Phase 5 private deployment result

Verified 5 November 2026. Private staging milestone; production readiness is not claimed.

## Live resources

| Resource | Result |
| --- | --- |
| Protected frontend | https://codeverse-game-h82lnd2p5-sujalgiriiitp-sources-projects.vercel.app/ |
| Vercel deployment | dpl_7eCuharRWgjSirGYL6bAwUNRhWDh, READY, target null (preview) |
| Frontend runtime commit | 424237dac9226499c912093acb6b2726509e8420 |
| Realtime backend | https://codeverse-algoarena-staging.onrender.com |
| Render service | srv-dbm15656e07s73aqgjf0; free; Singapore; one instance; auto-deploy off |
| Render live deployment | dep-dbm1ci08v5cc73d95k5g, live, runtime commit 424237dac9226499c912093acb6b2726509e8420 |
| Blueprint | exs-dbm0qe88v5cc73d7aopg; render.phase5.yaml; branch phase-5-algoarena |
| Persistence | Existing private PostgreSQL resource referenced by name; isolated codeverse_phase5 schema |
| Database expiry | 5 December 2026 at 03:44:45 UTC |

Vercel Authentication remains enabled for all preview URLs. No production target, promotion, share URL or bypass token was created. The final preview loads in the signed-in browser, and its Profile defaults to the actual HTTPS AlgoArena backend. The first preview used localhost because repository vercel.json overrode request-level build settings; the branch's explicit public backend build fallback fixes this. The final Vercel build emits the same asset names as the locally verified build, including index-QDPFJTSa.js. A branch-scoped environment API request was rejected because the project is not permanently Git-linked; no broad preview/production environment override was substituted.

The backend /health returns ok=true, privatePreview=true, database=postgresql, players=0 and rooms=0. An unauthenticated navigation to /api/arena returns “Private preview access key required.” This verifies the invitation gate, not a successful hosted player session.

## Data separation and secrets

Initial boot created the separate schema and ran migrations. The optional nondestructive account/progress copy used public as its source once, then SEED_ACCOUNT_SCHEMA was cleared before further staging redeploys. No source Phase 4 schema write is part of that copy. Accounts, progression and rewards become a phase-local staging fork; later changes do not synchronize. Successful copied-account login/UUID/XP equivalence has not been verified in Phase 5.

The PostgreSQL resource retains an empty external IP allowlist. The hosted SQL connector could not reach it; network isolation was not widened to make the query work. Database password/connection URL were wired internally by Blueprint and not printed or committed. The frontend has no backend secret. The invitation key was generated independently outside source and only its SHA-256 digest was applied initially; the original independent key was recovered after the workspace resumed. Rejected alternative key changes were not applied.

## Preserved resources

- Phase 3 production: https://codeverse-game-smoky.vercel.app/ remains dpl_4nf9quqxDikWUExDEuRrBBJboTg6, production/READY.
- Phase 4 private frontend remains dpl_Ff9AsKhh89XnzTTFue6Te9SLznqQ at its original protected URL.
- Phase 4 backend remains srv-dblvnme1egvs73arr9cg, live deployment dep-dbm00c9srm7s73ekp780, runtime 657efc6b439dcb6ef66fa81cca1a49a28ac9eade.
- phase-4-multiplayer branch remains 06d4d18d54749a42ac09128272f77731bf69ed06.
- The existing database resource, network allowlist, Phase 4 gate and account credentials were not changed.

## Source and artifact status

Private GitHub repository: https://github.com/sujalgiriiitp-source/codeverse-game/tree/phase-5-algoarena.

The local runtime commit 3fedc2f8b70080e018013ade96e683f2809ab474 and remote runtime commit ca8cd7f2a6817cd1e9f0c5e5865c288ca5bc7c2a share exact tree 7a67283bfa2db6fd6c94bfc27a757f787e7f2a87; their parent metadata differs because the Phase 4 report commits had the same tree but different metadata. Remote GitHub updates retained the existing remote parent and used a checked non-forced branch update. Subsequent config commit 424237d affects only vercel.json. Final documentation commits do not change tested gameplay.

Complete source can be cloned or downloaded through the authenticated GitHub branch archive. The workspace resumed and the standalone source/dist/build-server/history-bundle package and separate owner access file are finalized in this delivery. Do not present the earlier Phase 4 ZIP as this release. Two rendered clients passed bounded arena checks, and an additional actual hosted PostgreSQL/WSS script passes 11/11 checks. Full browser PvP/revive and Android acceptance remain pending. No paid resource or production overwrite was performed.
