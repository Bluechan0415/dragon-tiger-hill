# Performance

There are two renderers. Low and medium, which phones get, use one short shader per surface. High and ultra use three.js's standard materials.

## Against version 1.0

Version 2.0 was measured with `bun run bench --tier medium` in an 844x390 window. The times come from SwiftShader, which draws on the processor, so they only compare builds. The counts do not depend on the machine.

| Place         | Frame at equal size | Draw calls | Triangles     |
| ------------- | ------------------- | ---------- | ------------- |
| Street        | 2423 to 866 ms      | 334 to 139 | 3.8 to 0.29 M |
| Main Building | 3550 to 932 ms      | 427 to 139 | 5.1 to 0.47 M |
| Battery       | 3861 to 1179 ms     | 586 to 219 | 5.1 to 0.49 M |
| Pier          | 1912 to 762 ms      | 273 to 132 | 3.2 to 0.26 M |

No phone has been measured. If you have one, record a few seconds with the browser's remote performance panel and write the result here.

## Version 2.1 on a real graphics chip

Measured on 24 December 2026 by `GPU=1 bun run drive --webgpu --seconds 10`, which rides the scooter along Queen's Road West: a Radeon 890M at 2560x1600, Windows 11, Chrome with its frame limit off. The runs were made one after another. Both versions were about 1.7 times faster earlier the same day, so compare the rows with each other and not with other days.

| Build and setting              | Frames a second | Median frame | Slowest frame |
| ------------------------------ | --------------- | ------------ | ------------- |
| 2.0, Auto                      | 34              | 18.6 ms      | 3023 ms       |
| 2.1, Auto                      | 181             | 5.3 ms       | 64 ms         |
| 2.0, High                      | 35              | 18.6 ms      | 2875 ms       |
| 2.1, High                      | 60              | 15.3 ms      | 247 ms        |
| 2.0, High, processor 4x slower | 4.7             | 124 ms       | 3640 ms       |
| 2.1, Auto, processor 4x slower | 29              | 31.5 ms      | 290 ms        |
| 2.1, Low, processor 4x slower  | 34              | 27.1 ms      | 257 ms        |

Auto used to pick High on this machine and now picks Medium, which is part of the gain. Medium has shadows, but not the reflections and bloom of High.

With the processor slowed down four times, the game does not reach sixty frames a second. What remains is the cost of handing about 90 draw calls to the browser. No old laptop was measured.

### Single changes

Each was measured the same evening on the same chip, against the build before it.

| Change                                                                              | Effect on a frame                                                                    | Kept                                   |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------- |
| Skipping shadow maps that cannot reach a pixel, except in Firefox, which refuses it | High about 8% faster, from about 9.3 ms. Medium about 5% slower                      | On high and ultra only                 |
| Rain that falls in the street, with rings in puddles                                | Medium about 9% slower while it rains, from one round                                | Yes, for the look                      |
| Pedestrians drawn together, scenery sent to the chip once                           | High about 19% faster, 8.8 to 7.2 ms over three rounds. Medium the same within noise | Yes                                    |
| Multisampling, which smooths edges                                                  | 0.3 to 1.6 ms on medium and high                                                     | Yes. Low has none, and ultra uses FXAA |

`GPU=fast` draws on the strongest card in the computer to finish tests sooner. Its times say nothing about a player's machine. `GPU=1` is for timing.

## Firefox beside Chromium

`bench`, `drive` and `profile` take `--browser firefox`. `bench` and `drive` also take `chromium,firefox` and `--runs`, where the browsers take turns, and print the median and the spread. Use `GPU=1`, or Chromium draws on the processor. Every result names the graphics chip. On a laptop with two, Chrome and Firefox may pick different ones: find the LUID of Firefox's chip on `chrome://gpu` and set `CHROME_ARGS=--use-adapter-luid=0,71583`, with your own two numbers.

Not available in Firefox: `--throttle`, the amount of memory the page uses, and WebGPU, which headless Firefox does not offer. Firefox players are likely to get WebGPU on Windows, so these numbers, all from WebGL 2, may not be theirs. `bench --guard` fails when the second browser is handed over a quarter more draw calls or triangles. It runs locally only: CI has no graphics card.

Measured on 25 December 2026 on a Radeon 890M, medium tier, 844x390, five runs each, with other work running on the computer. Measure again on a quiet one.

| Median of five runs | Chromium      | Firefox       |
| ------------------- | ------------- | ------------- |
| Frame, four places  | 6.3 to 7.3 ms | 8.7 to 9.8 ms |
| Render submission   | 3.0 to 3.8 ms | 4.0 to 5.1 ms |
| Game step           | 0.6 to 2.4 ms | 1.2 to 3.3 ms |
| Draw calls          | 105 to 180    | 115 to 182    |
| To the title        | 10.8 s        | 15.8 s        |

Firefox has no `WEBGL_multi_draw`, which is the likely reason it needs more draw calls.

A twenty second ride (`drive`, 1707x1067 at 1.5, medians of three) is further apart: 128 against 68 frames a second, a 99th percentile of 15 against 29 ms, a game step of 2.8 against 5.3 ms and submission of 4.0 against 6.7 ms. React takes under 0.4 ms of a frame in both.

## What was done

| Change                                                                   | Where                                                                                |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| One pass straight to the screen, with the colour grade in each material  | `src/core/rendering/grade.ts`, `src/core/rendering/renderer.ts`                      |
| One short shader per surface and no light loop                           | `src/world/material-factory/lite-material-factory.ts`                                |
| All walls, windows and shops in one texture array                        | `src/core/rendering/panes.ts`                                                        |
| 32-byte vertices instead of 96                                           | `createLitePackingStrategy` in `src/world/material-factory/lite-material-factory.ts` |
| Small things are not drawn far away, by size class                       | `src/core/rendering/detail.ts`                                                       |
| Fewer triangles in people, cars and trees                                | `src/core/geometry/lod.ts`, meshoptimizer                                            |
| Distant trees are pictures that face you                                 | `Grove` in `src/world/landscape/nature.ts`                                           |
| Shadow maps of still things are redrawn every few metres, not each frame | `src/world/atmosphere/shadows.ts`                                                    |
| Moving things near you have a small shadow map of their own              | `movers` in `src/world/atmosphere/shadows.ts`                                        |
| Everything that moves also has a soft contact shadow                     | `src/systems/presentation/contact-shadow-pool.ts`                                    |
| Headlights, muzzle flashes and night vision share one cheap light        | `lantern` in `src/world/material-factory/lite-material-factory.ts`                   |
| Resolution drops when the graphics chip is late, and comes back          | `src/logic/governor.ts`                                                              |
| Small things vanish nearer when the processor is late, and come back     | `src/logic/governor.ts`                                                              |
| Everything is drawn once at thumbnail size while loading                 | `warm` in `src/core/rendering/renderer.ts`                                           |
| Uniforms that every surface shares are sent once a frame                 | `src/core/rendering/shared-uniforms.ts`                                              |
| Cars nobody is driving are cleared away                                  | `tidy` in `src/actors/vehicles/traffic.ts`                                           |
| Rapier only walks all 7500 shapes after something was removed            | `createPhysics` in `src/core/physics.ts`                                             |

The last one was a leak. In 1.0 every car you bumped or left stayed for the rest of the session, still simulated, while traffic kept refilling. A long session had 60 cars where 28 belong.

## Tried and dropped

Drawing the ground after the buildings, so that hidden ground costs nothing. It was slower in three places out of four, because three.js already draws near things first.

## Considered and left out

- One geometry for the whole city with indirect draws. WebGL 2 has no equivalent, and phones without WebGPU need the help most.
- Baked lightmaps. The hour and the weather change all the time.
