# Phase 7 automated and build report

6 November 2026. Actual final run: **210/210 passed**, 0 failed, 0 skipped, 0 cancelled; 67.083 seconds. This includes all 179 prior tests and 31 Phase 7 tests. Full output: phase7-test-output.txt. The final suite used npm test with four file workers.

| Verification | Observed result | Evidence |
| --- | --- | --- |
| Original regression suite | 179 retained checks passed alongside new tests | phase7-test-output.txt |
| Phase 7 additions | 29 unit/room tests, one isolated-save test, one real two-client network test passed | tests/adventure*.test.ts |
| Mechanism samples | Ten mechanisms solved over 24 seeded samples each; these are 240 samples, not necessarily 240 distinct questions | adventure.test.ts |
| Journey and combat | Six-stage validation, three moving/shielded/projectile bosses, real projectile damage/cover, index escape, explicit four-participant scaling | adventure.test.ts |
| Geometry and controls | Actual player-body ramp traversal to upper records, shared reconciliation floor, route collision, camera volumes, bounded slide/crouch and animation priorities | adventure.test.ts |
| Persistence/security | Storage reopen, transaction rollback, role/proximity/revision/owner checks, shared SQL quota, deduplicated XP and resume/mastery proof | adventure.test.ts |
| Independent clients | Two authenticated real HTTP/WebSocket clients walked, reconnected, solved owned roles, fought shared defenders and received fair XP; third outsider denied late join | adventure-network.test.ts |
| Old save isolation | Original saves and inventory retained across a device story session | adventure-save.test.ts |
| Frontend production | TypeScript and Vite passed; 2,194 modules; Vite 4.65 seconds after responsive UI polish | phase7-build-output.txt |
| Backend production | Server TypeScript and esbuild packaging exited 0 | phase7-build-output.txt |
| Compiled HTTP | All 19 frontend files served 200 with matching SHA-256; compiled backend health/register/profile passed, anonymous profile 401 | phase7-http-checks.json |
| Rendered/browser/device | Protected Chrome rendered the world; actual joystick learning/route/checkpoint journey passed; full/device acceptance remains pending | PHASE7_MULTICLIENT_REPORT.md |
| External hosted PostgreSQL | Not migrated/seeded/tested; backend approval pending | PHASE7_DATABASE_RECOVERY.md |

A first final-suite run passed 209/210 and exposed a test helper ordering error: it attempted one participant's upper-floor record operation before all four access kits were collected. The helper now collects all kits before all records/mechanisms, matching the validated cooperative stages. The focused check passed and the complete suite then passed 210/210. The application stage validation was preserved.

The build has the existing large Three.js chunk (about 704 kB before gzip). Chunk size and a successful build are not device performance measurements. No additional dependency was installed. No real Android, sustained FPS, human two-device playthrough, load beyond the existing bounded checks or production-readiness result is claimed.

The complete 210-test run preceded a final UI-only patch (adventure root class, navigation attributes and responsive CSS). The gameplay/backend implementation was unchanged. The patched source passed fresh TypeScript/frontend/backend builds and compiled HTTP checks; rendered acceptance is reported separately.

After reviewed deployment approval, the live external-PostgreSQL backend passed ten hosted social/network checks and the actual two-client first adventure, plus sampled seed verification and four-account progression persistence after a live redeploy. The complete original suite was rerun before Phase 8: 210/210 pass, 0 fail. This extends network/persistence evidence and does not close the stated rendered/device gaps.
