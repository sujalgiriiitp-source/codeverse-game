# CodeVerse — Phase 2 Combat Operations

The existing CodeVerse 3D game now includes a single-player combat expedition in DBMS City. Select **Combat Operations** in the lobby. **Learning World** preserves the original Phase 1 expedition, gate progression and separate saved progress.

This is implemented gameplay code with a production build. Rendered Phase 2 gameplay and physical Android controls still require acceptance testing; the testing browser blocked access to this workspace's preview.

## Play the included build

Extract the ZIP, open the `CodeVerse_Phase2` folder and run:

```bash
python3 PLAY_GAME.py
```

Open `http://127.0.0.1:5173/` in a WebGL 2-capable browser. No Node installation is needed for the included build. Choose Combat Operations, then START GAME. The blaster is beside the landing point. Settings lets you choose Easy, Medium or Hard before launch, and High or Low / mobile graphics.

## Develop

```bash
npm ci
npm test
npm run dev
```

```bash
npm run build
npm run preview
```

Vercel uses Vite, `npm ci`, `npm run build`, output `dist`, Node 24.x. No API keys, backend or new dependencies are required. Hosting Phase 2 is pending authorization; the Phase 1 production deployment was not changed.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | WASD / arrows | Movement joystick |
| Look | Right mouse drag; wheel to zoom | Swipe the world |
| Sprint / jump | Shift / Space | RUN / JUMP |
| Fire | Hold left mouse button | Hold FIRE |
| Equip | 1 blaster / 2 plasma / 3 Logic Pulse | Weapon rack or inventory |
| Reload plasma | R | Reload in the weapon console |
| EMP / shield recharge | Q / F | EMP / SHIELD |
| Loot / terminal | E | INTERACT or nearby prompt |
| Inventory / Nex | I / N | Header buttons |
| Pause / back | Escape | Pause button |

Use landscape orientation on mobile. Joystick, camera, fire and sprint have independent pointer handling. Real multi-touch, device performance and layout acceptance tests are pending. Opening an inventory or DBMS question pauses combat; there is no question timer.

## Weapons and resources

- Energy Blaster: 20 damage, 0.34-second cooldown, unlimited basic bolts; physically collect it first.
- Plasma Rifle: 13 damage, 0.13-second cooldown, twelve-round magazine, 1.6-second reload. Ammo packs add 24 reserve rounds and ten ability energy.
- Logic Pulse: 48 damage, 0.85-second cooldown, 18 earned energy per shot. Decode JOIN to unlock it.
- EMP: 40 earned energy, 12-second cooldown, 11 m radius; disables sentinels for five seconds and dissipates incoming enemy bolts in that radius.
- Health kits restore 30 health. Batteries charge shield to 50. Logic Boost adds 25 energy and 50% damage for 15 seconds. Revive Tokens restore a knocked explorer after a 2.5-second revival. Checkpoint recovery is always available.

Primary Key grants a 50-point shield and unlocks its recharge ability. Index awards a Speed Boost charge. JOIN unlocks Logic Pulse. Optional Normalization grants twelve seconds of protection. Repeating a solved question does not duplicate rewards. Correct concepts and defeated sentinels earn ability energy; the basic blaster remains available if energy or ammunition runs out.

## Three operations

1. **Data Defender:** collect equipment, decode Primary Key, remain near the database terminal for eighteen accumulated seconds and defeat the defense wave. Sentinels can damage the terminal. If it fails, retry from the checkpoint.
2. **JOIN Tower Assault:** decode INNER JOIN at the tower and defeat its three defenders. Logic Pulse is available as a reward.
3. **Index Garden Escape:** collect at least three caches, decode Index, activate a Speed Boost and reach northern extraction while pursuers chase you. Killing pursuers is optional.

Each operation awards energy/XP, advances a checkpoint and includes an educational recap. In combat mode the city gate is open for basic exploration; Learning World retains the original locked gate.

## Source and preservation

- Development branch: `phase-2-combat`.
- Phase 1 source: `main` and `phase-1-preserved` Git tag.
- The release includes `codeverse-history.bundle`, containing the local source commits and branches. To reconstruct the repository:

```bash
git clone codeverse-history.bundle codeverse
cd codeverse
git switch phase-2-combat
```

`RELEASE_COMMIT.txt` records the packaged commit. The GitHub connector returned 404 for the expected `sujalgiriiitp-source/codeverse-game` repository; no unrelated repository was created and nothing was pushed. Phase 2 was not deployed to Vercel.

## Verification and limits

See `docs/PHASE2_TEST_REPORT.md` for the actual results and `docs/PHASE2_REPORT.md` for implementation details, animation scope and remaining acceptance work. Raw test/build output is included. The previous Phase 1 README is retained as `docs/PHASE1_README.md`.

The human model remains Cesium Man, CC BY 4.0, with original explorer materials. Phase 2 weapon and drone geometry is original. The additional human actions use procedural poses/recoil layered over the existing licensed skeletal walk animation; they are not newly imported motion-capture clips. See `docs/ASSET_LICENSES.md`.
