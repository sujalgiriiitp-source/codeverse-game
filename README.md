# CodeVerse · Phase 1

A real single-player 3D web-game implementation built from the complete CodeVerse PDF. Explore DBMS City with a skinned human character, collect gear, solve three DBMS missions, open the city gate and finish at extraction.

**Verification status:** production build and automated game/asset tests pass. The provided QA browser explicitly disables WebGL, so rendered gameplay, actual keyboard/touch input and hardware performance have **not** been signed off. Treat this as a playable-alpha implementation awaiting device QA, not a production-ready release. See [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Play the included build immediately

The ZIP includes the production `dist` folder. With Python 3 installed, extract the ZIP and run:

```bash
python PLAY_GAME.py
```

On macOS/Linux use `python3` if needed. Open `http://127.0.0.1:5173/` in Chrome or Firefox with WebGL 2 enabled. This option does not need npm installation. The commands below are for developing or rebuilding the React project.

## Develop

Requires Node.js 22.12+ or 24 LTS, npm, and a browser with WebGL 2 and hardware acceleration.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. Do not open `index.html` directly: assets and ES modules need an HTTP server. No API key, account, backend or environment variable is needed.

```bash
npm test          # domain, state, map reachability and GLB animation tests
npm run build    # strict TypeScript checks and production bundle
npm run preview  # serve the production bundle locally
```

## Play

1. Select **Start Game** (or continue your saved expedition).
2. Move around the landing zone. Approach a glowing cache and press **E**, or tap the interaction prompt, to collect it. The west archive has an enterable doorway and loot inside.
3. Reach the green terminal just south of the Primary Key Gate. Inspect the citizen records, select the unique non-null ID and verify your answer. Wrong answers allow retry; a correct answer raises the door.
4. Beyond the gate, head west to Index Garden. Choose an efficient repeated ID lookup and learn the index trade-off.
5. Head northeast to JOIN Tower. Match the student and marks tables using a shared key.
6. With all three missions complete, go to the northern extraction beacon and interact to view the recap.

### Controls

| Action | Desktop | Mobile / touch |
| --- | --- | --- |
| Move | WASD or arrows | Left joystick |
| Run | Hold Shift | Hold Run |
| Jump | Space | Jump button |
| Camera | Drag mouse | Swipe the 3D world |
| Zoom | Scroll wheel | Fixed default follow distance |
| Interact / collect | E or interaction prompt | Interact button or prompt |
| Inventory | I or backpack icon | Backpack icon |
| Nex | N or book icon | Book icon / Nex panel |
| Pause / close | Escape | Pause / close buttons |

The joystick and camera use separate pointer captures for simultaneous touch input. Landscape is recommended on phones. Browser focus loss pauses the expedition to prevent stuck movement.

## Included systems

- Original futuristic lobby and procedurally built DBMS City; animated human GLB with custom explorer materials.
- Third-person follow/orbit camera; walk, sprint, jump, collision, bounded terrain and collision-shortened camera distance.
- Primary Key Gate with lifting door, Index Garden, JOIN Tower, landing area, buildings, enterable archive and extraction.
- Seven independent loot caches: shield cells, health kits, speed boosts and hint cards.
- Inventory with quantities and actual consumable effects. Shield caps at 50, boost lasts 15 seconds, full-health med kits are retained. There is no combat/damage in this learning alpha.
- Three context-based DBMS challenges with real data inspection, incorrect/correct feedback and concept recaps. These are multiple-choice application exercises, not an SQL execution engine.
- **Nex is scripted**, not an LLM. No model/API calls or fabricated AI intelligence.
- Pause/resume, map, mission progress, XP derived from actual progress, sound toggles with generated interaction tones and low graphics mode.
- Versioned local saves for missions, collected caches, inventory and equipped shield. Returning to the city begins at the landing zone; temporary speed boosts do not persist.
- All runtime fonts and models are self-hosted. Loading does not depend on Google Fonts or an external model CDN.

## Architecture

```text
src/
  main.tsx / App.tsx        React entry and screen composition
  styles.css / fonts.css   Responsive interface and local fonts
  game/
    world.ts               Typed world data, missions, loot and collision shapes
    physics.ts             Renderer-independent movement / collision step
    store.ts               Zustand session, interactions, inventory and persistence
    input.ts               Ephemeral keyboard / pointer state
    audio.ts               Optional Web Audio interaction tones
  components/
    GameScene.tsx          R3F scene, input lifecycle, player simulation and camera
    Character.tsx          Skinned avatar, animation mixer and original suit
    World.tsx              City geometry, instanced windows, loot and gate
    Interface.tsx          Lobby, HUD, learning dialogs, map and touch controls
public/assets/             Local GLB, fonts and license notices
tests/                     Domain / integration / character tests; responsive QA fixture
docs/                      Plan, architecture, testing report and asset credits
vercel.json                Vite deployment configuration
```

World definitions and the pure movement step can be shared with a future authoritative server. The current local state is client-controlled and offers no multiplayer authority or anti-cheat. A networking layer, server validation and persistent accounts still need implementation before multiplayer.

## GitHub and Vercel

No remote repository has been created or pushed, and no deployment has been made. These steps are intentionally left for explicit authorization.

After authorizing a GitHub repository, commit the source (exclude `node_modules`, `dist` and private environment files). Import that repository into Vercel with framework **Vite**, install command `npm ci`, build command `npm run build`, and output directory `dist`. The supplied `vercel.json` sets those values. This static client needs no server secrets.

## Device QA still needed

- Confirm the lobby, human orientation, materials, animation, lighting and gate motion render correctly in Chrome / Firefox with WebGL 2.
- Verify the full six-step expedition with physical keyboard/mouse input.
- Verify simultaneous joystick, camera swipe, run, jump and interact on Android Chrome and iOS Safari.
- Check portrait and landscape at 320, 390, 844 and 1024 CSS pixels. `tests/mobile.html` provides a local iframe fixture for layout inspection; it does not emulate physical hardware.
- Measure frame rate, GPU memory, thermals and loading on actual lower-end phones. Select Low graphics if necessary. No FPS or device-performance claims are made.
- Confirm keyboard dialog focus, screen-reader labels and touch targets on target devices.

Planned later: DSA Forest, OS Station, SQL sandbox, bots/combat, accounts, squads, voice, matchmaking, authoritative multiplayer, online AI, Knowledge Storm and leaderboard. None is connected in Phase 1.

## Assets and permissions

The human model is adapted from Cesium Man © Cesium, licensed CC BY 4.0. The source texture/logo was removed from the packaged GLB, and original materials are applied at runtime. Barlow fonts are SIL OFL 1.1. World geometry, UI and procedural sound cues are original. Full credits are in [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md).


## Live game

Play at https://codeverse-game-smoky.vercel.app/ . Deployment status, the avatar sizing fix and the exact verification limits are recorded in docs/DEPLOYMENT_REPORT.md.
