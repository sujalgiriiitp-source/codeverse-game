# Feature 05 · Weapon handling and hand IK

The campaign connects each tool to a place where a student can practise. Equipping a tool shows the related landmark and training zone. The skill card explains the reward. The peaceful route keeps the same learning opportunities.

## Controls and state

- Hold the right mouse button to aim over the shoulder, drag to look and press the left button to fire. Switch with 1–3 and reload the Plasma Rifle with R.
- On touch, tap AIM, hold FIRE and drag the firing thumb to track a target. The other thumb can keep moving. Losing pointer capture releases the trigger. Blur clears held input. The AIM button reports intent, while the reticle reports the usable sight.
- Sprint and airborne carry lower the tool. A shot raises it into hip fire. A slide folds the muzzle inward. Crouching retains the lower pelvis through aim, firing and reload. Traversal frees both hands and cancels a pending reload without transferring ammunition. Landing draws the tool again.
- Reduced motion removes camera kick and flashes, damps weapon movement and preserves timing. The existing aim-camera preference controls the camera push and field of view.

## Rewards and fairness

[Handling packs](../src/game/learning/handling-packs.json) are versioned data. Each link references a concept, a landmark, the solo progress key and an existing equipment ID. The [resolver](../src/game/learning/handling.ts) rejects unknown tools, incompatible versions and duplicate IDs. To add a link, supply an existing landmark and evaluated concept, append the entry, and verify their positions and reward behavior. A pack can share a tool with another subject. The strongest earned tier wins. A new world, evaluator or asset still needs the integration described in the [roadmap](CODEVERSE_ROADMAP.md).

| Evidence | Visible sway, inertia and model recoil | Source of truth |
|---|---|---|
| No clear | 100% of the tuned profile | Default, including competitive modes |
| First landmark or corresponding lab clear | 90% | Solo ledger locally or verified campaign progress online |
| Three independent successes on at least three variants across two or more UTC days | 80% | Account lab evidence at campaign join |

Only the owner's snapshot carries the optional six-bit tier mask. No mastery history travels to peers. The motion adjustment cannot award gear, alter camera kick, fire rate, hits, ammunition, rank or XP. Existing unlock rules still apply. A validated JOIN solution at the tower earns Logic Pulse. A review becoming due preserves earned handling. New review intervals are 1, 3, 7, 21 and 30 days. The server keeps previously assigned deadlines until the next accepted review.

## Animation and simulation contract

1. Restore last frame's joint rotations and original sleeve geometry. Evaluate movement, stride, traversal and floor IK before touching the upper body.
2. [WeaponMotion](../src/game/weapon-handling.ts) reads the stride phase, body pose, pitch and combat clock. Grip coordinates are in receiver-local metres, with +Z down the bore. Shortest-arc yaw deltas drive inertia. Sight transitions use exponential damping. A timestamped shot drives the trigger, flash, recoil and recovery without accumulating aim drift.
3. [Hand IK](../src/game/hand-ik.ts) applies the torso offset and projects the common receiver into both arms' reach. Each elbow uses the same analytic [two-link solver](../src/game/two-link.ts) as the knees. An elbow hint and a small extension margin avoid a straight-arm singularity. Both measured palm centres track the tool. Limb lengths stay fixed.
4. The [glove meshes](../src/components/WeaponGloves.ts) replace the rigid hand ends only at full detail. The index curls from outside the trigger guard on an accepted shot. The support fingers open and grip the moving cell. These are authored geometry morphs on the existing wrist rig. A new skeleton requires fresh wrist landmarks and sleeve checks.
5. The 1.6-second reload uses the combat clock. Reach from 7–25%, extract from 26–46%, reseat from 55–75%, regrip from 76–94%. Only combat simulation transfers rounds at completion. Equipping another tool clears a stale shot and cancels reload.
6. The camera ray chooses the nearest candidate under the reticle. A stance-aware simulation origin converges on that point, with a short sweep to prevent spawning a bolt past thin cover. Servers evaluate projectile collisions and resource rules independently of visual IK. The rendered barrel can deviate from this stable simulation ray during recoil.

**Networking and cost.** Existing movement inputs carry optional pitch in signed hundredths of a radian, bounded to −50…65 and omitted when unchanged. Snapshots reuse heading, stance, weapon and event timestamps. Remote clients interpolate pitch and reconstruct poses locally. No per-bone messages or additional input stream. The local rig always solves at render rate. Remote full-rate distances are 8, 15 and 23 metres on low, medium and high. Beyond that, sample at 24, 12 and 6 Hz. Equipment changes, shots and reloads refresh immediately. Far actors retain the original hands. Geometry and materials are shared. Pose vectors, rotations and joint buffers are reused per explorer.

## Research and verification

The team can inspect the reference patterns in [Unity's two-bone constraint](https://github.com/needle-mirror/com.unity.animation.rigging/blob/master/Documentation~/constraints/TwoBoneIKConstraint.md), [damped transform](https://github.com/needle-mirror/com.unity.animation.rigging/blob/master/Documentation~/constraints/DampedTransform.md), [Unity FPS Sample attachment layer](https://github.com/Unity-Technologies/FPSSample/blob/master/Assets/Scripts/Game/Modules/Character/Animation/WeaponAttachPlayable.cs) and [Godot TPS camera and aiming code](https://github.com/godotengine/tps-demo/blob/master/player/player.gd). The CodeVerse profiles, glove surfaces and receiver designs are original. The [explorer attribution](CHARACTER-SOURCE.md) applies to the underlying character.

Run `npm test`, `npm run build:all` and `npm run build:extension`. The [pose tests](../tests/weapon-handling.test.ts) load the shipped GLB. The [learning tests](../tests/learning.test.ts) submit SQL variants and reconnect to campaign rooms. For visual checks, equip each tool, aim up and down while turning and crouching, fire, interrupt reload with a switch or climb, then allow a complete reload. Verify the cell, glove, reticle and ammunition agree. Repeat on both phone orientations and compare two room clients. Measure sustained frame times and thermal behavior on physical devices before accepting mobile budgets.
