# Phase 2 implementation plan

Preserve Phase 1 in learning mode and as the Git tag phase-1-preserved. Extend the same React/R3F application on phase-2-combat.

1. Add a deterministic combat simulation: pooled swept projectiles, weapons, damage/shields, knock/self-revive/checkpoints, difficulty and enemy finite-state machines with obstacle-aware navigation.
2. Connect three sequential combat-learning missions. Keep basic exploration open in combat mode; keep the original gated learning expedition available. Add optional normalization protection.
3. Extend loot, versioned saves, original weapon/drone visuals, procedural character action poses, HUD and independent keyboard/pointer/touch inputs.
4. Run existing regression tests and meaningful combat/story tests; build production; inspect a browser if possible. Document verification limits and preserve the current production deployment.

No dependencies are planned. No multiplayer or external AI service is simulated. GitHub push and Vercel release require authorization; no production overwrite is planned.
