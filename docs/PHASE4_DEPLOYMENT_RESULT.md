# Phase 4 private staging deployment result

Verified on 5 November 2026. This is staging, not production acceptance.

| Resource | Actual result |
| --- | --- |
| Frontend | https://codeverse-game-pmyxx7dbo-sujalgiriiitp-sources-projects.vercel.app/ |
| Vercel deployment | dpl_Ff9AsKhh89XnzTTFue6Te9SLznqQ; READY; preview (target null) |
| Vercel project/team | codeverse-game / prj_FhEc1klJyixC81y0n1xvmyegueeS / team_kw4GuLzObINesVvGPVYufeLM |
| Runtime source | 657efc6b439dcb6ef66fa81cca1a49a28ac9eade |
| Frontend delivery | Locally compiled Vite production assets with the actual public backend origin; static asset API upload, not a remote npm/Git build |
| Backend | https://codeverse-multiplayer-staging.onrender.com |
| Render service | srv-dblvnme1egvs73arr9cg; Singapore; free; exactly one replica; auto-deploy off |
| Render PostgreSQL | dpg-dblvnb61egvs73arq390-a; available; PostgreSQL 17; Singapore; free; external IP allow-list empty |
| Database expiry | 5 December 2026 at 03:44 UTC; provider free staging expiry |
| Blueprint | exs-dblvmr08v5cc73d3ob0g; private GitHub source, phase-4-multiplayer branch |
| Backend deploy | Initial dep-dblvnmu1egvs73arraq0 became live; exact frontend origin update deployed as dep-dblvpm5g1s2s73bm2q5g, live |

All 19 game assets and the deployment-only static vercel.json match their uploaded SHA-1 values in the authenticated Vercel file tree (20/20). Compiled files also pass local HTTP/SHA-256 checks. See phase4-vercel-hosted-file-checks.json and phase4-http-checks.json.

Vercel Authentication remains enabled for all previews. An anonymous HTTP request redirects to Vercel authentication (302); see phase4-preview-protection.json. No share link or protection bypass was created. The backend has a fail-closed invitation-key gate for account/API/WS-ticket routes; only health/preflight remain public. The server stores only a SHA-256 digest in host configuration. The actual key is supplied separately to the owner, never committed, embedded in frontend assets, included in URLs or packaged with source. ALLOWED_ORIGINS contains only this exact frontend origin. Render uses the private database reference without exposing credentials in code.

## Hosted protocol verification

Ten hosted checks passed using two independent actual frontend RealtimeClient instances over HTTPS/WSS with external PostgreSQL: access boundaries, real sessions, friendship/request deduplication, Duo invitations/readiness/matchmaking, one shared bounded OS room, prediction/reconciliation/remote interpolation, party/room chat and quick pings, invalid coordinate rejection, restricted practice with one-time XP, network interruption/reconnect, and logout revocation/client credential cleanup. See phase4-hosted-checks.json and scripts/verify-hosted.ts. These are actual network sessions, not rendered browsers or bots.

Earlier attempts are retained. Attempt 1 used a WS adapter that did not inherit the environment proxy and failed direct DNS. The adapter now explicitly uses Node's configured HTTPS global agent. Attempt 2 passed the first nine checks but timed out waiting for the intermediary to forward the server logout close frame. The final harness follows the actual UI logout's explicit disconnect and verifies the revoked HTTP token. Provider-forwarded server close-frame timing remains unverified. Attempt 3 encountered an HTTP timeout; the subsequent completed run passed all ten checks. These attempts are not represented as test passes.

## GitHub preservation

The repository https://github.com/sujalgiriiitp-source/codeverse-game is private, verified with owner admin/push permission. The original seven Phase 1–4 commits, including Phase 3 d6fa840 and hardened runtime 657efc6, were imported unchanged into phase-4-multiplayer. A verified native Git bundle was imported by manual-only GitHub Actions run 41963109078 (job 127033858254), which completed successfully. No force-push was used. The main branch contains only the bootstrap migration; the game is on phase-4-multiplayer. Later report/verification-only commits do not change the deployed runtime and are identified in the release metadata.

## Remaining acceptance

The connected Chrome browser became unavailable during preview navigation. The local browser previously could not reach workspace loopback. Protected frontend HTTP bodies and React/WebGL gameplay were not rendered or verified. No two-rendered-browser, Android, hosted full DBMS mission/combat/revival, packet-loss/load, four-device or production security acceptance is claimed. Render's log retrieval operation returned a provider 503, so no clean hosted-log scan is claimed.

Free web instances can sleep; the free database expires after 30 days. This is not durable production hosting. No paid plan was selected. Controlled redeploy dep-dbm00c9srm7s73ekp780 became live at 04:04:47 UTC using the same runtime commit. After redeployment both QA account IDs/password logins and their friendship survived; the first retained 200 XP with exactly one practice reward row and the second retained 0 XP. See phase4-hosted-persistence.json. Active encounter recovery and database disaster recovery were not tested.

Production https://codeverse-game-smoky.vercel.app/ still resolves to Phase 3 dpl_4nf9quqxDikWUExDEuRrBBJboTg6, READY. No promotion or production overwrite was performed. The earlier frontend-only Phase 4 preview dpl_AAD9AKmyxQpMnXiu9AXCeGbrqPgg remains a historical result and predates this hardened release.
