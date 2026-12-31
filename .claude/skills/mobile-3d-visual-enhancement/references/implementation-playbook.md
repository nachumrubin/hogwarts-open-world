# Implementation playbook

Read this reference while making the six-mechanism changes. Adapt to the inspected engine, assets, supported devices, and existing workflow; do not assume any renderer-specific API exists before checking installed versions. The examples describe implementation intent, not guaranteed performance or fixed budgets.

## 1. Baked lighting and reflection probes

**Diagnosis:** Black or flat corners, uniformly lit walls without bounce, metals with no believable reflections, many overlapping dynamic lights, excessive shadow work.

**Implementation:**
- Classify static architecture versus moving characters, doors, foliage, transient effects, and lights. Identify day/night cycles and moving light sources before baking.
- For static environments, create nonoverlapping lightmap UVs with sufficient padding and texel density. Bake genuine indirect irradiance using the project's offline pipeline or a suitable authorized baking tool. Choose the bake's convention (indirect-only or combined lighting); wire it to the runtime without double-counting direct light/shadows. Load maps with correct color-space/encoding and texture orientation. Inspect seams, chart padding, exposure, and coverage.
- Keep the smallest practical set of dynamic lights and shadow casters (e.g., one key/sun light outdoors). Restrict shadow distance, resolution, update frequency, and camera/frustum bounds as appropriate. Keep important moving characters grounded under changing light. For static interiors, use baked local lighting and a limited live key where appropriate.
- Use environment lighting and prefiltered specular reflections for PBR. Use local environment/reflection probes or engine-equivalent resources where interiors/exteriors need different surroundings. Limit probe count, resolution, update frequency, and memory. Dynamic objects need environment/irradiance approximations; lightmaps alone do not light them. Avoid expensive real-time cubemap regeneration on phones.
- If open-world lighting changes with time of day, prefer stable baked ambient/indirect components, probe blending or a small number of tested bake states, and dynamic direct sun. Avoid baked directional shadows that contradict runtime sun positions.
- If full baking is infeasible, use existing environment illumination, cheap irradiance approximations and a limited key light as an interim approach; explicitly report that these are not a completed lightmap bake.

**Validate:** Same camera and time of day. Compare soft bounce and readable shaded corners, stable metal response, dynamic character lighting, lightmap seams, shadow correctness, and day/night behavior. Record changes to shadow and GPU cost, texture memory, and load time.

## 2. Ambient occlusion and contact shadows

**Diagnosis:** Floating furniture/characters, weak wall-floor junctions, flat crevices, disconnected scene objects.

**Implementation:**
- Prefer baked AO for static geometric crevices and appropriate material AO. Bake into a reusable AO map or packed material channel where possible. Keep AO moderate and use it for the appropriate ambient/indirect terms, not as an indiscriminate multiplier on every lit surface.
- Ground moving objects via existing real-time shadows or inexpensive targeted contact-shadow methods, such as small authored projected contact masks where visually suitable and spatially correct. Respect visibility, surface elevation, and motion.
- If screen-space AO is justified, check renderer support and profile it; use conservative radius/intensity and reduced resolution or restricted quality tiers. Handle depth/normal correctness, disocclusion, temporal instability, edges, transparency, and missing off-screen geometry.
- Avoid applying the same occlusion twice via baked lighting, material AO, and screen-space AO. Never turn the entire image dark in the name of realism.

**Validate:** Contact points and crevices read clearly; shadowed surfaces retain detail; no dark halos, floating characters, flicker, or double occlusion. Compare GPU cost and quality-tier fallback.

## 3. Physically based materials, channel packing, trim sheets, decals

**Diagnosis:** Uniform glossy or plasticky surfaces, flat normals, texture repetition, high sampler count or texture bandwidth.

**Implementation:**
- Audit existing materials before adding maps: base color, metallic, roughness, normal, AO, emissive, UV scale, texture transforms, and transparency. Use measured/credible material behavior: most wood/stone/fabric are dielectric; metals require plausible specular response and environment reflections. Introduce localized scuffs, dust, grain, dampness, and roughness variation without indiscriminately making every material shiny.
- Correct texture color management. Color textures generally use sRGB decoding; roughness, metalness, AO, and normals remain linear/noncolor. Ensure normal map orientation and tangent basis are correct for the installed engine/asset format. Avoid applying gamma correction twice.
- Pack scalar maps sharing UVs/resolution/sampler requirements into channels. For standard glTF ORM convention verify R=occlusion, G=roughness, B=metallic and the actual loader/material inputs; alpha use is project-specific. Give the material one shared packed texture where the engine supports it. Confirm shader/runtime actually reduces samples rather than binding one texture to several independent samplers. Do not sacrifice material correctness merely to pack.
- Reuse trim sheets, tiling textures, material instances, atlases and reusable decals. Design UVs/padding/mipmaps to prevent bleeding. Break visual repetition with deliberate variation and localized grime/wear accents. Avoid heavy translucent decal overdraw, depth fighting, and excessive unique materials/draw calls; prefer static baked or instanced alternatives when appropriate.
- Use supported GPU texture compression/transcoding (for example KTX2 with a supported Basis workflow) and appropriately sized textures/mips; confirm device support, loader configuration, quality and fallback. Treat compression and channel packing as optimization, not automatic visual quality upgrades.

**Validate:** Compare roughness response, material identity, believable normals, seam/repetition and close-up detail. Render representative metallic and dielectric assets under varied lighting. Inspect actual shader/material behavior, draw calls, sampling and texture sizes; profile bandwidth/fill-rate when available.

## 4. Silhouette-first geometry, LODs and culling

**Diagnosis:** Faceted curves on near props, unnecessarily dense flat surfaces or distant geometry, many off-screen/hidden draws, long loading.

**Implementation:**
- Allocate geometry to visible outlines, curves, major relief, and meaningful deformation. Simplify broad flat faces and details that do not change silhouette; bake fine surface detail into normal maps. Optimize each asset according to projected size and importance, not an arbitrary triangle count.
- Generate and validate near/mid/far LODs. Choose screen-space error/projected size or calibrated distance thresholds; maintain consistent bounds, pivots, materials and geometric alignment. Hysteresis or a carefully profiled transition can reduce popping. Do not let gameplay colliders, interactions, or animation/rig semantics change unintentionally with render LODs.
- Use frustum culling; enable appropriate spatial partition/chunk or room/portal visibility for dense interiors/worlds. Add occlusion culling if supported and worth its complexity. Verify bounds for skinned, instanced and animated meshes. Hidden rooms can only be treated as draw-free if actual submitted draws show this, not by assumption.
- Use instancing, batching or merged static meshes where appropriate; avoid giant batches that undermine culling or individual interactions. Use streaming/residency policies to cap memory; keep visible transitions stable.
- Profile CPU submission and GPU geometry; reducing triangles alone will not solve fragment/shadow/overdraw bottlenecks.

**Validate:** Fixed close-up and distant captures plus moving camera test across LOD boundaries, interiors and occluders. Inspect silhouette fidelity, normal details, visible objects, loading and collision behavior. Compare submitted draws/triangles, frame time, and residency/loading.

## 5. Filmic tone mapping and camera craft

**Diagnosis:** Clipped white highlights, crushed shadows, washed-out or oversaturated color, harsh exposure, excess bloom or expensive full-screen effects, robotic camera motion.

**Implementation:**
- Verify linear-light shading, texture decoding, tone-map stage, output color space and display conversion. Use a supported filmic operator (e.g. ACES-inspired or another suitable engine curve) and calibrate exposure against representative interiors/exteriors. Ensure the color transform is applied only once. Preserve artistic intent; do not hide flat lighting with aggressive color grading.
- Preserve bright-source detail with smooth highlight roll-off and readable—not artificially elevated—shadow detail. If needed use a lightweight grading transform or LUT in an existing pass; avoid stacking redundant passes.
- Keep bloom/DOF/motion blur optional and limited to tested quality tiers; often omit depth of field in gameplay and use modest low-resolution bloom only where warranted. Ensure HUD/text stays sharp and not tone-mapped or blurred unintentionally. Cap internal resolution/DPR or use existing dynamic resolution settings where measured fill-rate benefits justify it.
- Apply restrained frame-rate-independent smoothing to camera movement/rotation if requested and appropriate, without sacrificing control responsiveness, accessibility, comfort or collision correctness. Leave optional cinematic effects disabled during comparison capture unless they are specifically being tested.

**Validate:** Locked camera/exposure comparison of bright windows/sky, deep shadows and midtones. Check UI rendering, dark/light transitions, readability, camera responsiveness, render-pass cost and sustained frame pacing.

## 6. De-lit, retopologized photogrammetry

**Diagnosis:** Scanned assets with captured shadows/highlights or inconsistent white balance; excessive scan triangle counts, warped topology, giant textures, slow loads.

**Implementation:**
- Work only from assets the user provides, owns, or is authorized to use. Identify scans and available raw photos/high-poly sources; do not create fake scans or perform unnecessary asset replacement. If no scans exist, apply relevant retopology and material cleanup to existing mesh assets where it preserves their identity, and report true photogrammetry as not applicable.
- Remove baked shadows and capture color casts from base color using authorized offline de-lighting and/or guided material cleanup. Preserve intrinsic pigment, weathering and surface detail. Avoid treating arbitrary brightness correction as true de-lighting; validate under different light directions and intensities.
- Clean artifacts and retopologize dense scans; preserve silhouette and major relief, coherent normals, UV layout and scale. Bake high-to-low normal/detail and optional AO maps with correct cages/tangents and no projection artifacts. Generate LODs consistent with mechanism 4. Choose triangle count by silhouette and measured budget; any numbers from example comparisons are illustrative.
- Export through the project's standard asset format and pipeline (e.g. glTF/GLB) with correct material channels, supported compression and texture mipmaps. Verify pivots, bounds, collisions and material settings. Integrate as actual asset replacements or reversible variants with a repeatable conversion/bake process.

**Validate:** Compare source versus processed asset at identical framing and light; then rotate or change light to test relighting. Inspect shading inversions, seams, projection artifacts, silhouettes, texture size, triangle count, load time and runtime behavior.

## Cross-mechanism rollout and QA

- Start with a narrow scene slice; choose dependencies before sequence. Lighting/exposure and AO must agree; PBR roughness and probes depend on color management; geometry/scan cleanup must preserve mappings, and packed maps must survive all asset exports.
- Use one-at-a-time toggles or reference captures, then a combined capture. Do not alter camera, object placement, render resolution, exposure or simulation state between before/after shots except if the specific changed variable requires it. If tone mapping/exposure is tested, document that deliberate difference.
- For performance, use frame-time in milliseconds as well as FPS. A 60 Hz target implies about 16.7 ms per presented frame and a 30 Hz target about 33.3 ms; these are targets, not guarantees and do not assign all time to GPU rendering. Take enough samples on repeatable gameplay paths, after warm-up, to report typical and tail behavior; run a sustained trial when feasible. Record resolution and thermal conditions. Prefer physical representative phones over desktop-only testing. No fabricated benchmark claims.
- Define quality presets by bottleneck and capabilities. Prefer precomputed lighting, material AO, prefiltered reflections, shared textures and LOD/culling on all tiers. Gate expensive optional screen-space AO, extra shadow quality and post effects to tested hardware. Reuse existing UI and device selection/preset systems; provide explicit overrides and compatible fallbacks.
- Compare regression tests, functional gameplay, visuals, scene transitions and asset loading. Investigate regressions by disabling incremental changes and profiling; do not accept an improvement in a still image that makes the game unplayable.
- Provide a short per-mechanism matrix: observed issue, implementation/files/assets, status, visual result, measured before/after metrics (including device/settings), remaining risks. Include actual matched captures if possible and a reproduction path. Label all estimates and conceptual targets.
