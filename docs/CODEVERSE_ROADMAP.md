# CodeVerse • From prototype to a squad learning game

**Engineering and release plan • 31 December 2026**

Baseline [main at 181bb7f](https://github.com/sujalgiriiitp-source/codeverse-game/tree/181bb7f7be1d6a3f2d8ad1786a015f79bc72ce50) · First audience: Indian college students playing on laptops and Android phones.

## 1. Product decision

Build **one eight-to-twelve-minute DBMS City rescue** for one to four players. A squad should be able to enter, read the environment, move under pressure, restore a database together, extract, and solve a new problem individually. Keep a calm, untimed route through the same learning objectives. Keep 4v4 in a separate experimental queue. Expand when both the learning and device tests pass.

Use BGMI as a reference for responsive movement, spatial awareness, reliable squad communication and readable equipment. Give CodeVerse its own locations, characters, interface, animations, sound and rules. A photorealistic open world with large matches would require a separate content budget and device study. The first release should prove the experience at a much smaller scale.

### What exists on main

| Area | Evidence in the repository | Consequence |
|---|---|---|
| Client | [GameScene](../src/components/GameScene.tsx), [Character](../src/components/Character.tsx), [City](../src/components/World.tsx), [assets](../public/assets/CHARACTER-LICENSE.md) | React 19, TypeScript, Vite, Zustand, Three.js, React Three Fiber and Drei. A licensed skinned explorer, procedural buildings, forest and station, lighting, fog and graphics presets already run in WebGL. A single walking clip and additive poses limit realism. |
| Motion | [Physics](../src/game/physics.ts), [camera](../src/game/camera.ts), [prediction](../src/network/prediction.ts) | Shared movement, collision substeps, jump, sprint, crouch, slide, aim, camera clipping, touch controls, predicted movement and replay of unacknowledged inputs. Build on these. |
| Learning | [World sites](../src/game/universe/worlds.ts), [Phase 3](PHASE3_README.md), [labs](../src/game/learning/catalog.ts), [adventures](../src/game/adventure/catalog.ts), [mastery](../server/learning/mastery.ts) | Three DBMS core challenges plus optional normalization in combat, 15 DSA/OS sites with 49 documented guided exercises, nine lab concepts and ten story missions. These overlap. Restricted SQL, Safe Flow and interactive validators exist. Nex is scripted. |
| Social and competition | [Server](../server/server.ts), [arena](../server/arena/matchmaking.ts), [voice](PHASE10_SOCIAL_UNIVERSE.md), [championship limits](PHASE8_KNOWN_LIMITATIONS.md) | Accounts, parties, readiness, friends, chat, pings, knock/revive, Nexus, study rooms, private opt-in peer voice, bounded arena and tournaments. Four seats in Nexus, up to eight in a 4v4 arena. Registrations across rounds do not equal one large match. |
| Runtime | [Client](../src/network/client.ts), [server](../server/server.ts), [database](../server/db.ts) | Node 24 HTTP and WebSockets, 20 Hz simulation, 10 Hz snapshots, 60 Hz predicted input steps, roughly 100 ms remote interpolation. Six SQL migrations, local PGlite and hosted PostgreSQL. Rooms, tickets and peer connections live in one process. |
| Hosting | [README](../README.md), [Vercel](../vercel.json), [Render](../render.phase9.yaml), [startup](../server/index.ts) | README describes the public site as Phase 3 solo. No verified live Phase 10 deployment in this review. Legacy staging blueprints and a Vercel fallback to championships staging cannot serve as a matched release. No GitHub Actions workflows on the reviewed main commit. |

### What I verified

- A clean dependency install and **244/244 baseline tests** passed locally. The review branch passed **249/249 tests** plus the frontend, server and extension builds. Browser inspection showed navigation covering objectives and action controls on desktop and simulated mobile. Separate browser runs exercised a touch pickup, opening Play Online, walking to Primary Key, answering, returning to the lobby and continuing the mission.
- The local [arena harness](../scripts/arena-load.ts) ran two squads of four for 20.49 seconds with a reconnect and scheduled outbound delay in the second half. All eight reconnected or stayed connected, zero harness errors, p95 tick work 0.64 ms, p95 snapshot gap 116 ms, worst gap 545 ms. About 500 KB/s total measured inbound data across clients means roughly **62.5 KB/s per player**, or about **37.5 MB per ten minutes** at that rate. This short loopback test shares one process with clients and PGlite. It cannot establish internet latency, server capacity, battery, rendering speed or production cost.
- The Dockerfile's build-stage file set failed TypeScript compilation because [server/index.ts](../server/index.ts) imports extension/identity.json. Adding the missing copy allowed a reconstructed build stage to compile. Docker itself and managed infrastructure were not exercised.

### Fixes on this review branch, pending merge

The Game Hub consolidates overlapping menus. The branch adds an objective bearing and distance, adjusts touch layouts, updates lighting, skyline, explorer stance and camera response, handles simultaneous aim/fire releases, aligns the camera with unlocked gates, corrects world-specific Continue state, preserves weapon ownership when entering learning, and restores a way to recharge a spent escape boost. It also fixes the Docker build inputs and Vite entry scan. See [regression cases](../tests/expedition.test.ts). These changes are incremental. Real-device ergonomics, the art pipeline and release infrastructure remain open.

### Education through play • Feature 05 update, 1 January 2027

The goal is for a CS student to recall an idea, explain it and apply it to an unfamiliar problem. Use the quality of movement, animation and feedback to keep the learner engaged. Track independent transfer and delayed recall alongside technical performance. Kills, session length, purchases and time online cannot establish mastery.

**A spatial memory palace.** Keep Nexus as the social and study hub. Give each subject a distinct zone and each concept a stable landmark. Reuse its silhouette, name and spatial relationship in practice, squad missions and revision. Let students predict an outcome, manipulate the system, see a consequence and explain why it happened. Revisits change the data or constraints at the familiar location. Preserve the peaceful route for every learning outcome.

| Zone and landmark | Student action and mental model | Campaign feedback in Feature 05 |
|---|---|---|
| DBMS City · JOIN Tower | Connect records through matching keys and retrieve the correct joined rows. | Keep the Logic Pulse unlock. Train its grip at the tower. |
| DSA Forest · Binary Search Forest | Choose the midpoint and eliminate half the sorted range. | Steady the Energy Blaster, alongside the existing precision reward. |
| OS Station · CPU Scheduling Arena | Dispatch jobs and reason about the next process and waiting time. | Steady the Plasma Rifle, alongside the existing speed reward. |

The [handling packs](../src/game/learning/handling-packs.json) connect existing challenges to equipment. A first clear reduces visible weapon sway by 10%. Validated mastery increases the reduction to 20% total. All learners get the same responsive controls and complete hand animation. A due review never confiscates earned equipment. The HUD points back to the relevant landmark. See [handling and verification](WEAPON_HANDLING.md).

**Retrieval and ranks.** Schedule the next fresh variant after 1, 3, 7, 21 and then 30 days of spacing. A later independent review day advances the interval. Guided or corrected work schedules another opportunity after one day. Already stored due dates remain intact. Keep Arena rank based on competitive outcomes and Mastery rank based on verified concept evidence. They need separate displays, histories and scoring. Arena evidence can record participation in a validated task. It does not count as an independent lab solution. Feature 10 delivers these two views in NEX Lab → Ranks.

**Feature 09 · teach-back revive.** [Cooperative rescues](TEACH_BACK.md) pair a short rule with a new application question. Normal recovery continues automatically. A limited server-validated health bonus is available for a correct pair. Assisted evidence schedules review without independent mastery credit. Arena and solo rules remain intact.

**Feature 10 · separate ranks.** The authenticated Ranks view reads current-season ranked AlgoArena survival Elo and the ten latest final rating changes. A player without a finalized rating appears as Unranked. Coding tournament ratings remain in championships. Mastery rank counts each registered lab once after three independent successes, three distinct variants and two UTC dates. It carries across seasons and keeps a separate history of recent independent practice days. Review reminders never revoke earned rank. No guild, XP, local card or rescue counters enter either score.

**Feature 11 · restore city dispatch.** Solo Learning World, online learning, practice and co-op now use record-driven trials at the Primary Key Gate, Index Garden and JOIN Tower. Ping a solo objective to label the site. Choose a route and inspect its trace before submitting. Errors are reversible. The courier at the gate and the terminal previews are local visuals. The server recomputes online outcomes and records the first successful plan with an evidence version, account-derived case and curriculum ID in the existing reward transaction. This is guided practice. Action IDs stay compatible with existing clients and never qualify as independent proof or affect Elo.

Case generation uses 64 deterministic variants. Different accounts can share a case. The existing co-op assignments and final validation task remain in place. Explicit role handover, independent unseen transfer cases, shared vehicle simulation and the learner pilot below remain future work.

### Extending the curriculum

**Feature 06 · concept packs.** [Curriculum v1](CURRICULUM.md) binds ten DBMS City concepts and thirty self-checks to existing locations. The NEX Lab Concepts tab reads versioned JSON through a strict graph validator. New subjects at registered sites can use the same guide. Practice remains separate from validated mastery. External academic review and wider course coverage are pending.

**Feature 07 · landmark lock-in and concept cards.** Solo Learning World now connects [a local card collection](CURRICULUM.md) to prerequisite progress, actual location, line of sight and a retrieval question. A tracked marker guides the player to a named place. These cards carry no ranked or account credit.

**Feature 08 · spaced retrieval.** [Review cards](CURRICULUM.md) revisits the landmark with a different question on the shared 1/3/7/21/30-day schedule. The oldest due card is first, hints persist, and guided answers or mistakes return after one day. This is local practice. Server lab evidence remains authoritative. Feature 09 also connects guided rescue evidence to revision.

Feature 05 provides a versioned, data-only plug-in boundary for **handling rewards**. The current world renderer, lab catalog and validators still enumerate supported worlds and activities. Migrate those systems incrementally before calling whole subjects plug-and-play.

| Contract for a future subject pack | Acceptance rule |
|---|---|
| Subject, zone, asset manifest and landmark IDs | Stable IDs, localized labels, reachable coordinates, collision and spawn tests, mobile LODs and a peaceful route. |
| Concept, prerequisites, misconception, examples and transfer variants | Validate links and prerequisites, reject cycles, require independent faculty review and an accessible hint path. |
| Challenge kind, evidence schema and rewards | Reference a known server evaluator by ID. Treat packs as data. Validate on the server and issue idempotent personal credit. New evaluator kinds require separate engineering and safety review. |
| Revision, persistence and compatibility | Share one scheduler and account ledger. Version the content, migrate renamed IDs and pin sessions to a compatible client and server catalog. Reject ambiguous packs before release. |

Extend the same contract to ML, Web, Crypto and Data Analytics. Examples include evaluating a classifier on held-out data, tracing a request through a web service, choosing a safe storage API and identifying bias in a dashboard. These are future subjects. A new concept using a supported validator should need only content, assets and tests. Keep subject-specific branches out of the movement, hand IK, camera and networking loops.

### Feature 12 · realism pass specification

The [rendering implementation and comparison log](ENVIRONMENT.md) records the DBMS City benchmark, shared zone upgrades, effect gates and outstanding hardware checks. Physical phone acceptance remains open.

Apply this checklist to each CodeVerse zone and its concept landmarks. For every item record either an implementation or a deliberate graphics-tier gate with measurements. Preserve stable landmark identity, route cues and question legibility.

1. Procedural Noise
2. Normal Maps
3. Roughness Map
4. Ambient Occlusion
5. HDRI Sky
6. Soft Shadows
7. Planar Reflection
8. Subsurface Scattering
9. Particles
10. Volumetric Light
11. Motion Blur
12. Color Grade

**Phone budget.** A steady 30 fps on weak phones is the acceptance floor (33.3 ms per frame). Benchmark the same camera path, traversal and combat on low-end physical devices after thermal warm-up. Capture frame times, missed frames, memory and sustained fps. Reduce the cost or gate a step before accepting a regression. Keep Feature 01 adaptive scaling and a low-cost fallback. Use baked ambient occlusion and contact shading, packed material maps, small prefiltered skies, capped instanced particles and simple color transforms for low tiers. Reserve planar reflection, subsurface scattering, volumetric light and motion blur for devices with measured headroom. On weak devices use environment probes, diffuse wrap, depth fog and crisp unblurred motion. Default motion blur off, respect reduced motion and keep UI sharp.

**Scene workflow.** For each landmark in DBMS City, DSA Forest, OS Station and Nexus, choose an approved reference and lock the camera and lighting conditions. Work through these steps in order.

1. Block out a walkable route and silhouette at real dimensions in metres.
2. Build reusable procedural details on the simple volumes, with separate lightweight collision.
3. Assign physically based surfaces and calibrate their response to sky illumination.
4. Instance repeated objects and vegetation. Cull by distance and preserve mobile frame time.
5. Ground characters and buildings using shadow maps and local contact shading.
6. Where water belongs, shade it with appropriate reflections and edge foam.
7. Add controlled emissive lighting and legible night navigation cues.
8. Budget atmospheric particles such as rain, mist and spray by zone.
9. Finish with restrained bloom and a consistent color grade.

**After every step** capture matched screenshots on the target tiers, compare them against the chosen reference, write down the three largest differences, correct exactly those three, and repeat the same camera path and performance checks. Keep the comparison and timing evidence. Do not accept the step or move on until movement stays smooth. References and on-device captures must be real and traceable.

### Feature 13 · sustained phone performance measurement

The [active-play check](ENVIRONMENT.md#feature-13--one-minute-gameplay-check) measures a minute of frame intervals locally in Settings. Record repeated warm runs on real phones for DBMS City, combat and traversal before signing off on the 30 FPS target. Use the slowest second, frame-time distribution and slow-frame counts to choose the next optimization.

### Feature 14 · city and lobby draw calls

The city shell and lobby skyline now each use two instanced material groups. At DBMS spawn, compare the Low draw count with the 100-draw Android budget. Check the depot, Primary Key Gate and adventure layout as well as the open street. Keep the active-play frame and thermal gates separate from the draw count.

### Feature 15 · field map and study waypoints

Tap the minimap or press M to open the current zone. Pin a numbered place or choose its searchable list entry. Drag to pan after zooming, pinch or use the wheel, or focus the chart for +, −, arrow keys and Home. M or Escape returns to play. Clear a waypoint from the HUD or the map. Bearings and distances lead directly to anchors, without computing a walkable route. A tracked card and the current mission remain independent of a temporary map pin.

The north-up SVG reads existing mission targets, scene positions, lab offsets and room snapshots. It samples at most 8 times per second on Low and about 15 on Ultra, with a slower refresh in the dialog. No network messages or extra WebGL passes are required. A visit lasts one run and requires range, height and line of sight. Campaign clears, device cards, due dates and available account lab records remain separate. Opening a lesson at a landmark still uses the normal collection checks. Competitive maps use server-supplied contacts and active terminals only.

### Feature 16 · mobile controls and live performance

Drag the stick to move, push past the rim to sprint or hold Sprint. Swipe the world to look. Drag Fire to track targets with the firing thumb. A separate look finger takes priority while both are down. Jump also triggers traversal at suitable cover. Interact uses the same nearby target as E. Study here remains available at a reachable pinned concept. Pause → Settings lets you switch hands, adjust touch opacity and toggle the performance HUD. Preferences stay on this browser.

Press P during play to toggle the HUD. It starts off. Each update covers at least a third of a second of active play. FPS is frame count divided by elapsed time. Frame time is the mean interval in milliseconds. Draws and triangles cover the last completed renderer frame. The graph, where space allows, shows up to 24 samples with a dashed 33.3 ms reference. The live display clears across menus, loading and visibility changes. Use the separate one-minute check for sustained measurements.

Before phone sign-off, test both hands and orientations with screen cutouts, move and aim while firing, interrupt play with a system gesture, reopen a pinned lesson and confirm inputs are released. Compare warm runs with the HUD enabled and disabled on physical devices.

## 2. Build a mission that teaches through play

**First slice – Restore the city dispatch network.** Reuse Database Breach, JOIN Tower and Index Recovery. In the first 60 seconds, teach movement, a single ping and interacting with a broken dispatch kiosk. Show two residents with the same name. A wrong identifier misroutes a visible delivery drone. A correct identifier powers the gate. Keep attempts reversible, with no loss of learning credit for a teammate's error.

| Stage | Player action and world response | Evidence the server should accept |
|---|---|---|
| DBMS City | Scout finds records. Operator selects a unique key. Analyst joins orders with routes. Validator chooses an index under a lookup budget. Trucks leave for the correct districts. | Check uniqueness including nulls, compare result sets with repeated keys and missing matches, then count simulated page reads. Give each member a different verification case. |
| DSA Forest | Repair a bridge by fixing links, then dispatch a rescue drone through an unweighted graph. Later add weighted edges. | Validate pointer reachability, BFS queue transitions and shortest hop count. Ask why BFS fails with weighted costs before introducing Dijkstra. |
| OS Station | Route jobs through a reactor, change a Round Robin quantum, free frames and resolve a circular wait. Power and queue displays respond in real time. | Replay dispatch order, waiting times, page faults and the wait-for graph from a server seed. Accept equivalent valid recovery orders. |
| Later subjects | ML, Web, Crypto and Data Analytics through subject packs. | Build only after measured completion and transfer on the first three worlds. Each subject needs a validator, counterexample, accessible hint and independent review. |

Rotate roles each stage. Combine jobs for one or two players. On disconnect, reserve the seat briefly, then offer explicit reassignment. Credit only recorded contributions. In solo, keep all actions available sequentially. In combat, pause local hazards during reading or create a protected co-op workstation with another job for active teammates.

**Progression.** Separate campaign unlocks, concept mastery and competitive Elo. Keep first-clear XP idempotent. Award cosmetics for teamwork and repeated practice. Reset competitive loadouts equally. Use the shared 1, 3, 7, 21 and 30 day review schedule. Preserve the requirement for three independent successes across at least three variants and two days. Hints teach but do not qualify as independent mastery. Show the misconception, a worked example, then an unseen variant. Never promote localStorage XP to ranked progress.

**Implementation.** Introduce a versioned mission definition with prerequisites, world anchor, role slots, seed, actions, success predicate, retry/checkpoint, hint levels, localized text and evidence version. Put deterministic state transitions in shared TypeScript, keep hidden expected answers on the server, and map validated events to doors, lights, vehicles and UI. Store attempt, evidence and unique reward in one transaction. Add replay fixtures for every mission. Keep the current bounded evaluators. A future general-purpose code judge needs a separately isolated service, no network, resource limits, disposable jobs and its own review.

**Pilot gate.** Recruit 24–40 consenting learners, balanced across device tiers. Log the denominator, hints and failures. Target 80% reaching the first interaction within 90 seconds without assistance, 70% finishing the rescue within 15 minutes and 70% independently solving an unseen follow-up. Compare matched pre/post questions and repeat at day seven. Report returning participants separately from dropouts. A small pilot guides iteration and cannot establish educational efficacy.

## 3. Graphics, controls and performance

Keep the web client for the first slice. Rewriting multiplayer, validation and three worlds before testing the art budget would slow learning. Keep WebGL2 as the supported baseline. Profile WebGPU separately. If low-tier performance still fails after two optimization passes, benchmark the same street, rig and four-player encounter in Unity URP on Android. Consider Unreal for a separately funded high-end PC target. Keep the Node protocol and learning services portable across clients.

1. **Art direction.** Build a 100 m reference district with a rain-darkened transit street, lit terminal interiors, utility alleys and visible extraction tower. Use consistent meter scale, landmark silhouettes and believable signage. Give the forest a canopy, rope bridges and moving water. Give the station pressure doors, service tunnels and readable machinery. Preserve color-independent symbols for interactable objects.
2. **Asset pipeline.** Author original or licensed modular kits in Blender. Record creator, license and attribution. Export glTF/GLB with pivots, UVs, simple collision proxies and three LODs. Automate mesh optimization, KTX2/Basis textures, asset-size checks and CDN manifests. Load only the current district. Bake ambient occlusion and indirect light. Use environment reflections, one shadowed sun on high and blob shadows on low. Instance foliage and repeating windows. Cull interiors and pool decals, projectiles and effects.
3. **Character and feel.** Rig idle, directional walk/run, strafe, stop, jump, land, vault, reload, revive and crouch. Blend by floor speed and angular velocity. Validate the implemented foot placement, traversal and two-hand equipment alignment on each new skeleton. Drive gameplay from shared movement rules. Add surface footsteps, spatial cues, occlusion and captions. Use immediate local feedback and server-confirmed hit and reward indicators.
4. **Input and renderer.** Separate actions from devices. Add remapping, optional pointer lock with Escape, adjustable dead zones, ADS sensitivity, left-handed HUD, movable 44–56 px buttons and optional permission-based gyro. Test simultaneous move/look/fire. Honor safe areas and reduced motion. Keep controls outside the reticle. Use narrow Zustand selectors, typed arrays and pooled vectors. Remove per-frame diagnostic serialization outside QA builds. Retest the adaptive quality controller and manual override on each device tier.

### Proposed budgets, to be measured on devices

| Tier | Reference target | Frame gate | Initial scene budget |
|---|---|---|---|
| Desktop high | M4 MacBook Safari and Chrome, RTX 3060 Windows, 1080p | Median ≥60 FPS, p95 frame ≤20 ms | ≤350 draws, 700k visible triangles, 2K hero maps |
| Android balanced | Snapdragon 778G class, 6 GB, 720–900p internal | Median ≥45 FPS on high-refresh screens, p95 ≤28 ms. Offer stable 30 on 60 Hz displays | ≤180 draws, 300k triangles, 1K maps |
| Android low | Snapdragon 680 class, 4 GB, 540–720p internal | Median ≥30 FPS, p95 ≤40 ms | ≤100 draws, 150k triangles, 512–1024 px maps, no dynamic shadows |

Measure after warm-up over a repeatable 20-minute four-player route, including traversal, combat, a lab, background/resume and extraction. Log thermal drift, peak memory and 1% lows. Target <15% FPS degradation from first to last five minutes, no GPU context loss, <10% retained memory growth after three world swaps, and touch-to-camera p95 <100 ms. First interactive lobby ≤5 seconds cold on 10 Mbps and 80 ms RTT with ≤4 MB compressed critical content. Stream remaining cells with progress and cancel support.

For one-region play aim at p95 RTT ≤120 ms, p95 tick work ≤25 ms within 50 ms, p95 snapshot gap ≤160 ms on a clean link, and ≤25 KB/s average gameplay downlink per player excluding voice. Measure corrections over 0.5 m and stalled frames. Reduce repeated JSON with interest filtering, quantized transforms, acknowledged deltas and periodic full keyframes before raising tick rate. Version the wire format and retain a compatible rollback client.

## 4. Multiplayer architecture and release sequence

**Pilot.** Keep one authoritative room owner. Use the current Node HTTP and WebSocket service, PostgreSQL and a static frontend. Clients submit intent. The server checks sequence, movement, proximity, cooldown, permissions, puzzle evidence and reward uniqueness. Continue client prediction and reconciliation. Add measured interpolation jitter buffering, bounded lag compensation for shots, and explicit disconnected/rejoining states. Keep pings and text available with voice off.

**Scale path.** The current server stores peers, tickets and rooms in maps and cancels transient matches on startup. Adding replicas against the same database can split parties and invalidate matches. First implement draining and ownership-aware startup recovery. Then split stateless account, content and matchmaking APIs from stateful regional room workers. Use Redis for short-lived join tickets consumed once, party presence, queues and room leases with ownership epochs. Route WebSocket upgrades and reconnects to the owning worker. Keep positions in memory. Write durable checkpoints and idempotent outcomes to PostgreSQL. Never put a database round trip in every movement tick.

Choose a region by squad latency, then party size, topic and skill. Keep squads intact. Offer private codes and practice when queues are slow. On a worker crash, invalidate its lease, recover from a trusted checkpoint where supported, otherwise void the round without a rating penalty. Protect against duplicate outcomes during retries. Autoscale on tick lag, memory, active seats and queue age. Leave 30% spare measured capacity. Admit new squads only when a whole squad fits. Expand beyond eight players per match only after profiling network fan-out, visibility and fairness.

**Voice.** Keep the existing opt-in private WebRTC rooms limited to four. Add a managed TURN relay or coturn with expiring server-issued credentials and a TLS fallback. Test cellular-to-Wi-Fi, campus NAT, microphone denial, mute, block, leave and reconnect. Keep voice disabled for public spaces during pilot. Provide a reporting and moderation queue before broader launch. Consider an SFU only if measured uplink or group size requires it. Record no audio.

## 5. Prioritized delivery

Planning estimate for two full-time engineers, one technical artist and part-time CS teaching and QA support. A student team can ship the first two stages independently. Re-estimate after the first device benchmark.

| Priority and time | Owner and work | Exit decision |
|---|---|---|
| P0 • Weeks 1–2 | Client and platform engineers. Review this branch, instrument baseline, repair release config, add CI, set up a disposable database and restore test. | Green clean builds and real PostgreSQL smoke. Desktop and phone can start, interact, save and resume. No blocked controls. |
| P1 • Weeks 3–6 | Artist and client engineer. Finish the DBMS street, animation set, camera, touch and spatial sound. Learning lead authors transfer cases. | One solo rescue from arrival to extraction meets low-tier budget. Stop adding art until it fits. |
| P1 • Weeks 7–10 | Network and gameplay engineers. Role rotation, reconnect, checkpoint recovery, moderation, monitored invite-only staging. | Four physical clients finish together across networks. No lost or duplicated credit. Verify 4v4 separately. |
| P2 • Weeks 11–14 | Teaching lead and QA. Run the learning pilot and iterate. Apply the proven structure to one forest and one station mission. | Review completion and transfer results. All three missions meet accessibility and device gates or remain in preview. |
| P2 • Weeks 15–18 | Platform team. Regional load, incident drills, public-mode review, compatibility and controlled rollout. | Release only proven capacity. Keep ranked and voice behind independent switches. |
| P3 • Capacity-driven | Additional zones, subjects, shared editor, native prototypes, regional fleets. | Each addition needs evidence of learner demand and a measured resource budget. |

### QA matrix

- **Per change.** Run TypeScript, unit and contract tests for collision, camera, reachability, malformed saves, mastery, seed equivalence, cooldowns, replay, permissions and reward rollback. Verify both local PGlite and hosted-style PostgreSQL migrations. Include visual comparisons with stable clock, input recordings and tolerant image thresholds.
- **Browser and device.** Automate first boot, keyboard, multitouch, focus loss, sign-in, role assignment, incorrect answers, extraction, reload and account isolation. Test real Safari, Chrome and Android hardware at 360×800, 390×844, landscape and tablet sizes. Include readable text, color-independent cues, captioned sound and a no-voice path.
- **Network.** Run independent 2/4/8-client matches. Inject 50/120/200 ms RTT, 0/2/5% loss and 30 ms jitter. Exercise Wi-Fi handoff, stale tickets, disconnect during grading, slow consumers, host departure, worker death and database unavailability. Test WebSocket head-of-line stalls. Verify exactly one durable reward and no leaked private room events.
- **Capacity.** Ramp 8 → 32 → 64 → 128 concurrent players across separate bounded matches in staging. Hold each tier 30 minutes, then soak the chosen tier for four hours. Include login bursts, lab submissions and reconnects. Stop at the first breached budget. Initial admission cap equals 70% of the last passing sustained tier, rounded down to full squads. Track outbound GB per player-hour, TURN relay minutes, CDN traffic, DB I/O and cost per completed mission.

## 6. Deployment runbook

### A. Private vertical slice

1. **Environments.** Separate local, staging and production projects, secrets, storage and databases. Start with Vercel for Vite, a single always-on Render Node instance and managed PostgreSQL 17 in the same region on private networking. Measure Singapore against a Mumbai-region alternative from target campuses before committing to production. Use a Mumbai container service and same-region managed PostgreSQL if India RTT is materially better. Publish game assets via object storage and CDN with immutable content hashes, correct CORS and license records. Keep HTML and release manifests revalidating.
2. **Database.** Verify ownership, retention and backups before migrating anything. [Phase 10 notes](PHASE10_SOCIAL_UNIVERSE.md) list a previous database expiry of 5 December 2026. Treat that instance as unverified. Use a fresh, supported staging database and synthetic accounts. Configure TLS and exact private access. The current guarded bootstrap creates and marks its own schema, so let it initialize an empty target. Verify migrations 001–006, schema marker and search path. Do not precreate an unmarked schema, seed accounts or pass connection options. A schema on the same instance is not disaster recovery.
3. **Backend.** Build the exact Git SHA with Node 24, `npm ci --include=dev`, `npm run build:server`, then `npm prune --omit=dev` and `npm run start:server`. Include server/migrations in the runtime. Alternatively build and smoke-test Dockerfile.multiplayer. Use one instance and manual promotion. Route HTTPS requests and WSS upgrades on /socket with idle timeouts longer than heartbeat intervals. Keep all tokens, preview keys and database credentials out of client bundles and logs.
4. **Client.** Provision a stable protected staging origin, then set the matched backend URL explicitly before `npm run build`. Deploy dist. Remove the outdated Vercel fallback and replace phase-specific blueprints with a reviewed release definition using the approved commit. Use same-site app and API subdomains, validate exact Origin and credentialed refresh behavior on Safari and Chrome, and test logout. Never use a wildcard to enable arbitrary preview URLs.
5. **Smoke.** Confirm /health and protocol compatibility, database readiness, fresh sign-in, one-use socket ticket, two real browser profiles, room join, shared interaction, persistence after restart and denied access without preview credentials. Validate private voice separately. Preserve a solo fallback if the API is unavailable.

| Setting | Source and required value for current hosted preview |
|---|---|
| NODE_ENV, PORT | production and the platform-injected port |
| DATABASE_URL, DATABASE_SCHEMA | Secret managed PostgreSQL URL and exactly `codeverse_phase10` |
| PRIVATE_PREVIEW, PREVIEW_ACCESS_HASH | true and backend-only SHA-256 digest of an independently generated high-entropy preview key |
| ALLOWED_ORIGINS | Exact trusted frontend HTTPS origin list |
| VITE_REALTIME_URL | Public HTTPS base URL of this release's API, supplied at build time |
| Optional | VITE_VOICE_STUN_URL for reviewed STUN. Leave SEED_ACCOUNT_SCHEMA unset, organizer list and extension origins empty until specifically needed. |

### B. Public production and operations

**Public launch is blocked in the current code.** [Server startup](../server/server.ts) requires the guarded Phase 10 schema in production and requires preview protection there. Turning off PRIVATE_PREVIEW alone cannot enable public play. Implement an explicit, tested production environment and schema policy with independent credentials, a reviewed migration path, account recovery, abuse controls and separate staging checks. Preserve the fail-closed preview behavior. Validate proxy-aware client rate limits for campus NAT. Add account export/deletion, age-appropriate consent and retention, report triage, appeals and a support contact. Review voice privacy and extension access independently.

**CI/CD proposal.** Add GitHub Actions with least-privilege permissions and no deployment secrets on untrusted PRs. Pin Node 24 and dependency lockfile. Require `npm ci`, `npm test`, `npm run build:all`, `npm run build:extension`, PostgreSQL integration, container build/start, browser smoke, dependency and asset checks. Archive logs, bundle budgets and test results by commit. Schedule arena-load and device soak separately. The load script writes docs/phase5-load-report.json, so collect that result in a disposable checkout. Publish a signed image digest and matching web artifact. Use environment approval for production. Retain the previous working pair and versioned assets.

**Release order.** Verify backup and a disposable restore. Apply additive migrations once under a migration lock. Move schema creation out of the runtime account before public operation. Deploy a backwards-compatible backend, smoke, then the matching frontend. On one instance, block new sessions, drain rooms and use a scheduled maintenance window. Do not run overlapping server versions against active rooms until ownership-aware startup exists. After that change, canary whole new rooms at 5%, 25%, then 100%, observing at least 30 minutes and sufficient joins at each step. Keep existing sessions pinned. Drop old columns only after the rollback window.

**Monitoring.** Add structured release, region, room and pseudonymous trace IDs. Use OpenTelemetry, managed metrics and error tracking. Measure join failures, time to playable, client frame times, context loss, crash-free sessions, corrections, socket gaps, reconnects, tick debt, event-loop lag, heap, DB pool wait, slow queries, reward conflicts, relay use and per-mission completion. Separate /health liveness from a new /ready check for database, migration version and admission state. Run a synthetic two-client join every five minutes. Never log raw code, tokens, chat, SDP, ICE details or audio.

**Rollback and recovery.** Alert on 5xx above 1%, join success below 98% over at least 100 attempts, or p95 tick work above 25 ms for five minutes. Page immediately for privacy incidents or duplicated/lost rewards. Freeze rollout, stop ranked writes if affected, drain, restore the prior compatible artifact pair and verify a fresh room. Prefer forward data repairs to destructive schema rollback. Enable point-in-time recovery, encrypted daily backups and monthly isolated restore drills. Proposed RPO ≤5 minutes and RTO ≤60 minutes for durable data. Reconcile reward IDs and compare account counts after restore. Publish a status update for cancelled matches.

### Go/no-go checklist

- [ ] Release SHA, protocol, asset manifest and schema version match. Rollback owner and support contact named.
- [ ] CI, real PostgreSQL, container, physical-device and cross-network gates pass. Record sustained capacity and a spend ceiling.
- [ ] No blocked progress, duplicate credit, critical privacy defects or missing asset licenses. Voice and ranked can be disabled independently.
- [ ] First mission, accessible solo route, role handoff, day-seven review and account deletion tested.
- [ ] TLS, DNS, allowed origins, cookie refresh, preview isolation, WSS, backups, restore, admission cap, dashboards and alerts verified.
- [ ] Invite-only cohort signs off. Expand gradually. If a gate fails, hold the pilot at its last verified scope.
