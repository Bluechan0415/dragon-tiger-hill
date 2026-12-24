# Tools and assets for a more realistic picture

Research of 24 December 2026. No game code was changed and nothing was run on the graphics chip.
Labels: **[code]** read in this repository or `node_modules`; **[web]** read at the linked source; **[search]** seen only in a search summary; **[estimate]** my own figure, not measured.

## Conclusion

1. The biggest gain is to bake how street-lamp light and sky light are blocked, with tools already installed (`three-mesh-bvh` 0.10.1 and three r188). It helps every tier, both backends, and costs about one texture read.
2. Next is better models: taxi, minibus, van, and street props. No renderer setting repairs an extruded car.
3. On High, try the GTAO that Ultra already uses. High has it switched off.
4. Do not install Blender now. It bakes well, but it is not needed for this bake.

## Starting point [code]

- `src/core/quality.ts`: only Ultra has `ao: true`. High has bloom, 4x MSAA and no AO. Low and medium have neither.
- `src/core/renderer.ts` already uses three's GTAO (half resolution), bloom and FXAA, ACES tone mapping and a grade.
- `src/world/lightmap.ts` paints every lamp as a round gradient into a 1024x1024 top-down map. The map covers 1040 x 802 m, so a texel is about 1 m. Nothing blocks that light, which is why lamp-lit streets look flat.
- The same file has a sky-occlusion term (`hidden`, read by `openness`) on a 3.25 m grid, looked up per vertex. It is too coarse to darken the line where a wall meets the ground.
- `src/world/shadows.ts` has three maps for sun and moon: sharp, wide, and moving objects. Lamps have none.
- `docs/performance.md` rejects baked lightmaps because hour and weather change. That is right for sunlight. It does not apply to lamp visibility or sky occlusion: neither depends on the hour, and lamp brightness is already multiplied by `U.night` at run time.
- Measured by this project on the 890M at 2560x1600: `reports/bench/u-medium.json` 208.9 FPS; an earlier `v2-high-webgpu.json` 15.9 to 21 ms on High standing still. The brief gives 76 FPS for High now, 13.2 ms, so about 3.5 ms is spare.

## 1. What three r188 ships

r188 was published on 21 December 2026 [web: https://github.com/mrdoob/three.js/releases/tag/r188].
"Fallback" below comes from reading source, not from running it. "Should work" means fragment passes only, with no WebGPU-only note found.

| Addon                                              | Use here                                                                                                        | WebGL 2 fallback                                                                              |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `GTAONode`                                         | Contact shade on High. Already wired for Ultra                                                                  | Should work                                                                                   |
| `SSGINode`                                         | AO plus one bounce of light. Noisy without temporal filtering; more expensive than GTAO                         | Should work, not tested                                                                       |
| `SSRNode`                                          | Wet streets. The game already traces its own neon reflections                                                   | Should work, not tested                                                                       |
| `SSSNode` (screen-space shadows)                   | One directional light only, so it cannot help lamps                                                             | Should work                                                                                   |
| `TRAANode`, `TAAUNode`                             | Smoother edges; TAAU also upscales. Both need MSAA off and motion vectors from every moving or swaying material | Should work, not tested                                                                       |
| `FSR1Node`                                         | Spatial upscaling. Its own notes say simply shaded scenes run faster without it                                 | Has a WebGL 2 path in the source                                                              |
| `GodraysNode`                                      | Light shafts. Point and directional lights, needs full shadows                                                  | Should work, not tested                                                                       |
| `CSMShadowNode`, `SunLight`                        | Cascaded sun shadows. The three cached maps already do this job more cheaply                                    | WebGPURenderer class; no backend limit found                                                  |
| `TileShadowNode`                                   | Splits a large sun shadow map                                                                                   | Not checked                                                                                   |
| `ClusteredLighting`                                | Many real lamps on High. Shadow-casting lights are excluded from its clusters                                   | Has a WebGL path in the source                                                                |
| `LightProbeGrid`                                   | Bounce light volume baked on the GPU. Needs WebGPURenderer and lit materials, so not lite                       | No backend limit found; not tested                                                            |
| `VXGI`                                             | Live voxel light bounce                                                                                         | **WebGPU only** (stated in the file). At most 256 voxels a side, about 4 m each over this map |
| `RayTracedRadiosity` + `LightMapper` + `unwrapUVs` | Offline lightmap baker                                                                                          | Bake needs **WebGPU**; the finished texture works everywhere                                  |

Limits of `RayTracedRadiosity`, from its header: ignores texture maps, background colours, and skinned, instanced and batched meshes. Emissive surfaces are sampled with shadow rays, so lamp heads can be emissive quads. Official example: https://threejs.org/examples/webgpu_baking_lightmap.html (512 rays a texel, up to 4096 x 4096; its comments say 4096 with the denoiser takes over 1 GB).

I found no published milliseconds for GTAO, SSGI or TRAA on an 890M. All costs for them here are estimates.

## 2. Third-party packages

Versions, dates, licences and peer ranges are from https://registry.npmjs.org on 24 December 2026.

| Package                    | Latest             | Range for three | Licence | Verdict                                                                                                       |
| -------------------------- | ------------------ | --------------- | ------- | ------------------------------------------------------------------------------------------------------------- |
| `three-mesh-bvh`           | 0.10.1, 2026-12-09 | >=0.159         | MIT     | Installed. Use it for the bake                                                                                |
| `three-gpu-pathtracer`     | 0.0.31, 2026-12-09 | >=0.187         | MIT     | Good for reference pictures. README documents no lightmap baking, and calls the WebGPU version not yet stable |
| `@takram/three-atmosphere` | 0.19.1, 2026-05-06 | >=0.170         | MIT     | README: WebGPU "Done", while its own WebGPU page says work in progress. Already tried and dropped here        |
| `@takram/three-clouds`     | 0.7.6, 2026-05-06  | >=0.170         | MIT     | WebGPU still in progress. Not usable                                                                          |
| `postprocessing`           | 6.39.6, 2026-11-01 | <0.188          | Zlib    | Excludes r188; made for WebGLRenderer                                                                         |
| `n8ao`                     | 2.1.2, 2026-12-17  | >=0.137         | CC0     | Made for WebGLRenderer (my knowledge, not checked). GTAO is already here                                      |
| `realism-effects`          | 1.1.2, 2023-05-12  | >=0.148         | MIT     | No release for three years. Avoid                                                                             |
| `watlas` (xatlas)          | 1.0.1, 2025-07-03  | none            | MIT     | Fallback if `unwrapUVs` makes a poor atlas                                                                    |

Takram: https://github.com/takram-design-engineering/three-geospatial (last push 2026-05-27). Path tracer: https://github.com/gkjohnson/three-gpu-pathtracer (last push 2026-12-24).

I found no maintained third-party GI package that supports WebGPURenderer and the WebGL 2 fallback and beats what three ships. That is absence of evidence from a short search.

## 3. Baking

### What to bake

**A. Top-down maps (recommended first).** No UVs are needed, because the game already reads its light map by world x and z.
Replace the round lamp gradients by gradients multiplied by lamp visibility, and add a fine sky-occlusion channel. A map with 0.25 m texels is 4160 x 3208, 13.3 million texels.
It gives real, soft shadows of buildings, awnings, signs, railings and posts on road and pavement, and a dark line at the foot of walls.
Limits: one height per spot, so the flyover and stacked terraces need the lower or upper level chosen; shade up a wall must be faded by height; people and cars do not cast lamp shadows.

**B. Unique-UV lightmap for all static geometry (maybe later).** Also shades balconies, doorways and wall faces.
Needs `uv1` on every static vertex, new seams, and a texture per district. `src/core/geometry-builder.ts` merges geometry by material and chunk, and the city material packs vertices to 32 bytes, so the vertex layout must change.

### How geometry gets in and out

`scripts/bake-navigation.ts` already opens the built game with Playwright, takes `window.collision()` positions and indices, computes in Bun and writes to `src/assets`. A lighting bake can follow it, with **drawn** geometry instead of collision shapes, since awnings and signs are not all solid. Output: one greyscale or RGB WebP. Like navigation, it must be rebuilt when scenery moves.

### Ways to compute it

| Way                                            | Install                                | Time for map A                          | Notes                                                       |
| ---------------------------------------------- | -------------------------------------- | --------------------------------------- | ----------------------------------------------------------- |
| `three-mesh-bvh` on the CPU in Bun             | nothing                                | 5 to 30 minutes **[estimate]**          | Simplest, no GPU, repeatable in CI                          |
| r188 `RayTracedRadiosity` in installed Chrome  | nothing                                | minutes **[estimate]**                  | Adds bounce light. Needs WebGPU and UVs, so it suits B      |
| `embreex` 4.4.0.post1 (2026-10-21) from Python | 13 MB wheel                            | under 2 minutes **[estimate]**          | Intel Embree, Apache-2.0. Adds Python to the asset pipeline |
| Blender Cycles                                 | 356 MB `bpy` wheel or the full program | minutes to an hour for B **[estimate]** | Best quality and denoising. Geometry must go out as glTF    |

The CPU estimate assumes about 400 million short rays (13.3 million texels, a few lamps, a few rays each) at 0.3 to 1.5 million rays a second. Speed was not measured. Halving resolution cuts it to a quarter.

### Size

Map A: 1 to 4 MB as WebP **[estimate]**. The single HTML file grows by about a quarter more than that (now 60.4 MB, against 48 MB for the web build).
At run time 13.3 million texels in one 8-bit channel are 13 MB of video memory, or 53 MB as RGBA. Start with 2048 x 2048 (0.5 m), which is 4 MB in one channel.
Map B: 5 to 20 MB **[estimate]**, depending on how much wall area is included.

### Blender facts

- Stable is 5.3 (10 November 2026); 5.2 LTS is supported to July 2028 [search: https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/index.md].
- Runs without a window, or as a Python module: `bpy` 5.3.1, 2026-12-08, 356 MB, exactly Python 3.13 [web: https://pypi.org/project/bpy/]. `uv` could run it without a desktop install.
- Baking follows Cycles render settings [search: https://docs.blender.org/manual/en/latest/render/cycles/baking.html]. It needs an unwrapped mesh and a target image.
- Cycles 5.3.1 builds HIP kernels for gfx1150 to gfx1153 [web: https://github.com/blender/blender/blob/v5.3.1/CMakeLists.txt]. I believe the 890M is gfx1150 but did not confirm it, or that the `bpy` wheel contains those kernels. The processor always works.
- Blender and `bpy` are GPL. To my knowledge, that does not extend to files made with them; I could not open blender.org's licence page (403).
- `xatlas` itself: MIT, last push 2024-06-16, stable but quiet [web: https://github.com/jpcy/xatlas].

## 4. Assets

### Safe sources

- **Poly Haven**: CC0, redistribution allowed [web: https://polyhaven.com/license]. 522 models on 24 December 2026. Its "hidden_alley" collection fits: `exterior_aircon_unit`, `rollershutter_door`, `rollershutter_window_01/02`, `utility_box_01/02`, `metal_trash_can`, `trashbag`, `water_manhole_cover`, `modular_street_seating`, `concrete_road_barrier`, `modular_airduct_circular_01`, `covered_car`.
  Raw 1k downloads: `utility_box_01` 2.0 MB, `rollershutter_door` 2.3, `street_lamp_01` 2.2, `metal_trash_can` 5.0, `fire_hydrant` 5.5, `modular_street_seating` 7.6, `exterior_aircon_unit` 7.7. The air conditioner has 18,986 polygons, so it must be simplified. After simplifying and 512-pixel textures: 0.1 to 0.4 MB each **[estimate]**.
- **ambientCG**: CC0, raw files allowed in games [web: https://docs.ambientcg.com/license/]. Decals such as leaks, cracks and manholes break up tiling better than more base textures.
- **Khronos samples**: licence differs by model. `CarConcept` is already the Harbour GT; `TrafficCone` and `CommercialRefrigerator` may be useful [web: https://github.com/KhronosGroup/glTF-Sample-Assets].
- **HDRIs**: CC0 at Poly Haven, but a fixed photograph cannot follow the changing hour and storm. Low value here.

### Vehicles

CC-BY models found through Sketchfab's public search on 24 December 2026. I saw metadata only, not the meshes.

| Model                                                                                                                      | Faces  | Note                                                                                |
| -------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------- |
| [Toyota Crown Comfort (Hong Kong taxi)](https://sketchfab.com/3d-models/none-a8f3ad22901643809ca72450ac3cc5f6), 2026-07-20 | 54,146 | Author says made in Blender. Number-plate font is for personal use only: replace it |
| [Hong Kong public taxi vehicle](https://sketchfab.com/3d-models/none-b0777910dea3408a85de8b9d9401746a), 2026-06-07         | 19,390 | No description, so origin unknown                                                   |
| [toyota coaster 2017](https://sketchfab.com/3d-models/none-b59e858adf6944ecba44bd4ce88acfa5), 2024-07-21                   | 14,050 | Base for the green minibus. Origin unstated                                         |
| [Low Poly 2013 Toyota HiAce](https://sketchfab.com/3d-models/none-f83b4ed4d8534efb81def77b6c1b642d), 2022-12-07            | 17,958 | Base for the van                                                                    |

**Reject** [2001 Toyota Crown Comfort S10](https://sketchfab.com/3d-models/none-3ef4527459f5406fb4599864800ab1fa): its description says the rims come from Grand Theft Auto V. An uploader's CC-BY label proves nothing if they did not own the work, so each model needs an origin check. Remove maker badges; vehicle shapes and names can also raise trademark or design questions.
No downloadable CC-BY Hong Kong tram was found, and no suitable Hong Kong double-decker.
`docs/decisions.md` says free car packs were rejected as toy-like with no Hong Kong taxis. These single models postdate or fall outside that check, so it is worth reopening.
Cost: 0.3 to 1.5 MB each **[estimate]**. The Harbour GT takes 5.2 MB as JSON, which is the upper warning.

### People

MPFB 2 (MakeHuman for Blender): code GPLv3, bundled assets CC0, output unrestricted according to its authors [web: https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md, pushed 2026-12-20]. It needs Blender. The present Rocketbox people are scan-like and MIT, so replacing them is poor value.

### Doubtful licences

- **Fab Standard, Megascans**: standalone redistribution is not allowed [web: https://www.fab.com/eula]. A public AGPL repository with extractable files conflicts with that in my reading. Avoid. The full text gave 403.
- **Mixamo**: community posts say raw files may not be redistributed [search: https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400]. Adobe's FAQ gave 403. Avoid.
- **NC and ND**: incompatible with AGPL distribution. Avoid.

## 5. Another engine

Moving would mean rewriting the game, not converting it: city, shaders, missions and tests are TypeScript, and the look comes from geometry, light and assets that would have to be made in any engine. Unreal has the best picture but took HTML5 out of the engine in 4.24; its web route is streaming from a server [search: https://forums.unrealengine.com/t/html5-support/1172997], and its licence bars combining the engine with GPL-type code [search: https://www.unrealengine.com/eula/unrealengine]. Godot 4.7 exports to the web only through its WebGL 2 Compatibility renderer [search: https://app.cinevva.com/news/2026-06-19-godot-4-7-released], a step down from WebGPU. Unity 6.6 reportedly moved WebGPU out of experimental but leaves it off by default, while its beta manual still said experimental [search: https://app.cinevva.com/news/2026-09-01-unity-6-6-webgpu-production]; its closed runtime sits badly with AGPL in my judgement. Babylon.js 9.40.0 (2026-12-14, Apache-2.0) and PlayCanvas 2.25.0 (2026-12-17, MIT) are good and current, but in the same class as three.js, so months of porting would buy little. Stay.

## Order of work

1. Bake lamp visibility and fine sky occlusion into a 2048 map; compare the street at 20:00 on medium and High.
2. Replace taxi, then minibus and van. Check origin and licence first.
3. Measure GTAO on High with `GPU=1 bun run drive --webgpu`. Keep it if High stays above 60 FPS.
4. Add five or six Poly Haven props and some decals, instanced.
5. Only then decide on a unique-UV lightmap.

## Not verified

- No frame time was measured. Every millisecond, bake time and packed size marked as an estimate is one.
- GTAO together with High's 4x MSAA was not tested; Ultra runs it without MSAA.
- The fallback column comes from source reading only.
- Sketchfab models were not opened, downloaded or checked for origin.
- Licence remarks are a layman's reading.
