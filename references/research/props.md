# Research: street furniture, landscape, surfaces, hitboxes and roundness

Written 24 December 2026, at `main` f0ff917. Nothing here has been implemented. The owner has to approve before anyone builds from it.

**[V]** means verified: read in the code, measured, or seen in a picture. **[A]** means assumed or estimated.

## Short version

- Objaverse holds a CC-BY series of Hong Kong street furniture by the Sketchfab user _businessyuen_: street light, hydrant, orange bin, traffic light, bus stop pole, cone, yellow road block, water barrier, railings and post boxes. With Poly Haven it covers nearly every prop. **[V]**
- Most of that series has plain colours and no textures, so it needs no atlas space, only vertex colours. **[V]**
- On the low and medium tiers, props can go into the existing `city` material, so they should add almost no draw calls. **[A]** from the code of `createLitePackingStrategy`.
- First steps: solid lamp posts, then the prop baker with the Hong Kong lamp, then the other street props.

## Downloaded files

Not in Git. Under `reports/downloads/props/`, if you were given them:

| Path                                                        | What                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `props/downloads/`                                          | The downloaded models, one folder each. Data only, treat as untrusted                                                                                                                                                                                                            |
| `props/objaverse-1.jpg`, `objaverse-2.jpg`, `polyhaven.jpg` | Pictures of the models. Order in "Reading the pictures" below                                                                                                                                                                                                                    |
| `props/tools/`                                              | Helper scripts: `index.py` (list the CC0 and CC-BY models in Objaverse), `find.py` and `by.py` (search it), `get.py` (download), `insp.ts` (materials and texture coordinates), `parts.ts` (size of each part), `preview.ts` (contact sheet), `table.py` (the table with hashes) |
| `base.html`                                                 | The build from before any change, for `--page`                                                                                                                                                                                                                                   |
| `base-{medium,high}-{780,1230}.jpg`                         | Eight places before any change, 1280x720 each, 13:00 and 20:30, storm 0.2. Only the two at 780 were looked at                                                                                                                                                                    |

The Objaverse index itself was in a temporary folder and may be gone. To make it again: download `metadata/*.json.gz` (160 files, 577 MB) and `object-paths.json.gz` from https://huggingface.co/datasets/allenai/objaverse and run `index.py`.

## Hand-built props today

"Look" is out of 5, where 5 is worst. Scores marked * are from pictures; the others are judged from the code. Line numbers are at f0ff917.

| Prop                                          | Built in                                                           | How it looks                               | Look | Replacement                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------ | ---- | ------------------------------------------------------------------------------------ |
| Street lamp                                   | `streets/roads.ts` `buildRoads`, 476-503                           | Two cylinders, a square bar and a flat box | 4*   | `ob-7f276127`                                                                        |
| Pier lamp                                     | `buildings/campus.ts` `pier`, last loop                            | A square black post 8 m high               | 5*   | `ob-7f276127`                                                                        |
| Campus globe lamp                             | `campus.ts` `globeLamp`, 53                                        | Two cylinders and a ball                   | 3*   | `ph-street_lamp_01`. Whether HKU has this type is not checked                        |
| Typhoon road closure                          | `roads.ts` `buildRoads`, 576 onwards                               | Coloured boxes 2.8 x 1 x 0.7 m             | 5    | `ob-dd5339b8` in red and white, `ob-e40eda28`, `ob-03bd1398`                         |
| Hillside railing                              | `roads.ts` `hillside`, 284-343                                     | Square posts and flat strips               | 3*   | Keep swept, because it follows the slope. Make the rails round                       |
| Fence at the map edge                         | `roads.ts` `buildEdge`, 596                                        | Posts and four strips                      | 3    | Keep, or Poly Haven `modular_chainlink_fence` (not downloaded)                       |
| Flyover piers                                 | `roads.ts`, 555-572                                                | One round kind, one square kind            | 2    | Keep, bevel the square ones                                                          |
| Bench                                         | `campus.ts` `streetAndPond`, 383 onwards                           | Six boxes                                  | 4    | `ph-modular_street_seating`                                                          |
| Picnic table                                  | `campus.ts` `battery`, 515-525                                     | Boxes                                      | 4    | `ph-wooden_picnic_table`                                                             |
| Pond edge                                     | `campus.ts` `streetAndPond`, 334                                   | 40 equal boxes in a ring                   | 4    | `ph-rock_moss_set_01`                                                                |
| Courtyard fountain                            | `main-building.ts` `courtyard`, 88-96                              | Four stacked square boxes                  | 5    | `ob-952a9c25`                                                                        |
| Courtyard planters                            | `main-building.ts` `courtyard`, 83-85                              | Sharp boxes 4.2 x 0.66 x 3 m               | 4*   | Keep, with a rounded coping                                                          |
| Shipping container                            | `campus.ts` `pier`, 545-558                                        | A box with ribs, single colours            | 3*   | `ob-133b0810`, recoloured                                                            |
| Quay bollard                                  | `campus.ts` `pier`, after 559                                      | One short cylinder                         | 4*   | `ob-b340b5ac`                                                                        |
| Derrick crane                                 | `campus.ts` `pier`, 562-580                                        | Poles and a box                            | 4*   | None found, not searched                                                             |
| Rooftop farm trays and crates                 | `campus.ts` `rooftopFarm`, 206-247                                 | Boxes                                      | 3    | `ph-planter_box_01`, `ph-wooden_crate_01`                                            |
| Boats and ferries                             | `landscape/harbour.ts` `boat`, 183                                 | Boxes, only seen far away                  | 2    | An Objaverse "Star Ferry" by chrisw225 exists (167,804 triangles, CC-BY), not opened |
| Trees                                         | `landscape/nature.ts` `plant`, shapes from `scripts/bake-trees.ts` | Good shapes, but painted cartoon leaves    | 3*   | Keep the shapes, replace the leaf picture                                            |
| Palms                                         | `nature.ts` `palm`, 68                                             | Trunks look like blank white posts         | 5*   | `ob-24bc514a`                                                                        |
| Pedestrian railing                            | `buildings/city.ts`, 532 onwards                                   | Thin square bars                           | 3*   | `ob-b4bc4140`. **City agent's file**                                                 |
| Pavement boxes, air conditioners, scaffolding | `city.ts` 224, 282, 317                                            | Coloured boxes                             | 5*   | `ph-cardboard_box_01`, Poly Haven `exterior_aircon_unit`. **City agent's file**      |

Missing altogether **[V]**: litter bins, hydrants, traffic lights, bus and tram stops, utility boxes, cones, post boxes, street name plates, road signs, manholes, rocks and lifebuoys. The comment in `city.ts` 532 mentions bus shelters, but the code builds none.

## Chosen models

"Now" is measured. "Goal" is a target for the nearest version, not tested. Authors, addresses, licences, sizes and hashes are in "Files" at the end.

| Folder                                                                          | Use                   | Now, triangles                 | Goal                | Scale and notes                                                                                                                                                       |
| ------------------------------------------------------------------------------- | --------------------- | ------------------------------ | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ob-7f276127`                                                                   | Street lamp           | 6,778                          | 300                 | In cm, 915 high, pole at x = 0, arm towards +x to 342. Lens at x 282 to 331, y 871. Scale by wanted height / 9.15 and keep today's glowing quad, moved under the lens |
| `ob-f7b77449`                                                                   | Hydrant               | 341,180                        | 700                 | 61 units high. Most of the 49 parts are chain links of about 6,000 triangles: drop every part below 7,000 except the small fittings. Real height about 0.85 m **[A]** |
| `ob-167f1459`                                                                   | Orange bin            | 18,528                         | 450                 | 0.512 high, scale to about 1 m **[A]**. Seven textures with odd smudges: use plain orange, or sample to vertex colours                                                |
| `ob-c5a8a572`                                                                   | Traffic light         | 35,338                         | 900                 | 286 high, scale about 0.012 **[A]**. Traffic does not obey lights, so they would be decoration                                                                        |
| `ob-eb32a8d3`                                                                   | Bus stop pole         | 9,862                          | 500                 | 450 high, scale to about 3 m **[A]**                                                                                                                                  |
| `ob-03bd1398`                                                                   | Cone                  | 12,022                         | 200                 | 204 high, scale to 0.75 m **[A]**                                                                                                                                     |
| `ob-e40eda28`                                                                   | Yellow road block     | 17,168                         | 450                 | In cm, 153 x 89                                                                                                                                                       |
| `ob-dd5339b8`                                                                   | Water barrier         | 9,896                          | 350                 | 8.6 long on z, 7.3 high. White only, so it needs a tint                                                                                                               |
| `ob-46d91bc6`                                                                   | Green post box        | 12,408                         | 450                 | Nine textures, one tile for the body, the rest to vertex colours. Shows the real Hongkong Post mark: owner decides                                                    |
| `ph-utility_box_01`, `_02`                                                      | Utility boxes         | 4,404 and 6,268                | 250 each            | In metres, 1.12 high. English "Danger" labels                                                                                                                         |
| `ph-street_lamp_01`                                                             | Campus lamp           | 30,610                         | 700                 | 3.87 m high. Black, so vertex colours will do                                                                                                                         |
| `ph-modular_street_seating`                                                     | Bench                 | 25,156 in all                  | 500                 | Use the parts `seat`, `seat_back`, `back_support_l`, `back_support_r`, `arm_rest_01`, and `legs_single` at both ends                                                  |
| `ph-wooden_picnic_table`                                                        | Battery               | 10,210                         | 350                 | In metres, two textures                                                                                                                                               |
| `ph-rock_moss_set_01`                                                           | Pond, battery, forest | 63,127 for six                 | 150 each            | One shared texture                                                                                                                                                    |
| `ob-952a9c25`                                                                   | Fountain              | 4,540                          | 1,200               | Six textures, one with coordinates outside 0 to 1: sample to vertex colours                                                                                           |
| `ob-133b0810`                                                                   | Container             | 11,098                         | 500                 | 12.85 long, scale 0.47 to 6.1 m. Three textures. Make the texture grey and tint it. It has a faded emblem that nobody has identified                                  |
| `ob-b340b5ac`                                                                   | Quay bollard          | 1,728                          | 350                 | 1.7 high, scale to about 0.7 m **[A]**                                                                                                                                |
| `ph-lifebuoy`                                                                   | Pier                  | 10,728                         | 200                 | Has lettering, not read                                                                                                                                               |
| `ph-trashbag`, `ph-cardboard_box_01`, `ph-wooden_crate_01`, `ph-planter_box_01` | Clutter               | 4,482 / 16,952 / 6,576 / 8,094 | 150 each            | In metres                                                                                                                                                             |
| `ob-24bc514a`                                                                   | Palm                  | 8,688                          | 1,200               | 14.6 high. Leaves need the leaf material, trunk colours can go to the vertices                                                                                        |
| `ob-6e20df5c`                                                                   | Ionic capital         | 16,896 for the column          | 250 for the capital | Drop the material `edge_color000255`, which is only outlines. No usable texture coordinates                                                                           |
| `ob-c74bd074`                                                                   | Baluster              | 46,464                         | 70                  | There are very many balusters, so keep it near today's 60 triangles                                                                                                   |

## Looked at and rejected

| What                                                                                                                                    | Why                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `ph-fire_hydrant`                                                                                                                       | Not the Hong Kong form                                                                                  |
| `ph-metal_trash_can`, `ob-c444476e`, `ob-13255497`                                                                                      | American can and indoor bins                                                                            |
| `ph-painted_wooden_bench`                                                                                                               | Indoor furniture                                                                                        |
| `ph-street_lamp_02`                                                                                                                     | Wall lamp                                                                                               |
| `ph-concrete_road_barrier_02`                                                                                                           | Usable, but the water barrier fits Hong Kong better                                                     |
| `ph-water_manhole_cover`                                                                                                                | Says "WATER". A flat decal is cheaper                                                                   |
| `ph-power_box_01`                                                                                                                       | Open door, 21,272 triangles                                                                             |
| `ph-boulder_01`, `ph-shrub_02`, `ph-fern_02`, `ph-planter_box_02`, `ph-wooden_crate_02`, `ph-cannon_01`, `ph-plastic_monobloc_chair_01` | Not needed, or a better one is chosen                                                                   |
| Poly Haven `island_tree_01`, `island_tree_02`                                                                                           | 1.6 and 1.1 million triangles. Not kept                                                                 |
| `ob-5c26a86f`, `ob-772f4be3`                                                                                                            | Containers with large company names                                                                     |
| `ob-3730e178`                                                                                                                           | Good, but the mooring post fits a quay edge better                                                      |
| `ob-ab3efdd2`                                                                                                                           | Traffic light that is not the Hong Kong form                                                            |
| `ob-e5a058d5`                                                                                                                           | Wall cabinets. Useful to the city agent                                                                 |
| `ob-64b0766f`                                                                                                                           | Double-armed lamp. Useful if a road gets a central reservation                                          |
| `ob-0be42ccf`, `ob-832201ba`                                                                                                            | Traffic island bollard and purple post box: good Hong Kong extras, later                                |
| `ob-12e58bd1`, `ob-ad1148ce`, `ob-6702630a`                                                                                             | Other railing kinds, kept for the city agent                                                            |
| Objaverse `2a0dbcdf`, Chinese Banyan by Valery.Li                                                                                       | Right species, 111,392 triangles. Not downloaded. Only if the EZ-Tree banyans are not good enough       |
| Objaverse `e35a222d`, "hongkong manhole cover" by luispy                                                                                | Real scan, 2.4 million triangles. Not downloaded. A picture of it from above could be the manhole decal |
| Objaverse `c2ffad79`, "HKU University Street" by Winsum                                                                                 | Scan of 1.2 million triangles. Useful to compare with, not to ship                                      |

Licences are the ones recorded in Objaverse's metadata and Poly Haven's site-wide CC0. The Sketchfab pages were **not** opened. Before shipping, check on each page that the licence still stands and that the author made the model.

## Surfaces

Files come from `scripts/bake-surfaces.ts`: nine colour and normal pairs at 1024 pixels. Everything in this section is **[A]** unless marked. No new set was chosen, downloaded or compared.

- **Roughness is one number per surface [V]** (`PHOTOS` in `src/core/rendering/textures.ts`). Free improvement: put the roughness map into the blue channel of the normal picture, copy it to the colour's alpha in `surfaces()`, and work blue out again from red and green. No extra memory and no shader change.
- **Low and medium have no normal maps [V].** `paneTexture` bakes one fixed light into the colour. Multiply each set's ambient occlusion into the colour in the baker, so depth shows there too.
- Do not store data in the alpha of a WebP. `pixels()` reads through a 2D canvas, which multiplies colour by alpha.

| Surface                    | Now                                        | Seen in pictures                      | Plan                                                                                      |
| -------------------------- | ------------------------------------------ | ------------------------------------- | ----------------------------------------------------------------------------------------- |
| `asphalt`                  | ambientCG Asphalt015                       | Flat, dark, bluish                    | Coarser grain, plus decals. High darkens patches by noise, lite does not **[V]**          |
| `concrete`                 | `concrete_floor_worn_001`                  | Blank on walls and pier               | A cast or stained wall, plus leak decals                                                  |
| `stone`                    | `medieval_blocks_03`, contrast cut to 0.55 | Bluish white, noisy, not like granite | Coursed granite ashlar. Compare with photos of the Main Building                          |
| `walk`                     | `pavement_04`                              | Small dark bricks                     | Grey concrete pavers as in Hong Kong. Check photos                                        |
| `paver`, `brick`, `rubble` |                                            | Acceptable                            | Roughness and occlusion only                                                              |
| `grass`, `forest`          |                                            | Acceptable                            | Same                                                                                      |
| `tile`, `roof`             | Drawn in code                              | Not judged                            | Keep                                                                                      |
| Leaves                     | `foliageAtlas()`, drawn in code            | Cartoon                               | Lay out ambientCG LeafSet pictures in the baker. Same 1024x512 atlas, so no new triangles |

**Decals.** Today `decal` only reads the sign atlas, chosen by `aux.x` **[V]**. Add one 1024 atlas with cracks, a tar patch, an oil stain, round and square manholes, a drain grate, a long leak and rust. Look for them at ambientCG. Let the same material read either atlas by `aux.y`, so there is no extra draw call where road paint is already drawn. Lay them on roads with `painter().lay`, which bends over slopes. Manholes come first, because they are the most recognisable.

## Hitboxes

`src/world/colliders.ts` knows boxes and loose triangles only. `src/core/physics.ts` reads them twice, in `createPhysics` for Rapier and in `collisionMesh` for the walking map. A new shape has to be in both, or the map and the physics disagree.

| Thing                                  | File and line                | Wrong today                                                             | Needs                                              |
| -------------------------------------- | ---------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------- |
| Street lamp                            | `roads.ts` 476-503           | Not solid                                                               | Cylinder, radius about 0.12                        |
| Globe lamp                             | `campus.ts` 53               | Not solid                                                               | Cylinder                                           |
| Pier lamp, quay bollard                | `campus.ts` 537 onwards      | Not solid                                                               | Cylinder                                           |
| Learning commons posts, walkway posts  | `campus.ts` 279, 311 onwards | Not solid                                                               | Cylinders                                          |
| Bench                                  | `campus.ts` 383 onwards      | Not solid                                                               | One low box, one thin box for the back             |
| Round flyover pier                     | `roads.ts` 572               | 2 m box around a pier of radius 0.95 to 1.1                             | Cylinder                                           |
| Round pilotis                          | `arch.ts` 238                | 0.8 m box around radius 0.42                                            | Cylinder                                           |
| Big columns                            | `arch.ts` 88                 | Not solid. The portico of `hungHingYing` stands at ground level         | Cylinder for those in reach                        |
| Courtyard fountain                     | `main-building.ts` 96        | 2 m box                                                                 | Cylinder                                           |
| Pond water                             | `campus.ts` 344              | Box under an oval                                                       | Flat hull, or leave it: the stones stand around it |
| Boundary stone                         | `campus.ts` 492              | 0.8 m box around a tapering stone                                       | Convex hull                                        |
| Station entrance                       | `campus.ts` 429              | Solid box that does not match the glass: 4.2 deep at -0.4, drawn 5 deep | Match the glass                                    |
| Planters                               | `main-building.ts` 85        | Fits. Top is 6 cm above what is drawn at the rim                        | Leave                                              |
| Trunks of palms, banyans, street trees | `nature.ts` 150-207          | Not solid                                                               | Cylinders, see below                               |
| Road closure                           | `roads.ts` 590               | 6 m high invisible wall                                                 | Leave. It ends the map                             |

Plan: add `post(k, x, y, z, radius, height, soft)` and later `hull(points)`. In `collisionMesh`, draw a cylinder as an eight-sided prism.

Traps found while reading **[V]**:

- Thin posts should be `soft`, like railings, so the camera does not jump in behind each one. `castWorld` sees only `GROUP.world`. The price is that bullets pass through them.
- Wheels only touch `GROUP.world`, and the car body touches everything, so a soft post still stops a car.
- **Only the trees placed before the forest loop (line 208) may be solid.** The forest depends on the tier's `trees` value, so its trunks would give each tier another collision stamp, and the walking map has one.
- Physics is created after `buildWorld` (`src/game/game.ts` 187 and 190), so colliders added while planting trees are picked up in time.
- Lamps on roads without a pavement stand 0.15 m outside the carriageway. Check that buses and the runaway van clear them.

## Rounding the campus

No ready-made parts were found except the capital and the baluster, so these stay shapes made with three.js.

| Part                                | Where                    | Change                                                                                                                                                                         |
| ----------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cornice                             | `arch.ts` `cornice`, 141 | Four boxes. Sweep one moulded profile of about 8 points: about the same triangles                                                                                              |
| Column                              | `arch.ts` `column`, 88   | Use `ob-6e20df5c` for the capital, a turned base, and a shaft with a slight swell. Below about a third of full size keep today's parts, because there are very many small ones |
| Balustrade                          | `arch.ts` 77             | Rails with rounded edges, baluster from `ob-c74bd074`                                                                                                                          |
| Steps                               | `arch.ts` `steps`, 201   | A rounded front edge                                                                                                                                                           |
| Stair rail                          | same                     | Square bars. Use round tubes                                                                                                                                                   |
| Window frames                       | `arch.ts` `sash`, 106    | Bevel the sill only. There are hundreds                                                                                                                                        |
| Arch impost and keystone            | `arch.ts` `arcade`, 42   | Bevel                                                                                                                                                                          |
| Turret and dome                     | `arch.ts` `turret`, 154  | The octagon is right. The dome has 18 sides, raise it to 24                                                                                                                    |
| Planters                            | `main-building.ts` 83    | Rounded coping                                                                                                                                                                 |
| Boundary stone steps, battery walls | `campus.ts` 434 onwards  | Bevel. The gun pits are 22 straight pieces, so turn them into curved segments                                                                                                  |

Three's `RoundedBoxGeometry` works for single pieces, but costs about 100 triangles instead of 12 **[A]**. Do not use it for anything that repeats.

## How to build it

1. **`scripts/bake-props.ts`**, in the manner of `bake-car.ts`. A table with address, expected SHA-256, parts to keep, scale, colours and goal. Download with `upstream()` and stop if the hash differs. Weld, simplify with meshoptimizer, drop loose bits, and darken vertex colours by ambient occlusion with three-mesh-bvh, which is already installed. That gives the plain Hong Kong models some depth.
2. **Output**: `src/assets/props.json` in quantised form like `trees.json`, and `src/assets/props/*.webp`. Add the folder to `attachments` in `vite.config.ts` and the script to `assets` in `package.json`.
3. **Atlas**: sheets of 1024 pixels with four 512 tiles. The models above need about 17 to 20 tiles, so five sheets. The normal picture carries roughness in blue.
4. **`src/core/geometry/geometry-builder.ts`**: `add` must read an `aux` attribute if the shape has one, multiply its colours by the style's, and let the style set the size class. Without that, a lamp 9 m high counts as a building and is never hidden.
5. **`src/core/rendering/panes.ts`**: add the sheets as layers at the end, with alpha 0. Alpha means glass there.
6. **`lite-material-factory.ts`**: a surface name `gear` that goes into the `city` bucket. `describe` picks the layer.
7. **`standard-material-factory.ts`**: one `gear` material with two array textures. `aux` = layer, roughness, metalness, glow, where layer 0 means plain colour.
8. **`src/world/streets/furniture.ts`** (new): places the props by walking each road, as the lamps are placed today, and adds their colliders. Call it after `buildCity`, so it can keep away from `FOOTPRINTS`.
9. **`CREDITS.md`, `messages/yue-HK.json`, `messages/en-HK.json`**, then `bun run messages` and `bun run fonts`.
10. **Tests**: a unit test for the new shapes in `collisionMesh`, and a browser test that a player and a car stop at a lamp post and both pass close beside a round prop.

Merging instead of instancing is deliberate: one instanced mesh per prop would add a draw call per kind, and another for each shadow map. The cost is memory, so keep the total below about 250,000 vertices, 8 MB on lite **[A]**.

## Budgets

Measured on this branch with `GPU=fast bun run bench --page reports/base.html --tier medium`, 1688x780 **[V]**:

| Place   | Draw calls | Triangles | Most triangles allowed (+15%) |
| ------- | ---------- | --------- | ----------------------------- |
| Street  | 105        | 366,764   | 421,000                       |
| Campus  | 106        | 541,878   | 623,000                       |
| Battery | 142        | 528,897   | 608,000                       |
| Pier    | 98         | 359,389   | 413,000                       |

- Draw calls in a street: at most 10 more. `dist/index.html` is 60.3 MB **[V]**, at most 12 MB more.
- Graphics memory on low and medium: at most 40 MB more. Expected **[A]**: five sheets at 512 are 7 MB, vertices 8 MB, decal atlas 6 MB, so about 21 MB.
- File size, expected **[A]**: props 3 to 4 MB, decals and leaves 1 to 2 MB, all in base64.
- High only: five sheets at 1024 with normals are about 56 MB of graphics memory **[A]**.

## Order of work, best gain first

1. Colliders: cylinders, solid lamp posts, round piers and pilotis, and their tests. Small, and needs no asset. Rebuild the walking map after it.
2. The baker, the `gear` surface and the Hong Kong lamp, which is on every street.
3. Bin, hydrant, utility box, bus stop pole, traffic light, and the road closures.
4. Manhole, crack and leak decals.
5. Leaf picture and palms. They fill much of every campus view.
6. Asphalt, concrete, stone and pavement, with roughness for all.
7. Fountain, benches, picnic tables, containers, bollards, pond stones.
8. Cornice, columns, balusters, steps.
9. Traffic islands, post boxes, lifebuoys, extra clutter.

## Open questions

For the owner:

- May props show real marks, such as Hongkong Post? The CC-BY licence does not cover trademarks.
- Should traffic lights work? Static ones look wrong once somebody watches the traffic.
- The brief asked for yellow-and-black kerb railings and green-and-white street name plates. As far as I know, most railings are plain galvanised steel and most name plates are black on white **[A]**. No photograph was checked.

For whoever builds it:

- Heights marked **[A]** need a photograph.
- Railings, name plates and street clutter touch `city.ts` and `signs.ts`. Agree with the city agent first.
- Every number under "Goal" needs a look at the simplified model. Thin bars and lettering may break sooner.
- Not looked at: ambientCG, Kenney, Quaternius, Poly Pizza, OpenGameArt and the Khronos `TrafficCone`.

## Reading the pictures

`objaverse-1.jpg`, eight across: 03bd1398, 0be42ccf, 12e58bd1, 167f1459, 24bc514a, 3730e178, 46d91bc6, 5c26a86f / 64b0766f, 6e20df5c, 772f4be3, 7f276127, 952a9c25, ab3efdd2, ad1148ce, b340b5ac / b4bc4140, c5a8a572, c74bd074, dd5339b8, e40eda28, e5a058d5, eb32a8d3, f7b77449.

`objaverse-2.jpg`: 13255497, 133b0810, 6702630a, 832201ba, c444476e.

`polyhaven.jpg`, seven across, in alphabetical order: boulder, cannon, cardboard box, road barrier, fern, hydrant, island tree 1 / island tree 2, lifebuoy, trash can, street seating, wooden bench, planter 1, planter 2 / monobloc chair, power box, rocks, shrub, street lamp 1, street lamp 2, trash bag / utility box 1, utility box 2, manhole, crate 1, crate 2, picnic table.

## Files

All in `reports/downloads/props/props/downloads/`. "by" is CC-BY, version 4.0 on Sketchfab **[A]**. Objaverse files come from `https://huggingface.co/datasets/allenai/objaverse/resolve/main/` plus the path in `object-paths.json.gz`. The hash is of the `.glb`. Poly Haven files are the 1k glTF sets listed by `https://api.polyhaven.com/files/<name>`, and the hash is of all files of a folder joined in order of their path (see `table.py`).

| Folder                         | Title                                       | Author                        | Licence | Address                                                          | MB    | SHA-256                                                            |
| ------------------------------ | ------------------------------------------- | ----------------------------- | ------- | ---------------------------------------------------------------- | ----- | ------------------------------------------------------------------ |
| `ob-03bd1398`                  | Hong Kong Traffic Cone                      | businessyuen                  | by      | https://sketchfab.com/3d-models/03bd1398d4fb417dbd1119b8d2eba072 | 0.40  | `d296f495b0acd734b6603f5a8fc3313f65cdcc00bcfa9d73ca679a164bbeb07a` |
| `ob-0be42ccf`                  | Hong Kong Safe Island                       | businessyuen                  | by      | https://sketchfab.com/3d-models/0be42ccfa7f045d390be6cd09c1e8a63 | 0.53  | `d0507a1c5f6d6b5effedd67a7ff475a383e5838121d2caf44e550f72f29cce02` |
| `ob-12e58bd1`                  | Hong Kong grey Barrier                      | businessyuen                  | by      | https://sketchfab.com/3d-models/12e58bd1a3c24572b248cc70914347d7 | 0.90  | `3cab64be98451b44d988de96b906ffed572affa0d964170d10054484ca416266` |
| `ob-13255497`                  | Rubbish Bin                                 | businessyuen                  | by      | https://sketchfab.com/3d-models/13255497c58745ffa04f84608fa76ea3 | 0.25  | `e13410bf615421b57adba6aa5e30f765fbab1cb820351916fa75fe9900a8e772` |
| `ob-133b0810`                  | Freight shipping container - Orange         | Sousinho                      | by      | https://sketchfab.com/3d-models/133b0810d90d4d3992e1f8d67f439e03 | 9.15  | `f33f839a1aee39e064c10a6339ac32f1e2b5cad99ee500e00d659f9f4565124b` |
| `ob-167f1459`                  | Hong Kong Orange Rubbish Bin                | businessyuen                  | by      | https://sketchfab.com/3d-models/167f1459b78840db99fb0310f9cd6d70 | 3.12  | `ebd39bc7d3129ec60d2f773bb5ed5369499f8a15ab14a40a7ae2d1b6aaab7942` |
| `ob-24bc514a`                  | Realistic Palm Tree Model vol.1             | aliyeredon                    | by      | https://sketchfab.com/3d-models/24bc514ac5e04e56a97fcb9b555aa67d | 4.70  | `7f7b8160ef9138268ceb2f3e5b936a8461284148f213e3f4666f2002424a6c5e` |
| `ob-3730e178`                  | Ship's bollard                              | DOMNIN                        | by      | https://sketchfab.com/3d-models/3730e17805324c24bba2a58f87f0c984 | 2.76  | `7fe99c736f4ec898bb469daf090693609c36fb293149018504b0a5a6f8998f90` |
| `ob-46d91bc6`                  | Hong Kong green Post                        | businessyuen                  | by      | https://sketchfab.com/3d-models/46d91bc67c484c51a814859532664747 | 3.27  | `448b3a33259f7561acbc6f165da9777fc407c7807af620a9bd19bee6ecc562f5` |
| `ob-5c26a86f`                  | Shipping container                          | Evan                          | by      | https://sketchfab.com/3d-models/5c26a86ff20c4df689b5fbd760337845 | 2.30  | `5b6b3e8125f3a2b650b9a9f0742be777d307afd7a74fd0aca1406fcdeaeceef4` |
| `ob-64b0766f`                  | Hong Kong Street Light version2             | businessyuen                  | by      | https://sketchfab.com/3d-models/64b0766fbcec4bbbbf220077af11a0ff | 0.37  | `4814483ff036ef7c3da057eb892f618c0f683cb6418ca7c27852c2fb6c9c0033` |
| `ob-6702630a`                  | Hong Kong Barrier (horizontal)              | businessyuen                  | by      | https://sketchfab.com/3d-models/6702630a57ac428d9cd458806904df17 | 0.19  | `90b89c60735c223fafa7c6b03dca644eecfd36d5dabeca9ef85f2f763b93c07f` |
| `ob-6e20df5c`                  | Ionic Column SketchUp II                    | Laetitia Irata                | by      | https://sketchfab.com/3d-models/6e20df5cb27f49b88cc6c7a195981ed4 | 0.78  | `c680e65ec397a1408e890ca3df12457572cfa4ed12b34eed2fe2172cd60b3d3f` |
| `ob-772f4be3`                  | Classic Shipping Container (Free/Gameready) | Sebastian Webster             | by      | https://sketchfab.com/3d-models/772f4be391a245f699c54e6cf157c58d | 4.29  | `0abaf6cb53f31e9cba40ca3a84ce537101cbcc7ea8d8f3c0ccb9e2efc7136134` |
| `ob-7f276127`                  | Hong Kong Street Light                      | businessyuen                  | by      | https://sketchfab.com/3d-models/7f276127f1f0413ba1ebeca923797d31 | 0.24  | `dc97fc393cad31d312080afed5cbf91eef59cac3cd3110753497ff11e52ca481` |
| `ob-832201ba`                  | Hong Kong purple Post                       | businessyuen                  | by      | https://sketchfab.com/3d-models/832201ba7eef49b6bb47aaac6d4d0de5 | 0.23  | `f79afe828777dcc0f8a77a91aafe76ea98fe30185967cb18097ef72f295a849b` |
| `ob-952a9c25`                  | Medieval Fountain Empty (Free)              | wolfgar74                     | by      | https://sketchfab.com/3d-models/952a9c257db641229902c36abb97e8bc | 16.49 | `3f785640a2c916780c537159999d6cfe1351aa255cdf6762370768c9aff3fc82` |
| `ob-ab3efdd2`                  | Traffic Lights [Street Assets Vol. 02]      | Alt                           | by      | https://sketchfab.com/3d-models/ab3efdd259a54d4aba5f878eacbe3f20 | 4.29  | `108c17c9a07233a6ca7107c460b7834f18e58af21311a114101856a77b37905b` |
| `ob-ad1148ce`                  | Hong Kong Barrier (horizontal)              | businessyuen                  | by      | https://sketchfab.com/3d-models/ad1148ce41bf4b08937c3a08d0f5b3df | 0.24  | `730245e885859c3b4c9f96482f84766821ddc6dc52b296da484eb5c7d1b78e43` |
| `ob-b340b5ac`                  | Mooring Post                                | Jack M                        | by      | https://sketchfab.com/3d-models/b340b5acf4264169ac280f54bad24fe7 | 3.67  | `ea07ea8628c905c7e22031946a2a88ace745c3e13a5e8e47f795d2f095299829` |
| `ob-b4bc4140`                  | Hong Kong Grey Barrier (vertical)           | businessyuen                  | by      | https://sketchfab.com/3d-models/b4bc4140d81d47949ed8c1f5262288f0 | 0.31  | `6b79b8167665b96d538b8620d0282df04f1a9113a80bd2ed312c59f2e2ff5e13` |
| `ob-c444476e`                  | Rubbish Bin                                 | businessyuen                  | by      | https://sketchfab.com/3d-models/c444476e40164f9880ec6e9a4c4ad34b | 0.21  | `ece5d73663feae7fdac338b4e996911565b788df22d6d4ffcf5e4ac59f464aab` |
| `ob-c5a8a572`                  | Hong Kong Traffic Light                     | businessyuen                  | by      | https://sketchfab.com/3d-models/c5a8a5726a7c4cddb8b7060b475ac8cf | 1.38  | `17acf3a2a11b2b097ab605fff76d024ebd522d3d0bba8d1d2dd976186358d342` |
| `ob-c74bd074`                  | Baluster                                    | dukat.andrej                  | by      | https://sketchfab.com/3d-models/c74bd0740f2341138ce2801d6379934b | 6.11  | `f9b21e8dc1c9c263c28eeaa9b11e65f6e861443c54cea1f7cbd0e9990f1d8a4e` |
| `ob-dd5339b8`                  | Water Barrier                               | businessyuen                  | by      | https://sketchfab.com/3d-models/dd5339b837b54361be69069d53ac7506 | 0.29  | `4bbf0ef6d09211388156d24fb5a4e29b611b049dc931572599063990cfeea65b` |
| `ob-e40eda28`                  | Hong Kong Yellow Road Block                 | businessyuen                  | by      | https://sketchfab.com/3d-models/e40eda28f201473f9123688612d3d7d8 | 0.63  | `a2117972909d18578b4daa3a8ad09631d6d70c7ad471debfb93bd1ec99ee5d69` |
| `ob-e5a058d5`                  | Electrical Boxes                            | Outlier Spa                   | by      | https://sketchfab.com/3d-models/e5a058d5210448e5b2640cdb3fbcb163 | 4.24  | `21d9cdc3955e14f203e1cdfa28c8f3ecb6294a967341ec3e42a6b090c1174c74` |
| `ob-eb32a8d3`                  | Hong Kong Bus Stand Version1                | businessyuen                  | by      | https://sketchfab.com/3d-models/eb32a8d3b2d942a3b5529d46c4960e7b | 0.41  | `c24581e00de4cfc7632d33acf8890f4ce6f4e888a92a07e3df76834129763459` |
| `ob-f7b77449`                  | Hong Kong Hydrant                           | businessyuen                  | by      | https://sketchfab.com/3d-models/f7b77449fdef43c98828702a6673e6b0 | 10.69 | `003c09d5dbee3373d497f34519eea282bb191ba8ebc278903513cf4d6290af2d` |
| `ph-boulder_01`                | Boulder 01                                  | Rico Cilliers                 | CC0     | https://polyhaven.com/a/boulder_01                               | 5.77  | `10f2b8d09e9f613b0206aa616db7635e4b20c041c3f324346d8eb9eac178e0ad` |
| `ph-cannon_01`                 | Cannon 01                                   | Yann Kervran, James Ray Cock  | CC0     | https://polyhaven.com/a/cannon_01                                | 4.06  | `6cc22544c70a2085377978bde2b2730ce46cee7eb82b9f0e8cbb958c1aaa745e` |
| `ph-cardboard_box_01`          | Cardboard Box 01                            | Rahul Chaudhary               | CC0     | https://polyhaven.com/a/cardboard_box_01                         | 2.17  | `b01b436b20090dc9c27d14b0481e0496456c061b6d68d59926feb0d8b2211941` |
| `ph-concrete_road_barrier_02`  | Concrete Road Barrier 02                    | Amal Kumar                    | CC0     | https://polyhaven.com/a/concrete_road_barrier_02                 | 2.93  | `abc3723aaecede50d87a1c5297c550caa949b8df4455bceacc43ae571ebe0042` |
| `ph-fern_02`                   | Fern 02                                     | Rob Tuytel, Rico Cilliers     | CC0     | https://polyhaven.com/a/fern_02                                  | 1.15  | `b345b7e189d292517c999913784c81060e06b54fcf7254e67243a2bcc747fb0f` |
| `ph-fire_hydrant`              | Fire Hydrant                                | Gonçalo Felício               | CC0     | https://polyhaven.com/a/fire_hydrant                             | 5.52  | `da63fa860674dcd5a4310e0180b53de65b994a268593d535f5fa607f427ef404` |
| `ph-lifebuoy`                  | Lifebuoy                                    | Hank Kaamura                  | CC0     | https://polyhaven.com/a/lifebuoy                                 | 2.62  | `55f55a63db87fb65858eb4990deac24b2d6491bdf51aa1812d8b3bb0e97674b3` |
| `ph-metal_trash_can`           | Metal Trash Can                             | GurJas Studios                | CC0     | https://polyhaven.com/a/metal_trash_can                          | 4.99  | `2b197c761ab5e9a3eabb6806d77e713702a8552e189e44eb1ecdf20fa6316813` |
| `ph-modular_street_seating`    | Modular Street Seating                      | Stuart Attenborrow            | CC0     | https://polyhaven.com/a/modular_street_seating                   | 7.62  | `1dfed949ce431d789f715a03ec04d07ce8335ce8a51dfbddf4ac1a42b75c6083` |
| `ph-painted_wooden_bench`      | Painted Wooden Bench                        | Kirill Sannikov               | CC0     | https://polyhaven.com/a/painted_wooden_bench                     | 1.99  | `2c70a2a4780b100592ce20489f33321751216702932bdb00464b6209439b68e3` |
| `ph-planter_box_01`            | Planter Box 01                              | James Ray Cock                | CC0     | https://polyhaven.com/a/planter_box_01                           | 2.34  | `d9b026f226a39e29688d48b42769c080035fd8fccc4c8a9ff23083849f6ca892` |
| `ph-planter_box_02`            | Planter Box 02                              | James Ray Cock                | CC0     | https://polyhaven.com/a/planter_box_02                           | 2.47  | `d3cacd1e3c90a90e7a9a33dfb8329cae2eae6fe868b4885acb2f201bf4820ddb` |
| `ph-plastic_monobloc_chair_01` | Plastic Monobloc Chair 01                   | Kuutti Siitonen               | CC0     | https://polyhaven.com/a/plastic_monobloc_chair_01                | 1.95  | `561fc793b5073cd409ab90826ef13e5a60d53b54c56c9944ee9b7384847bcb1c` |
| `ph-power_box_01`              | Power Box 01                                | Rico Cilliers, Yann Kervran   | CC0     | https://polyhaven.com/a/power_box_01                             | 2.73  | `8c628cfc0ca5503300edb63de903b6d6e9044aba1ae6761fd4d5e3ec6d395a10` |
| `ph-rock_moss_set_01`          | Rock Moss Set 01                            | Kless Gyzen                   | CC0     | https://polyhaven.com/a/rock_moss_set_01                         | 1.94  | `7dadafa99dfa8afd6a3aa9363ea98b6af5d5950009fffa2558cc2057d974d4b5` |
| `ph-shrub_02`                  | Shrub 02                                    | Rico Cilliers                 | CC0     | https://polyhaven.com/a/shrub_02                                 | 1.97  | `b06b4423614f5892d5d50d81a0ee645d90dd531224b4f510ecaf9ece09aa4b9e` |
| `ph-street_lamp_01`            | Street Lamp 01                              | Josh Dean                     | CC0     | https://polyhaven.com/a/street_lamp_01                           | 2.17  | `e2e4cf95a9ca4ae828c5f6d1ccafebf78d63eb5a3ff8bf10db3edc63be25b349` |
| `ph-street_lamp_02`            | Street Lamp 02                              | Josh Dean                     | CC0     | https://polyhaven.com/a/street_lamp_02                           | 1.87  | `6ca9ace966f360f97ea29fc04b2cece73a3108b5759dcc367b9455fac3fa72c3` |
| `ph-trashbag`                  | Trashbag                                    | Benny Weimer                  | CC0     | https://polyhaven.com/a/trashbag                                 | 1.70  | `50b4d0dcd7f5e92f7424a60339798545b0a5b06fbe95b7433cb11d139d678120` |
| `ph-utility_box_01`            | Utility Box 01                              | James Ray Cock                | CC0     | https://polyhaven.com/a/utility_box_01                           | 1.98  | `5f317375050a65a325e66d887c9886f2c811e195bba1f28b911619ddfeb590fb` |
| `ph-utility_box_02`            | Utility Box 02                              | James Ray Cock                | CC0     | https://polyhaven.com/a/utility_box_02                           | 2.03  | `077a883456621c0544d0f7f04ab7ddba064fdb1b3007e5785f94ad6452f0044a` |
| `ph-water_manhole_cover`       | Water Manhole Cover                         | Raunox                        | CC0     | https://polyhaven.com/a/water_manhole_cover                      | 2.33  | `92067dae2cb481a1cabc714d1c3716ecf6d498095d10e5d175ba5cf7a2e9ff17` |
| `ph-wooden_crate_01`           | Wooden Crate 01                             | James Ray Cock                | CC0     | https://polyhaven.com/a/wooden_crate_01                          | 2.28  | `9371f12413e03492fb4d8c2bdcba45328bbcf74d8ddd055cc4788b3fc861c3e0` |
| `ph-wooden_crate_02`           | Wooden Crate 02                             | James Ray Cock, Jurita Burger | CC0     | https://polyhaven.com/a/wooden_crate_02                          | 2.24  | `259f0989b1be612f39d7ed739925eb26d2a17147c39d1c6ef30ee2e7fd7198d1` |
| `ph-wooden_picnic_table`       | Wooden Picnic Table                         | Ulan Cabanilla                | CC0     | https://polyhaven.com/a/wooden_picnic_table                      | 4.31  | `2db1b1da4bebf18880ba6ca45addd8176628afb2a78884cddabd83aa9eaf5689` |
