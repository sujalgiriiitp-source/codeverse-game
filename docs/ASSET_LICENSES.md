# Asset licenses

## Human character

- Asset: Cesium Man, © 2017 Cesium.
- Source: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan
- Model license: Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/
- Local file: `public/assets/explorer.glb`.
- Modification: removed the original texture, embedded image and image references; applied original CodeVerse explorer-suit materials in `Character.tsx`; normalized display scale; added original backpack geometry. No Cesium logo is displayed. The original model license notice is retained at `public/assets/CHARACTER-LICENSE.md`.
- No affiliation or endorsement by Cesium or Khronos is implied. Trademarks are excluded from the source model license.

## Fonts

- Barlow and Barlow Condensed, Jeremy Tribby and contributors.
- Source: https://github.com/google/fonts/tree/main/ofl/barlow and https://github.com/google/fonts/tree/main/ofl/barlowcondensed
- License: SIL Open Font License 1.1.
- Local files: `public/assets/font-*.ttf` and accompanying `barlow-OFL.txt` / `barlowcondensed-OFL.txt`.
- Fonts are self-hosted and unmodified. They are not sold separately.

## Icons

Lucide icons, ISC license. See the installed `lucide-react` package notice and https://github.com/lucide-icons/lucide/blob/main/LICENSE.

## Original work

The city, lobby, buildings, trees, terminals, loot geometry, UI layout, question content and generated Web Audio tones were authored for this project. No PUBG map, UI assets, characters, music or trademarks are included. Battle-royale influence is thematic only.

## Source dependencies

The lockfile records exact dependencies. Their own licenses continue to apply: React, Three.js, React Three Fiber, Drei, Zustand, Vite, TypeScript, Lucide and the test tooling. Run `npm ci` to retrieve the registry packages and their license notices.
