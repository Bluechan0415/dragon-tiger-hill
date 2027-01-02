# Performance

There are two renderers. Low and medium, which phones get, use one short shader per surface. High and ultra use three.js's standard materials.

## Measuring

`bun run bench` counts draw calls, triangles and frame time. `bun run drive` rides a road and times every frame. `bun run profile` says which material costs the most.

By default the browser draws on the processor, so the times only compare builds. The counts do not depend on the machine. `GPU=fast` draws on the strongest card in the computer to finish tests sooner, and its times say nothing about a player's machine. `GPU=1` is for timing. Compare runs made one after another: the same build can differ by much more between two parts of a day.

## Firefox beside Chromium

`bench`, `drive` and `profile` take `--browser firefox`. `bench` and `drive` also take `chromium,firefox` and `--runs`, where the browsers take turns, and print the median and the spread. Use `GPU=1`, or Chromium draws on the processor. Every result names the graphics chip. On a laptop with two, Chrome and Firefox may pick different ones: read which one Firefox uses under Graphics in its `about:support`, find that chip's LUID on Chrome's `chrome://gpu` and set `CHROME_ARGS=--use-adapter-luid=0,71583`, with your own two numbers.

Not available in Firefox: `--throttle`, the amount of memory the page uses, and WebGPU, which headless Firefox does not offer. Firefox players are likely to get WebGPU on Windows, so numbers from WebGL 2 may not be theirs. `bench --guard` fails when the second browser is handed over a quarter more draw calls or triangles. It runs locally only: CI has no graphics card.

## Known limits

- No phone has been measured. If you have one, record a few seconds with the browser's remote performance panel and write the result here.
- No old laptop has been measured. With the processor slowed down four times, the game does not reach sixty frames a second. What remains is the cost of handing the draw calls to the browser.
- Firefox is slower than Chromium on the same scenes. It has no `WEBGL_multi_draw`, which is the likely reason it needs more draw calls.

## Choices that look odd

- Shadow maps that cannot reach a pixel are skipped, except in Firefox, which refuses to compare depths inside a branch (`src/world/atmosphere/shadows.ts`).
- What walls and hills hide is not drawn. That never changes, so `bun run sight` looks around from 91,000 places once and the build carries the answer, 5.6 MB for high and ultra and 2.4 MB for medium and low (`src/world/sight/sight.ts`). A camera anywhere else sees everything. What is hidden still casts its shadow. [Changing the map](map-changes.md) explains how to renew it.
- Multisampling smooths edges on medium. Low has none, and high and ultra use FXAA.
- Cars that nobody is driving must be cleared away, and Rapier walks every shape only after something was removed. Without both, a long session fills up with parked cars.

## Tried or considered, and left out

- Drawing the ground after the buildings. It was slower in most places, because three.js already draws near things first.
- One geometry for the whole city with indirect draws. WebGL 2 has no equivalent, and phones without WebGPU need the help most.
- Baked lightmaps. The hour and the weather change all the time.
- A cheaper check of the ground under a player who stands still. The controller takes about 0.13 ms a step at most resting places. The 2 ms once measured on campus came from a player who had been put inside a wall.
- Asking how far a pixel is before reading the shadow map of people and vehicles. On high it saved nothing on the Radeon 890M.
- Taking the height of distant pedestrians from the walking map. It saves 0.4 ms on ultra, but on slopes that map runs up to 0.7 m above the ground.
