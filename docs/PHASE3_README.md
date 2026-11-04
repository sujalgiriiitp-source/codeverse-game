# CodeVerse — Phase 3 Learning Universe

Continue the existing Phase 2 game in three worlds: **DBMS City**, **DSA Forest** and **OS Space Station**. Choose a world, choose peaceful **Learning World** or **Combat Operations**, then launch. This is a local single-player game with a real Three.js scene, licensed human avatar, movement, loot, inventory and the shared Phase 2 combat engine.

**Verification:** 104 automated tests pass, including the original 60 regression tests. Production compilation and HTTP delivery of all 19 bundled files pass. Rendered Phase 3 3D gameplay, actual mobile multi-touch, visual layout and real-device performance remain unverified because available browsers could not reach the workspace preview. Do not treat CPU simulations as browser gameplay tests.

## Play the included production build

Extract this archive, open `CodeVerse_Phase3`, and run:

```bash
python3 PLAY_GAME.py
```

Open `http://127.0.0.1:5173/` in a browser with WebGL 2. The included build requires Python, but no Node installation. The server binds to your own laptop; the Android phone cannot use the laptop's `127.0.0.1`. Android needs a separately hosted deployment or a deliberately configured local-network server. Phase 3 has not been published.

Use **START GAME / CONTINUE EXPEDITION** to enter the selected world. Pause and **Return to lobby** to travel. Inventory, weapons and learning progress are shared; collected caches and defeated new-world enemies are recorded per world. Each new-world learning beacon offers a workbench. Interact with numbered blocks directly in 3D, or use the workbench's touch/keyboard buttons. Claim a mission reward after the final exercise. Finish all learning sites in a world and interact with its northern extraction beacon.

The new-world **Return to landing zone** action repositions you; it preserves earned learning and collected gear. The existing DBMS **Start a new expedition** retains its original reset behavior for that expedition. Phase 1/2 save keys are retained, and existing combat saves are imported into shared progression.

## Worlds and learning

| World | Locations | Interactive content |
| --- | --- | --- |
| DBMS City | Existing Primary Key Gate, Index Garden, JOIN Tower, optional Normalization Vault | Original learning expedition and three combat operations preserved |
| DSA Forest | Array Valley, Linked List Bridge, Stack Tower, Queue Station, Binary Search Forest, Sorting Arena, Tree Temple, underground Graph Maze | Arrays and shifts; pointers; LIFO/FIFO; binary search; five sorting algorithms; three tree traversals; BFS/DFS and shortest paths |
| OS Space Station | Process Control, CPU Scheduling, Memory, Deadlock, Synchronization, Virtual Memory, File System | Process tokens; four CPU policies and Gantt metrics; allocation/address translation; resource cycles; mutex/semaphore; FIFO/LRU page replacement; directory/permission/indexed-block operations |

There are **15 new topics and 49 guided exercises**, with meaningful item/ability rewards. Each topic awards 300 XP once. Progress includes local action histories, badges, contextual Nex explanations and recaps. Nex is an offline rule-based guide, with no live AI API.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD / arrows | Left joystick |
| Look | Right drag in combat; drag in learning; wheel zoom | Swipe the world |
| Run / jump | Shift / Space | RUN / JUMP |
| Loot / beacon / physical learning block | E | INTERACT / nearby prompt |
| Attack / reload | Left click / R | FIRE / console Reload |
| Equip | 1 / 2 / 3 | Weapon rack |
| EMP / shield | Q / F | EMP / SHIELD |
| Inventory / Nex / pause | I / N / Escape | Header buttons |

Combat and player movement pause during workbenches; there is no learning-question timer. Basic exploration is open. Optional learning barriers protect side routes. The stack reward powers a moving elevator; the forest's central ramps lead down to the graph chamber. Low quality reduces pixel ratio, shadows and distant details; sustained slow rendering automatically reduces High to Low. No FPS target has been measured or certified.

## Develop

```bash
npm ci
npm test
npm run dev
npm run build
npm run preview
```

Vercel settings remain Vite, `npm ci`, `npm run build`, output `dist`, Node 24.x. No backend, API key or new dependency was added. World scene modules load on demand. The previous production game has not been changed by this phase.

## Source and Git history

Branch: `phase-3-universe`. Phase 2 baseline: `a86929e`. The archive's `RELEASE_COMMIT.txt` records the packaged source commit. `codeverse-history.bundle` preserves all local branches and tags:

```bash
git clone codeverse-history.bundle codeverse
cd codeverse
git switch phase-3-universe
```

The available GitHub connection still returns 404 for `sujalgiriiitp-source/codeverse-game`. No new repository was created and Phase 3 was not pushed. No Phase 3 preview or production deployment was made.

See `docs/PHASE3_REPORT.md`, `docs/PHASE3_TEST_REPORT.md`, raw test/build output, HTTP checks, previous-phase reports and `docs/ASSET_LICENSES.md`.

## Scope and acceptance work

These are original procedural worlds and finite educational simulations. Advanced OS operations and algorithm choices use in-world workbenches alongside physical blocks; they are not a general-purpose OS emulator or coding editor. Enemy archetypes share the existing drone model and FSM, with world-specific names, positions and environments. Ramps/platforms use lightweight height-surface physics. Multiplayer, backend accounts, arbitrary code execution and live AI are outside this phase.

Before promotion, test the actual 3D scene, camera, underground geometry, moving platform, pointer links, sorting motion, collision alignment and combat in a WebGL-enabled browser, plus touch controls and readable layouts on a real Android device.
