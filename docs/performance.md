# Performance

Version 1.0 drew the desktop picture on phones at two thirds of the screen's sharpness, and it was still slow. Version 2.0 has a second renderer for the low and medium tiers, which is what phones get.

## Results

Measured by `bun run bench --tier medium` in an 844x390 window at twice the pixel density. There was no graphics card or phone to measure on. The times come from SwiftShader, which draws on the CPU, so read them as a comparison between builds. The counts of draw calls and triangles do not depend on the machine.

| Place         | Frame, 1.0 | Frame, 2.0 | Draw calls | Triangles     |
| ------------- | ---------- | ---------- | ---------- | ------------- |
| Street        | 2423 ms    | 866 ms     | 334 to 139 | 3.8 to 0.29 M |
| Main Building | 3550 ms    | 932 ms     | 427 to 139 | 5.1 to 0.47 M |
| Battery       | 3861 ms    | 1179 ms    | 586 to 219 | 5.1 to 0.49 M |
| Pier          | 1912 ms    | 762 ms     | 273 to 132 | 3.2 to 0.26 M |

Both columns are at 1139x526, the most version 1.0 would draw. Version 2.0 draws 1688x780 by default, 2.2 times as many pixels, and still takes 1450 to 1806 ms.

Most of what is left is multisampling, which SwiftShader does the slow way. Phone chips resolve it in tile memory. With it switched off, an earlier 2.0 build at 1688x780 took 266 to 361 ms against 1354 to 1575 ms for 1.0.

So triangles fell by more than ten times and draw calls by more than two, and the frame is about three times faster at equal size. Whether a real phone reaches ten times is not known. If you have one, record a few seconds with the browser's remote performance panel and write the result here.

## What was done

| Change                                                                  | Where                                       |
| ----------------------------------------------------------------------- | ------------------------------------------- |
| One pass straight to the screen, with the colour grade in each material | `src/core/grade.ts`, `src/core/renderer.ts` |
| One short shader per surface and no light loop                          | `src/world/lite.ts`                         |
| All walls, windows and shops in one texture array                       | `src/core/panes.ts`                         |
| 32-byte vertices instead of 96                                          | `packer` in `src/world/lite.ts`             |
| Small things are not drawn far away, by size class                      | `src/core/detail.ts`                        |
| Fewer triangles in people, cars and trees                               | `src/core/lod.ts`, meshoptimizer            |
| Distant trees are pictures that face you                                | `Grove` in `src/world/nature.ts`            |
| The sun's shadow map is redrawn every 18 metres, not every frame        | `src/world/sky.ts`                          |
| Moving things get a soft contact shadow instead                         | `src/systems/blobs.ts`                      |
| Headlights, muzzle flashes and night vision share one cheap light       | `lantern` in `src/world/lite.ts`            |
| Resolution drops a step only when frames are late, and comes back       | `govern` in `src/core/renderer.ts`          |
| Cars nobody is driving are cleared away                                 | `tidy` in `src/actors/traffic.ts`           |

The last one was a leak. In 1.0 every car you bumped or left stayed for the rest of the session, still simulated, while traffic kept refilling. A long session had 60 cars where 28 belong.

## Tried and dropped

Drawing the ground after the buildings, so that hidden ground costs nothing. It was slower in three places out of four, because three.js already draws near things first.

## Considered and left out

- One geometry for the whole city with indirect draws. WebGL 2 has no equivalent, and phones without WebGPU need the help most.
- Baked lightmaps. The hour and the weather change all the time.
