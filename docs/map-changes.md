# Changing the map

Read this before you add or move a building, a street, a wall or anything else that stands still. The game carries two maps worked out from the scenery in advance. If you change the scenery and leave them as they were, people walk through your new wall and players' frame rates drop.

## The short version

```sh
bun run check                                             # types, lint, unit tests
bun run build && bun run navigation && bun run build      # where people can walk
GPU=fast bun run sight && bun run build                   # what can be seen from where
bun run clipping                                          # what overlaps, floats or blocks a lane
```

Commit the files these change, `src/assets/navigation/` and `src/world/sight/*.bin`, together with your scenery. Finish all scenery first and run them once at the end: every change to the scenery makes both out of date. Until then, [try your change in a hurry](#trying-a-change-in-a-hurry).

| What you changed                                            | `navigation` | `sight` |
| ----------------------------------------------------------- | ------------ | ------- |
| A building, street, wall, stairs, or anything else solid    | yes          | yes     |
| Scenery nobody can bump into, such as a sign high on a wall | no           | yes     |
| A colour, a texture, a light                                | no           | no      |
| People, vehicles, weapons, dialogue                         | no           | no      |

Not sure? Run these after a build. Each fails if its map is out of date, and the message says what to run.

```sh
bunx playwright test --project desktop -g "up-to-date map of where they can walk|table of what can be seen"
```

## The walking map

`bun run navigation` reads the solid shapes of the built game and works out where people can walk. Pedestrians, police and gunmen find their way with it. It also decides where `sight` looks from, so always run it first.

## The sight map

From most places, walls and hills hide most of the city. Drawing it anyway costs players frames, so the game leaves it out. Working out what is hidden while playing would be slow, so `bun run sight` does it once in advance. That took 22 minutes on a laptop RTX 5060 in January 2027. Before the map grew to Sheung Wan it took five, so expect more with every new district:

1. The city is cut into blocks of 16 metres.
2. Everywhere a camera can be is cut into rooms of 8 by 5 by 8 metres, about 91,000 of them.
3. From 12 points in each room it looks in all directions, with every block in a colour of its own. The graphics card ticks off the colours that show.
4. The result is a table of which meshes can be seen from each room: `fine.bin` for high and ultra, `coarse.bin` for medium and low.

While playing, the game looks up the camera's room and skips every mesh that cannot be seen from it. A hidden mesh still casts its shadow. From a room that is not in the table, everything is drawn.

The table carries a number for every mesh, worked out from its shape. If any mesh no longer matches, the game ignores the table and draws everything. Nothing goes missing, but **every player gets a lower frame rate until someone runs `sight`**.

### Trying a change in a hurry

You do not need a new scan to see how your change runs. Add `?hurry` to the address of the page, or put `HURRY=1` in front of the tools:

```sh
bun run build && HURRY=1 bun run bench --tier medium --label mine
```

The game then uses the old table for every mesh that is still the same, and always draws the ones that are new or changed. The frame rate comes close to what the scan will give you, and is a little lower. If you removed or shrank a building, what it used to hide can be missing. So players never get this: run the real scan before you merge.

### If the scan stops or fails

- Run the same command again. It goes on where it stopped, as long as you have not changed the scenery since. What it has done so far is in `reports/sight/`.
- It needs a graphics card and about 8 GB of free memory, because it runs four browsers. With less memory, use two: `B=2 GPU=fast bun run sight`. Close other heavy programs.
- `ROOMS=600 GPU=fast bun run sight` scans only the first 600 rooms, to see whether it works at all. It overwrites the real tables, so do not commit the result.
- No graphics card? Say so in your pull request, and leave the table's test failing. A maintainer can run the scan.

## Keeping new scenery cheap

- **Build with the existing builder.** Scenery made with `src/core/geometry/geometry-builder.ts` is merged into a few large meshes. A mesh of your own for each object costs a draw call each, which is what slow computers struggle with most.
- **Reuse materials.** Each new material splits the merged meshes further.
- **Leave out faces nobody can see**, such as the underside of a box on the ground. `box` takes the sides to skip.
- **Draw small things as shapes of their own**, with `box` or `add`. The builder goes by the size of the shape, and small ones fade out at a distance.
- **Look on both renderers.** Medium and low use different shaders from high and ultra.

To see what your change costs, build the version before it in a `git worktree` and compare:

```sh
bun run bench --tier medium --label before --page ../before/dist/index.html
bun run bench --tier medium --label after
```

Look at the draw calls and triangles: they are the same on every computer. A test fails above 900 draw calls or 6 million triangles in its scene. For real frame times and what they mean, see [performance](performance.md).
