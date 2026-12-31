---
name: mobile-3d-visual-enhancement
description: >-
  Audit, implement, and validate six mobile-friendly visual enhancement mechanisms in an existing real-time 3D game: baked lighting and reflection probes, ambient occlusion, PBR materials with packed maps/trim sheets/decals, silhouette-first geometry and LODs/culling, filmic tone mapping and camera craft, and de-lit retopologized photogrammetry. Use when a coding agent is asked to improve a 3D mobile or web game, make rendering more realistic, upgrade a Three.js/WebGPU/WebGL project, optimize visual quality per GPU cost, or turn game screenshots into feasible rendering improvements backed by working code and actual engine captures.
---

# Mobile 3D Visual Enhancement

Improve an existing game's visual fidelity per millisecond, not just its screenshot aesthetics. Preserve its original design, world layout, assets' identities, gameplay, controls, camera composition, and art direction unless changes are explicitly authorized. Target sustained performance on actual mobile hardware. Do not redesign the game or replace its world with a different scene to make the comparison look better.

## The first rule: never at the cost of smoothness or memory

This comes before everything else in this skill, and it was set by the project owner. The game is played on a phone, where it has crashed from lack of memory and jittered before. **A better picture is not worth having if it brings back jitter, stutter, crashes, long loading or higher memory use.**

- Measure frame cost, draw calls, triangles and texture memory before and after every change, at the same view and settings. No measurement, no change.
- Memory must not grow noticeably. Pay for anything new by freeing at least as much elsewhere, or do it with arithmetic in a shader that already runs, vertex colours, or pictures already loaded.
- No new full-screen passes, render targets, real-time reflections or extra shadow-casting lights on phones.
- Nothing heavy may happen during play: no shader compiled, picture unpacked or large shape built in the middle of walking or flying. Prepare it beforehand, a little at a time.
- If a change costs more than it is worth, make it cheaper or leave it out, and say so. When picture and smoothness conflict, smoothness wins.
- A computer or an emulator cannot prove that a phone is smooth. Say what was measured and where, and ask the owner to try it on the phone.

## Workflow

1. **Discover the project.** Inspect project instructions, engine/renderer and exact versions, scene organization, asset format/pipeline, light and shadow configuration, color management, shaders/materials, post-processing, loading/streaming, LOD/culling, camera, quality tiers, existing tests, and profiler facilities. Prefer the project's established abstractions. If using Three.js, distinguish WebGPU from WebGL, inspect the installed version and actual renderer/material support, and consult official documentation for version-specific APIs rather than guessing. Do not migrate engines or add dependencies without a concrete benefit.
2. **Establish a repeatable baseline.** Select a representative indoor scene and outdoor scene if both exist; include a high-density view and a close-up asset. Save actual game captures at a fixed camera transform/FOV, lighting/time-of-day, render resolution, exposure, quality preset, visibility/UI state, and representative animation state. Reproduce the same gameplay path for performance. Record target device(s), quality settings, viewport/DPR, FPS and frame-time median/p95 or available equivalents, CPU/GPU time where measurable, draw calls, triangles, asset/texture sizes, and relevant memory/load indicators. Record unavailable metrics as unavailable. Warm up shaders/assets and test sustained play, not just a cold or instantaneous FPS reading.
3. **Prioritize visible problems.** Use the user's screenshots or actual game view to identify flat lighting, weak grounding, unrealistic gloss, repetition, faceted silhouettes, scan artifacts, clipped highlights, or excessive effects. Rank issues by visible impact, device cost, and effort. Select a small representative vertical slice before a project-wide rollout. Treat visual quality and optimization as related but distinct goals.
4. **Implement the six mechanisms** using [implementation playbook](references/implementation-playbook.md). Cover each mechanism in the plan; implement all requested mechanisms that are applicable to the project. If one requires missing source assets, offline baking, a device feature, or unsupported engine facilities, provide a practical fallback and report the real blocker. Do not pretend a placeholder, untested shader, fake measurement, or generated image is an implemented mechanism.
5. **Integrate incrementally.** Retain the baseline and controls. Make reversible, focused changes; use existing feature flags/quality settings or introduce coherent presets if needed. Validate each mechanism alone with one-variable before/after captures and performance tests; then validate the combined result to catch interactions. Avoid duplicating lighting, AO, exposure, or color conversions. Update offline asset/bake tooling and runtime loading together when required. Preserve compatibility with lower-end devices and renderer fallbacks already supported by the project.
6. **Profile and iterate.** Compare against the measured baseline at identical settings/device. Prioritize stable frame time, thermal headroom, memory/asset load, and responsiveness as well as visual quality. If a change exceeds the agreed or inferred budget, simplify it, shift work offline, reduce resolution/frequency or scope, use cheaper quality-tier fallbacks, or revert it. Never promise 60 FPS or universal mobile support without measurement. If only desktop/emulator testing is possible, explicitly label that limitation and provide a reproducible on-device test.
7. **Deliver working changes.** Run applicable build, lint, automated tests, and gameplay smoke tests; inspect actual captured scenes for regression. Provide implementation summary, changed files/assets, matched before/after captures if executable, per-mechanism status and metrics, known limitations, and actionable device validation instructions. Do not claim measured performance or visual improvements that were not tested. If the task is planning-only, supply a staged implementation plan instead.

## Six-mechanism checklist

| Mechanism | Primary outcome | Mobile-first approach |
|---|---|---|
| 1. Baked lighting + probes | Natural indirect light and reflections | Offline static lightmaps, limited dynamic lights, prefiltered environment/reflection probes |
| 2. Ambient occlusion | Contact shadows and visual grounding | Baked/material AO and targeted contact shadows before expensive screen-space techniques |
| 3. PBR + channel packing, trims, decals | Believable surfaces without excessive sampling or repetition | Correct color space, varied roughness, packed channels, shared textures, restrained decals |
| 4. Silhouette-first geometry + LOD/culling | Detail where it matters, fewer wasted triangles/draws | Preserve curved silhouettes, bake fine detail, distance/screen-size LOD, frustum/room culling |
| 5. Filmic tone mapping + camera craft | Natural highlight roll-off and cinematic composition | Lightweight exposure/tone mapping; modest camera smoothing and optional restrained effects |
| 6. De-lit photogrammetry | Assets relight correctly at reduced mesh cost | Remove captured lighting, retopologize, bake normal/detail maps, generate LODs |

The original mobile-photoreal workflow groups these ideas into five categories; this checklist gives AO its own implementation pass so grounding is not overlooked.

## Acceptance criteria

- Preserve camera framing, scene contents, gameplay and functional UI in matched comparisons; isolate variables and separately show the combined result.
- Verify visually: no double shadows, AO halos or excessive darkening, unintended wet/plastic materials, lost highlights, material channel/color-space mistakes, lightmap seams, obvious LOD popping, missing objects/culling leaks, or UI/camera regressions.
- Verify technically: renderer builds and runs; assets load and render; gameplay and collisions remain intact; quality fallback functions; sustained device performance stays within an explicit or clearly stated target budget.
- Use actual renderer screenshots/captures as primary evidence. An AI-generated comparison may be an optional, clearly labeled conceptual target only when requested; never treat it as a real game render or a performance result.
- Report measured baselines and results, not guaranteed speedups. Distinguish implemented and tested, implemented but unverified on target hardware, and blocked/not applicable. Document remaining work.

## Reference images

Before-and-after pictures supplied by the project owner, in `references/images/`. Look at the one for the mechanism in hand. They show the look to aim for; they are not captures of finished work or performance results, and they are never shipped in the game.

| Image | Shows |
|---|---|
| [great-hall-current.jpg](references/images/great-hall-current.jpg) | The Great Hall as it was on the owner's phone: the starting point |
| [great-hall-target.png](references/images/great-hall-target.png) | The same view as the owner would like it: the overall target |
| [1-baked-lighting-and-probes.png](references/images/1-baked-lighting-and-probes.png) | Mechanism 1 |
| [3-pbr-packing-and-decals.png](references/images/3-pbr-packing-and-decals.png) | Mechanism 3 |
| [4-silhouette-and-lod.png](references/images/4-silhouette-and-lod.png) | Mechanism 4 |
| [5-filmic-tone-mapping.png](references/images/5-filmic-tone-mapping.png) | Mechanism 5 |
| [6-delit-photogrammetry.png](references/images/6-delit-photogrammetry.png) | Mechanism 6 |
