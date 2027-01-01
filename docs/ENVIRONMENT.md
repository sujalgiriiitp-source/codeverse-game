# Feature 12 · environment rendering

DBMS City is the reference district. The sky probes come from [Poly Haven](https://polyhaven.com/hdris), distributed by Antoine Bernier via [@pmndrs/assets 1.7.0](https://www.npmjs.com/package/@pmndrs/assets/v/1.7.0), CC0-1.0. Vite loads only the selected EXR on supported tiers. The local sky and hemisphere illumination let play continue while loading or after a failure. Road textures, glazing, architecture, foliage cutouts and drain geometry are generated locally. No scene image or character is baked into the game view.

| Work | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Procedural Noise, Normal Maps, Roughness Map and Ambient Occlusion | 128² tiles | 256² | 256² | 512² |
| HDRI Sky | Analytic sky | Zone EXR | Zone EXR | Zone EXR |
| Soft Shadows | Contact textures | Contact textures | 1024² soft PCF | 2048² soft PCF |
| Planar Reflection | Off | Off | 256², up to 15 Hz | 512², up to 30 Hz |
| Subsurface Scattering | Diffuse foliage | Diffuse foliage | Thin-leaf transmission approximation | Thin-leaf transmission approximation |
| Particles | No environment dust | 36 points | 84 points | 160 points |
| Volumetric Light | Off | Off | Two bounded shafts | Four bounded shafts |
| Motion Blur | Off | Off | Off | Optional depth-reprojected camera blur |
| Color Grade | Light and fog tint | Light and fog tint | HDR grade and bloom | HDR grade, bloom and local thermal refraction |

The city changes light over 12 minutes. The Data Center heat effect is local to its upper facade. Reduced motion fixes daylight and disables dust drift, heat shimmer and blur. Blur defaults off. The full-screen pass and wet mirror require renderable half-float targets. The overlay is DOM content outside the 3D pass. Reflection geometry is restricted to shallow rainwater on the street, with a coverage mask, normal perturbation and grazing-angle response. There is no surf or breaking water in the district. Motion blur reconstructs camera motion only. Occlusion uses packed material detail and contact imprints, without a full-screen AO pass.

The shared renderer extends lighting, dust, fog, the detail settings and grading to the other zones. DSA gets layered canopy and a textured forest floor. OS and Nexus use a service deck finish. The separate competitive arena keeps its existing scene. Network messages, physics boundaries, mission definitions, traversal and assessment evidence are unchanged. Existing routes and door triggers remain authoritative over visuals.

## Reference log

Used the city EXR panorama for curb scale, facade rhythm, ambient light and urban depth. Wet film, lighting and science-fiction cues come from the district brief. Each row records three visual differences corrected in that step, followed by another capture. All captures use Learning World at DBMS spawn [0, 0, 17], yaw zero and default zoom. The first step corrects the initial camera angle. Later views retain that angle. The pictures were checked in Chromium with the HUD hidden at 880 × 534 CSS pixels. The numbers are short diagnostic means in milliseconds for 12 browser frame intervals after two discarded intervals, with shader compilation and contention possible.

| Step | Three differences addressed | Low ms | High ms |
|---|---|---:|---:|
| Original | Feature 11 view | 59.0 | 106.4 |
| 1 · Layout | Landing label across camera, clipped gate, missing curb and crosswalk scale | 52.8 | 188.2 |
| 2 · Structure | Blank shutter, bare side walls, floating markers without physical hardware | 107.7 | 201.7 |
| 3 · Materials | Uniform road grain, smooth paving, flat sky illumination | 213.7 | 400.8 |
| 4 · Repetition | Sparse skyline, empty verges, isolated loot geometry | 98.3 | 640.9 |
| 5 · Grounding | Faceted canopy, hard foot discs, missing contact shade beneath equipment | 58.7 | 303.4 |
| 6 · Rainwater | Missing drainage, no reflected traffic, uniform wet response | 109.1 | 872.4 |
| 7 · Light | Unlit lamp housings, flat navigation strips, static daylight | 70.5 | 1233.0 |
| 8 · Air | No fine particles, missing lamp beams, no difference in air density at the gate | 103.3 | 971.4 |
| 9 · Finish | Abrupt highlight edges, uniform color balance, static optical response during camera movement | 103.8 | 385.1 |

These are software-rendered development samples. They miss the device budget and cannot certify hardware performance. No claim of sustained 30 FPS. The grade, reflection and sky shaders are particularly expensive under software rasterization. Retain a physical-phone acceptance gate for each stage, including repeated traversal, a crowded encounter and ten minutes of warm-up. Keep the same route and collect median, p95 and missed frames, memory and temperature on real hardware. Run the same comparison per landmark before expanding the art sign-off beyond the opening district.

## Measuring performance

In Settings choose Auto, Low, Medium, High or Ultra. Auto starts on Low for coarse pointers. Sustained headroom can raise quality. Ultra promotion needs at least 85 FPS and p95 at or below 13 ms. Fixed choices are never silently changed. Return to Settings after at least five seconds of uninterrupted play. The meter reports the last completed gameplay window, including p95 frame time, drawing-buffer dimensions and the latest renderer draw and triangle counts. Menus, hidden tabs and loading do not qualify. Time for each sampling bucket is at least one second. Slow frames can extend a window. This measures browser frame cadence, independent of simulation ticks.

### Feature 13 · one-minute gameplay check

1. Warm up the device in the target district for ten minutes. Keep orientation, route, actions, brightness and power mode consistent. Test Low first and repeat on Auto.
2. Pause in the district, open Settings and select **Start 60 s check**. Resume, walk from DBMS spawn to Primary Key Gate, turn back and repeat. Measure combat and traversal on separate passes. Opening a lesson, loading or hiding the page pauses sampling. The first interval after resuming is discarded.
3. Reopen Settings for remaining play time or the last result. Changing scenes or graphics settings stops a partial run. Automatic tier changes remain in the sample. The last completed result stays in memory until replaced or reloaded. Nothing is uploaded.
4. Record the scene, device, OS, browser, tiers used and three runs per route. Inspect slow seconds even when the mean exceeds 30 FPS. The slowest second counts frame completions in each of the first 60 non-overlapping active seconds. Average FPS includes the entire final frame interval. The budget counter counts intervals longer than 1/30 s. Median and p95 use nearest-rank 1 ms buckets with a 10 s overflow bucket. The longest frame is recorded separately.

This measures browser frame intervals. It cannot measure GPU presentation, temperature or total memory. Use platform profiling tools for those and repeat on physical low-end devices before accepting a tier.

### Feature 14 · static geometry

The ordinary DBMS shell combines 37 solid sections and five light strips. Adventure omits the two Join Tower sections it replaces. The lobby combines 24 tower bodies and 48 lights. Each scene uses a solid batch with the original metalness, roughness and shadow response, and a separate unlit batch. Door motion, text, state changes and live gameplay objects remain independent. Instancing can submit some off-camera boxes while the group is visible. Check draw calls and triangles together. The collision definitions remain the source of truth for cover and depot dimensions.
