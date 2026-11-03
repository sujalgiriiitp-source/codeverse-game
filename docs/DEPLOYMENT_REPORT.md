# CodeVerse Phase 1 — live deployment

Date: 3 November 2026

Public URL: https://codeverse-game-smoky.vercel.app/

Production deployment: dpl_3s1nXBYQTxyB3Te6B1Rte4L2zc9T
Status: READY; production domain assigned successfully.

## Existing application

The existing React, TypeScript, Vite, Three.js and React Three Fiber game was deployed directly to the connected Vercel project codeverse-game. The game was not rebuilt from scratch. GitHub is not required for this direct deployment and no GitHub repository was created in this deployment task.

Build configuration: Vite; Node 24.x; install npm ci; build npm run build; output dist. Fonts and the human GLB are bundled locally under public/assets.

## Verification performed

- All 20 automated tests pass, including movement, jump physics, collision, loot, inventory, challenges, gate locking, saves, map reachability and avatar sizing.
- Strict TypeScript checks and Vite production build pass locally and on Vercel.
- The public homepage returned HTTP 200 without authentication.
- The deployed lobby and DBMS City scene rendered in the connected WebGL browser. START GAME opened the playable HUD. No console errors were captured during that initial check.
- That visual check exposed an oversized human avatar. The clone's bone world matrices had not been updated before bounds measurement. The sizing calculation now updates them, and a regression test checks actual deformed mesh bounds throughout the walking animation. The corrected game was deployed successfully.
- The live explorer.glb returned HTTP 200, 280740 bytes, and a SHA-256 digest identical to the local model.

## Acceptance work still pending

The connected browser stopped responding before the corrected build could be visually rechecked and the complete control sequence could be exercised. The available backup cloud browser displayed the WebGL-unavailable recovery screen. Therefore, the corrected avatar's rendered appearance, actual walking/running/jumping, camera control, looting, inventory use, question answering and animated gate passage are NOT claimed as fully tested in a browser. Automated rule tests are not a substitute for those checks.

Real Android hardware, multi-touch behavior and device performance have not been tested. No FPS or device performance result is claimed.

## Play

Open the public URL and choose START GAME. Desktop controls: WASD/arrows to move, Shift to run, Space to jump, E to interact, I for inventory, N for Nex, mouse drag to look and wheel to zoom. On mobile, use the movement joystick and RUN/JUMP/INTERACT buttons; landscape orientation is recommended. Settings offers Low / mobile graphics.
