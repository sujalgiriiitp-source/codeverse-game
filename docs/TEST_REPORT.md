# CodeVerse Phase 1 test report

Date: 3 November 2026.

## Result

**20 automated tests passed; 0 failed. Strict TypeScript checks and the Vite production build passed. The initial deployed 3D scene rendered; complete gameplay and the corrected avatar visual remain unverified. See DEPLOYMENT_REPORT.md for current deployment evidence and limitations.**

## Automated checks actually executed

Command: `npm test` (`node --import tsx --test tests/*.test.ts`).

1. Bundled GLB parses locally, contains a humanoid skinned mesh and changes leg-joint rotation when its walking animation runs.
2. The Primary Key terminal is reachable from spawn; garden and tower are unreachable while the gate is locked.
3. All seven loot caches, all terminals, the archive interior and extraction are reachable once the gate opens.
4. Walking respects camera yaw; sprinting and speed boosts increase speed.
5. Diagonal movement has no extra speed.
6. Jump rises, prevents a second airborne jump and lands on the ground.
7. The closed gate blocks sprinting; solving it permits physical passage.
8. Building collision prevents tunnelling, including a large requested frame delta.
9. Boundaries keep the avatar on the city map.
10. Loot requires proximity and cannot be duplicated by repeated pickup.
11. Interact selects nearby loot and persists its inventory count.
12. Incorrect Primary Key answers do not unlock anything.
13. A correct answer unlocks exactly once, including reopening/reviewing the terminal.
14. Remote terminal activation and pre-gate district access are rejected.
15. Inventory effects apply; full-health med kits and already-equipped shield cells are retained.
16. A hint card is consumed only in an unresolved challenge and only once.
17. Completion requires all three missions and interaction at extraction.
18. Continue restores completed missions and gear; a fresh expedition resets them.
19. Invalid or unsupported saves fail safely; saved fields are bounded and filtered.

20. A cloned and animated avatar stays human-sized and grounded after skeleton matrices update.

Movement and route tests exercise game rules without a GPU. They are not substitutes for actual rendered control and performance tests.

## Build

Command: `npm run build` (`tsc -b && vite build`). The final production bundle is included in `dist/`. There are no TypeScript errors or build failures.

The local preview daemon started at `http://terminal.local:4173/`. The initial Vite host allowlist issue was corrected by permitting that exact preview host. The page then loaded its UI and resources.

## Browser observation and blocker

The preview was opened in the provided cloud Chrome browser. Its console reported:

```text
THREE.WebGLRenderer: A WebGL context could not be created.
GL_VENDOR = Disabled, GL_RENDERER = Disabled
THREE.WebGLRenderer: Error creating WebGL context.
```

The application’s graphics error boundary rendered the recovery message. This is evidence of an unavailable graphics context in this testing environment, not evidence that the 3D experience rendered successfully. Browser security settings and infrastructure were not changed to bypass that restriction.

As a result, do not claim that the lobby, human appearance/orientation, camera, animated door, keyboard/mouse gameplay or multi-touch controls passed browser QA. The responsive fixture at `tests/mobile.html` is provided for follow-up layout checks, not as proof of device testing.

## Remaining acceptance work

- Run the complete expedition on a WebGL 2-capable laptop browser.
- Test real Android Chrome and iOS Safari, including simultaneous movement/camera/action pointers, orientation changes and focus loss.
- Inspect the human model, animation blending, camera obstruction, warehouse doorway, city signs, gate animation, lighting and screen layout.
- Measure FPS, memory and load time on target hardware. No numerical performance result has been fabricated.
- Verify screen-reader usability and keyboard focus in actual browsers.
- Vercel production deployment is complete; see DEPLOYMENT_REPORT.md. GitHub repository creation was not part of the final direct-deployment request.

## Explicitly outside this release

Multiplayer, combat/damage, bots, matchmaking, friend/squad systems, accounts, cloud saves, real SQL execution, coding sandboxes, adaptive difficulty, online LLM tutoring, DSA Forest, OS Station and browser extensions. Their roadmap remains in the supplied brief; Phase 1 does not simulate them.
