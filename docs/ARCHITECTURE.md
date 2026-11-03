# Phase 1 architecture and future multiplayer boundary

The game runs completely in the browser. React owns screens and modal UI; React Three Fiber owns the scene graph; Three.js owns camera vectors, animation and rendering; Zustand owns the session. There is no backend or model service in this release.

`world.ts` is declarative data: stable landmark, building, collider and loot IDs; typed question records; spawn and bounds. `physics.ts` takes a body, a normalized input command, a delta and colliders, then returns a new body. It uses small horizontal substeps, circle-to-AABB tests, gravity and ground contact on a flat city. It deliberately does not implement an arbitrary physics sandbox, slopes, ladders or dynamic rigid bodies.

`GameScene.tsx` samples keyboard and touch state each render frame, calls the pure movement step, drives the avatar reference, and publishes position to UI at about 12 Hz. Per-frame transforms stay outside React state. Windows share an instanced mesh, labels use locally generated canvas textures, shadows use one 1024px directional map, and display pixel ratio is capped. Low quality removes shadows and uses DPR 1. These choices are performance precautions, not measured hardware results.

`store.ts` implements intent-level actions for pickup, interact, challenge answering, inventory use and finish. Pickup and terminal actions validate proximity. Correct answers alter mission state; Primary Key completion also changes the active colliders and raises the rendered door. Progress is stored after meaningful actions, not every movement frame. The local save is schema-versioned and malformed values are filtered. There is no account-based persistence or tamper protection.

The camera orbits behind the character and shortens its desired distance when a world collider lies along the viewing ray. This is a lightweight third-person camera, not a professional camera rig; real-device tuning remains necessary.

## Multiplayer later

Keep stable entity IDs and typed movement inputs. Move authoritative movement, proximity, rewards and mission validation to a real-time server; never trust this client’s Zustand state, answer index or XP. Introduce a transport adapter, snapshots/interpolation, persistence, authentication and match lifecycle. Run server load and cheating tests before claiming 50–60-player support. Static hosting alone does not provide those systems.

Nex can later use an online tutor adapter. The current guide is explicit scripted content with no fabricated live AI responses. SQL execution needs its own safe sandbox; the current multiple-choice tasks do not execute queries.

## Phase 2 additions

- `game/combat/types.ts`, `config.ts`, `navigation.ts` and `engine.ts`: renderer-independent mutable simulation, bounded projectile/effect pools, enemy state machine, route finding, damage, recovery and missions.
- `game/store.ts`: bridges interaction/inventory/questions to simulation, publishes HUD snapshots and isolates v1 learning saves from v2 combat saves.
- `components/CombatWorld.tsx`: runs combat frames only while gameplay is active; updates drone transforms and instanced projectiles/effects without React per-frame state updates.
- `components/WeaponModel.tsx` and `game/avatar.ts`: original weapon geometry, recoil/flash and procedural action overlays on the original human asset.
- `components/CombatUI.tsx`: operations, weapon/energy/cooldown HUD, recovery and educational combat recap. `Dialog.tsx` is the shared focus-trapping modal.
- No authoritative network service exists. Future network adapters should feed commands and replicate snapshots rather than trusting current client-side saves or health calculations.
