# CodeVerse Phase 2 test and build report

Date: 3 November 2026. Node v24.22.1. Package version 0.2.0.

## Executed results

| Check | Result | Evidence |
| --- | --- | --- |
| Automated tests | 60 passed, 0 failed, 0 skipped | npm test; raw output in phase2-test-output.txt |
| Preserved Phase 1 regressions | Passed within the full suite | movement, camera-relative walking, sprint/jump, walls/gate, loot/inventory, questions, save/continue, completion, model sizing and reachability |
| Combat rules and state integration | Passed | damage, shield absorption, firing, ammo/reload, ownership, cooldowns, energy, EMP, knock/revive, recovery, rewards, separate saves |
| Enemy AI and navigation | Passed | patrol/chase/attack, real player damage, wall occlusion, retreat/cover selection, return to patrol, difficulty values, expanded loot reachability |
| Three-mission CPU story simulation | Passed | 33 fired bolts, 10 defeated sentinels, 0 knocks, 32.2 simulation seconds; actual stepBody movement and projectile damage |
| React interface render checks | Passed | actual lobby and combat HUD produce both modes and accessible desktop/mobile action controls |
| Strict TypeScript and production bundle | Passed | npm run build; raw output in phase2-build-output.txt |
| Local static HTTP smoke | Passed | page/model/JS/fonts returned HTTP 200 with bytes matching local build; see phase2-http-output.json |
| Browser preview | Blocked | workspace preview address returned ERR_BLOCKED_BY_CLIENT |
| Rendered 3D, physical keyboard/mouse, Android multi-touch | NOT VERIFIED | no playable Phase 2 scene was reached in a browser |
| Remote GitHub push / Phase 2 Vercel release | Not performed | repository lookup returned 404; no production overwrite authorized |

## Important distinction

The story test is an automated CPU simulation using the actual movement, collision, projectile, enemy and mission functions. It is not a WebGL browser run. React render checks validate generated controls, not actual finger input or final screen geometry. No gameplay, animation, mobile performance or browser FPS result has been fabricated.

## Functional coverage

- Blaster damage/defeat from actual bolts; walls occlude both players and enemies; swept thin-wall and actor intersection.
- Plasma magazine depletion, partial-reserve reload, reload timing, weapon switching and bounded reserve.
- Logic Pulse knowledge unlock and energy cost; EMP energy/cooldown/radius disable and recovery.
- Fixed projectile pool capacity, overflow behavior, slot reuse and finite time steps.
- Shield-before-health arithmetic, invulnerability, bounded health, knock, bleed-out, self-revive and checkpoint restoration.
- Real sentinel patrol/chase/attack damage, tactical retreat/cover, target loss and distinct difficulty configuration.
- Fresh defense wave, terminal damage/failure/retry, knowledge prerequisites, active speed launch, extraction, mission rewards and progression.
- Proximity-only weapon/loot pickup, no duplicate pickup/rewards, consumables, separate versioned saves and malformed-save handling.
- Procedural recoil/damage/pickup/knock/revival/victory pose values and time-varying knock/victory transitions.
- Independent attack/sprint/movement reset and rendered presence of all required mobile actions.

## Production build

Vite 7.3.7, 2,158 modules transformed. The build includes local fonts and explorer.glb. No dependencies were added.

| Bundle | Raw size | gzip size |
| --- | ---: | ---: |
| Application JS | 114.97 kB | 36.47 kB |
| R3F/Drei chunk | 483.30 kB | 150.27 kB |
| Three.js chunk | 704.29 kB | 181.50 kB |
| CSS | 55.48 kB | 11.68 kB |

The normal Vite preview command hit a host network-interface enumeration error in this restricted runtime. Static serving within a local HTTP smoke-test process succeeded. The cloud browser independently blocked navigation to the workspace preview. Browser or infrastructure security settings were not changed.

## Remaining acceptance sequence

1. Run the packaged production build on a WebGL 2 laptop and complete the three operations with keyboard/mouse.
2. Inspect human weapon alignment and all procedural actions, sentinel health bars, projectiles, shield/EMP effects, camera obstruction and signs.
3. Run Android Chrome in landscape and portrait; verify simultaneous move/look/fire/sprint, reload/inventory, cancelled touches, orientation and focus recovery.
4. Measure device FPS, memory and load time; tune difficulty on Easy/Medium/Hard.
5. After authorized repository access/push and deployment, repeat asset loading and actual gameplay checks on the deployed URL before calling it browser-verified.
