# CodeVerse Phase 1 implementation plan

Source brief: the complete four-page CodeVerse idea and build plan supplied on 3 November 2026.

The long-term product includes a social learning world, AlgoArena, DSA Forest, OS Station, real coding/SQL sandboxes and eventually authoritative multiplayer. This release covers a compact, genuine single-player DBMS expedition. The requested scope also includes the inventory, learning missions and basic polish described as subsequent milestones in the PDF.

1. Bootstrap React 19, TypeScript and Vite, with Three.js, React Three Fiber, Drei and Zustand.
2. Create an original cinematic lobby, reusable animated human model, world geometry and local asset pipeline.
3. Separate collision/movement rules from rendering; implement third-person camera, running, jumping and collision-aware camera distance.
4. Build the landing district, enterable archive loot depot, Primary Key Gate, Index Garden, JOIN Tower and extraction point.
5. Connect proximity interaction, distinct ground loot, consumable inventory, three applied DBMS questions, animated gate, mission state and concept recaps.
6. Add scripted Nex guidance, keyboard/mouse controls, multi-pointer touch joystick and actions, pause, settings, map and local save/continue.
7. Validate the production build, domain integration tests, character loading/animation and map reachability. Perform browser QA where supported; record remaining limits explicitly.

## Acceptance criteria and status

| Requirement | Implementation | Verification |
| --- | --- | --- |
| React / TS / Vite / Three / R3F / Drei | Included | Production build passes |
| Original futuristic 3D lobby | Included | Render not verified: QA browser disables WebGL |
| Actual human GLB and skeletal walking | Included; original suit materials | Loader and animation transform test passes |
| Walk, run, jump; no diagonal speed bonus | Included | Domain tests pass |
| Third-person drag/swipe camera; scroll zoom | Included, with obstacle shortening | Real browser rendering/input QA pending |
| World collisions and map boundaries | Included | Physics and route tests pass |
| Three DBMS landmarks and missions | Included | Domain completion and route tests pass |
| Ground loot and enterable loot building | Included | Proximity, inventory and route tests pass |
| Wrong answer retry / correct gate opening | Included | State and physical access tests pass; opening animation visual QA pending |
| Nex and concept recaps | Scripted; no connected LLM | Logic/markup present; device QA pending |
| Desktop and mobile controls | Implemented | Physical input/device testing pending |
| Local progress / inventory saving | Versioned browser storage | Save/continue/reset tests pass |
| Responsive UI and low graphics mode | Implemented | CSS breakpoints present; real-device visual/performance QA pending |
| GitHub and Vercel | Configuration and instructions supplied | Not pushed or deployed; authorization pending |

No live players, multiplayer, online AI or combat are simulated. The UI labels future worlds and AlgoArena as coming later.
