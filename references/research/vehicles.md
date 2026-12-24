# Real vehicle models and Hong Kong number plates

Research of 24 December 2026. Nothing is built, and nothing should be until the user approves. **[seen]** means I opened the file, read the metadata or looked at a render. **[assumed]** means nobody has tested it.

## Downloaded files

Not in Git. You have them only if you were given them:

| Path                                                                    | What                                                                                                                        |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `reports/downloads/vehicles/vehicle-models/<uid>/model.glb`             | The 13 downloaded models.                                                                                                   |
| `reports/downloads/vehicles/vehicle-models/catalogue.jsonl`             | 9,278 vehicle-like CC-BY and CC0 entries filtered from all of Objaverse 1.0: uid, name, author, licence, faces, description |
| `reports/downloads/vehicles/vt/m1.jpg`, `m2.jpg`, `z.jpg`               | Renders of all 13 from six sides, and some larger ones                                                                      |
| `reports/downloads/vehicles/vt/tex.jpg`                                 | Every texture in the five textured models                                                                                   |
| `reports/downloads/vehicles/vt/info.txt`, `info2.txt`                   | Nodes, materials, triangles and bounds                                                                                      |
| `reports/downloads/vehicles/vt/view.ts`, `info.ts`, `pal.ts`, `comp.ts` | Throwaway tools: render, inspect, list palette colours, list connected parts. Run with `bun` from the repo root             |

## Chosen models

Every one is CC BY 4.0, from the Objaverse mirror. The licence is in the catalogue and in the .glb itself **[seen]**. Original page: `https://sketchfab.com/3d-models/<uid>`. Download: `https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/<shard>/<uid>.glb`. No account needed.

| Kind             | Title, author                                                                        | uid                                | Shard   | Bytes      |
| ---------------- | ------------------------------------------------------------------------------------ | ---------------------------------- | ------- | ---------- |
| taxi             | Hong Kong Taxi, Goedude                                                              | `b4e5ecc01a6e41e9a383302e728c8535` | 000-106 | 38,641,880 |
| patrol           | Toyota Crown Super Deluxe Mild Hybrid, Thomas Roland Andrasfi (andrasfi1027)         | `6e357d856df44d98a615cac1d0c30b56` | 000-062 | 5,423,648  |
| sedan            | Kiri '86, Daniel Zhabotinsky                                                         | `5c17c582ef9549798f694b660feea42a` | 000-084 | 10,386,488 |
| hatch (new kind) | Ace '11, Daniel Zhabotinsky                                                          | `055ff8a21b8d4d279debca089e2fafcd` | 000-125 | 3,259,352  |
| lorry (new kind) | LCT 3000 '95, Daniel Zhabotinsky                                                     | `663a0953c038434a918cb85725c88ffa` | 000-119 | 7,157,788  |
| van              | Van (HiAce shape), businessyuen                                                      | `1252b9010ccb4e6db9521931919ed44e` | 000-129 | 249,064    |
| minibus          | Minibus, Hong Kong version, businessyuen                                             | `23b3d2c733764a6d9917bc46cc88c822` | 000-025 | 137,876    |
| bus              | Bus, Hong Kong version, businessyuen                                                 | `cc159e95590b49999c6e08793eb0a76a` | 000-078 | 357,660    |
| tram             | Low-Poly Tram, Libau Media (robinmikart)                                             | `adb5b3fc0d774e7d82060a319d5d9705` | 000-137 | 758,296    |
| scooter          | honda-smart-dio-z4-2006-1, Alexander Chen (AlexanderChen394)                         | `ef6060608fe04cacbf6d4c817f494d6c` | 000-109 | 1,033,128  |
| coupe            | Harbour GT, already in the game (`src/assets/car.json`, 5.4 MB, about 62k triangles) |                                    |         |            |

SHA-256, in the same order:

```
819ede28844658afbe52f0dd00294d4d71febee08406576a80a297ab125e0164  taxi
5b5d0be0d229b4a99de4420a83d12c88b7b65b11353233101c03b3ce2ba1f94a  patrol
27ca0bb14296ad01f52076c37d0b2b0174a934f2427f1032c56966c9f2395490  sedan
ee239312a0f7f51f6a78c5fa09f60188347e85bcafc2f1f3177a8422467ba48f  hatch
0a1cde10176f7e8e21b58c52a4dd7551c787472fe7f17c23b19aeb359a0f1005  lorry
eb4fdde270d5c9d7695ce0ed6f6b6d62de00ff0a44bb9b7f4fc1c173cad200f1  van
cecb5f0f6594e84d8d492c0c5409a41c52ae7f6cda797f64334133911f6fd269  minibus
6c5994694bc704788158e5ddc3f82887df90bd59dfdaefccaf7fcc8d272ff02f  bus
cd68f630f5dd9e3af0b3933b035ca331a1a00e122ce6de797b1b225b5ac7ea15  tram
93b088e4e980cc0f19a377cf54a41a6f9f8df2cd8a2e83fa3e0a0eef3f410ecb  scooter
```

### Triangles

"Kept" is after removing wheels, interiors, badges and plates. I added it up by hand from `info*.txt`, so treat it as within a few percent. The levels are the brief's: near at most 12k, middle about 3k, far under 600.

| Kind    | In file | Kept                                             | Near   | Reduction to near                  |
| ------- | ------- | ------------------------------------------------ | ------ | ---------------------------------- |
| taxi    | 592,180 | about 369,000                                    | 12,000 | about 31 times. The hardest one    |
| patrol  | 81,289  | about 40,000                                     | 12,000 | 3.3 times                          |
| sedan   | 21,815  | about 11,700                                     | 11,700 | none                               |
| hatch   | 10,101  | about 6,000                                      | 6,000  | none                               |
| lorry   | 18,998  | about 9,000                                      | 9,000  | none                               |
| van     | 4,002   | 2,626                                            | 2,626  | none, and no separate middle level |
| minibus | 3,540   | 2,532                                            | 2,532  | none, and no separate middle level |
| bus     | 6,094   | 3,782                                            | 3,782  | none                               |
| tram    | 16,186  | about 12,900, or about 20,000 with a second deck | 12,000 | 1.7 times                          |
| scooter | 22,326  | 17,680                                           | 12,000 | 1.5 times                          |

### Origin and what to remove

- **taxi**: the author calls it a work in progress with parts "pre named" and not yet textured **[seen]**. The body looks right: Crown Comfort shape, red with a white roof, roof sign, 的士 on the doors. But some _parts_ carry names from elsewhere: `supra_drift_rims`, `supra_disc.002`, `caliper.002`, and `ae_bottom`, whose texture is a complete underside sheet. The dashboard materials (`interior1`, `gauge_needle`, `bump_plastic`) look borrowed too. Keep only the shell (`redgloss`, `whitegloss`, `matte_colors*`, `grills`, `chrome.001`, `crome`, `glass*` except `glass.001`, `redlights`, `material_0`, `TAXI1` to `TAXI3`). Also drop `mirror`, which is the maker's oval badge front and back, `Material_2061`, a Japanese plate, and `TAXI4`, a gas sticker with the Toyota mark. That the shell is the author's own work is **[assumed]**.
- **patrol**: the description is by someone presenting their own model **[seen]**. Its lamp and dashboard textures are photographs, one with a dealer's caption ("BE FORWARD"), so their rights are unclear. **Use the shape and drop every texture.** Drop `Toyota_Logo` and `Material.001` (badges) and the plate. Repaint white with the blue and red stripes and light bar that `design()` already adds.
- **sedan, hatch, lorry**: original generic designs, with invented badges. Daniel Zhabotinsky writes "I unconditionally give you permission to use this model" on hatch and lorry, and "use the model as you see fit" on sedan **[seen]**. Drop nodes with `BADGES`, `Numberplates` and `INTERIOR`. Sedan and lorry share the `UCB_BOTTOM` and `krmlgtbdy85_headlights` textures, so one copy serves both.
- **van, minibus, bus**: from a small Hong Kong asset maker with dozens of matching models **[seen]**. Colours come from a 16x16 palette, so they become vertex colours without loss. They are simple: the shapes are right but the wheel arches are octagons, and the minibus is the plainest of the set.
- **tram**: nothing suspicious. No free Hong Kong tram exists (below), but this single-decker has the right rounded ends, so the plan is to narrow it to 2 m, paint it green and set a copy of the body from the window sills up on top as the upper deck. Whether that looks right is **[assumed]**. Drop `ground`, `Cube*` (rails) and reuse the trolley pole once.
- **scooter**: untextured. The description says "If you texture my model you can use it in your portfolio but send me a email" **[seen]**. The licence is still CC BY, and the sentence is about portfolios, but the user may want to email or pick another. The bodywork is one connected mesh, so seat, floor, lamps and paint must be told apart by position.

## Rejected

| Model                                                                                                  | Why                                                                                     |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| [2001 Toyota Crown Comfort S10](https://sketchfab.com/3d-models/none-3ef4527459f5406fb4599864800ab1fa) | From a Roblox model; the earlier research found rims from Grand Theft Auto V            |
| Taxi, businessyuen `8ded9c1a90eb40f387e05b2b6cc6de62`                                                  | Clean, but much coarser (3,400 faces). The fallback if the Goedude shell is not trusted |
| Van, businessyuen `e9d27b524edc4d999bc3317d4d6062eb` (downloaded)                                      | Boxier than the chosen van                                                              |
| Lowpoly Vintage Streetcar `0a5a267ffc814be49592cab5bdcf5d92` (downloaded)                              | San Francisco shape with a raised roof, which cannot carry a second deck                |
| Etalon A079 bus `a1a4bc64ec224ba18208829f36a8d47d` (downloaded)                                        | Ukrainian bus, 128k faces, lost its colours. Possible minibus alternative               |
| Toyota Hiace 1982 `bb0b919780374dc2b190af711e3201d7`                                                   | 191k faces, no materials, too old                                                       |
| Vino `2205f4e69bc64df3aab03c71ab9d7492`                                                                | Good retro scooter, but 130 MB and 19 textures                                          |
| Mercedes Sprinter 2006 `f69de1315bb049c8946d57f6006acd73`                                              | Marked CC BY, but the text says "not free of rights"                                    |
| Low Poly Double Decker, London buses, Isuzu Erga Mio                                                   | Wrong city, or a real operator's livery                                                 |
| David_Holiday's cars, Cities Skylines, NFS, Fallout, Nascar Heat and Hill Climb Racing entries         | Named after, or apparently from, commercial games                                       |
| Kenney, Quaternius, Poly Pizza packs                                                                   | `docs/decisions.md` already rejected these as toys. I did not search them again         |
| Hong Kong Tram by CG.Asura and by businessyuen                                                         | Paid. Not downloadable                                                                  |

Only on Sketchfab, which needs the user's own account. All CC BY by the public search, none opened:

- [Toyota Crown Comfort (Hong Kong taxi)](https://sketchfab.com/3d-models/none-a8f3ad22901643809ca72450ac3cc5f6), 54,146 faces. The author says made in Blender. Its plate font is for personal use only.
- [toyota coaster 2017](https://sketchfab.com/3d-models/none-b59e858adf6944ecba44bd4ce88acfa5), 14,050 faces. **The most useful upgrade**, for the minibus. Origin unstated.
- [Low Poly 2013 Toyota HiAce](https://sketchfab.com/3d-models/none-f83b4ed4d8534efb81def77b6c1b642d), 17,958 faces, for the van.
- [Hong Kong KMB Bus Game Ready](https://sketchfab.com/3d-models/none-1e0d21d8fb1d426c80f65e11c11abdd7), 81,913 faces. Origin unknown, operator livery.

For whoever does the streets: businessyuen also has CC-BY Hong Kong railings, post boxes, bins, traffic lights, street lights, a hydrant, a bus stop and a safety island, all in `catalogue.jsonl`.

## Number plates

**Form.** Two letters without I, O or Q, a space, then one to four digits without a leading zero. White in front, yellow behind, black characters. Police use `AM` and digits. Trams have a fleet number instead. A scooter has one yellow plate at the back, in two lines **[from memory: check against photographs]**. Letters and numbers are random. Any valid combination may exist on a real car, and there is no known set that surely does not.

**Font.** The real style is Charles Wright. The digital versions I know of are paid or for personal use **[from memory]**. Use **Barlow Semi Condensed Bold**, already in the game as `src/assets/fonts/barlow-700.woff2` under SIL OFL 1.1 with all Latin letters and digits, and stretch each character to the official proportions, 50 by 79 with a 14 stroke **[assumed to look close enough]**. No new asset and no new credit.

**Drawing.** One shared 1024x1024 sheet, vehicle pictures in the top three quarters and 64 plates of 128x32 in the bottom quarter, written with canvas 2D at start-up. The fonts are loaded before that point in `Game.create`. A `PlateBatch` beside `WheelInstancePool` holds two quads per vehicle in one dynamic geometry with the vehicle material, so all plates cost one draw. Vertex colour turns the same white cell yellow. The traffic limit is 12 to 32 cars by tier, so 64 plates avoid repeats.

**Test.** Pure function in `src/logic/plate.ts`; unit test that every kind gets the right form. `Vehicle.plate` as a string makes it testable in the browser.

## What to change

| File                                                                             | Change                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/bake-car.ts`                                                            | Becomes `bake-vehicles.ts`, one entry per model: address, SHA-256 to check, quarter turns, length, patterns for what to drop, which nodes are wheels, and a finish per material. Update `assets` in `package.json`                                 |
| `scripts/lib/`                                                                   | New packer: quantise (position 0.5 mm in Int16, normals Int8, colours Uint8, uv Uint16), weld, simplify three levels sharing one vertex buffer, write base64. About 27 bytes a vertex against 69 now                                               |
| `src/core/geometry/baked.ts`                                                     | Matching unpacker, with uv and three index lists                                                                                                                                                                                                   |
| `src/assets/vehicles.json`, `src/assets/vehicles/skins.webp`                     | Generated. Replace `car.json`. Add the folder to `attachments` in `vite.config.ts`                                                                                                                                                                 |
| `src/actors/vehicles/vehicle-model-factory.ts`                                   | Delete `car`, `coach`, `hull`, `scooter` and their specs. Keep mass, power, grip, names and seats, the police stripes and light bar, and the delivery box. Add `hatch` and `lorry`                                                                 |
| `src/world/material-factory/*`                                                   | `body` optionally multiplies by the sheet. A white patch serves plain paint. Wheels, guns and hands keep the plain one. New lamp code 5 means "spray this in the car's own colour", a per-object uniform in the way `reachOf` works in `detail.ts` |
| `src/game/game.ts`                                                               | Pass that material to `VehicleRegistry`                                                                                                                                                                                                            |
| `src/actors/vehicles/vehicle-registry.ts`                                        | Near to 40 m, middle to 100 m, then far. Give out plates and paint                                                                                                                                                                                 |
| `src/actors/vehicles/vehicle.ts`                                                 | Collision from a convex hull of about 26 baked points, clamped to the body width so mirrors do not catch and raised to `CLEARANCE` so kerbs do not. Scooter keeps its box                                                                          |
| `src/actors/vehicles/traffic.ts`                                                 | Add hatch and lorry to `MIX`. Keep lorries off the narrow streets, like buses                                                                                                                                                                      |
| `tests/unit/lod.test.ts`, `vehicle.test.ts`                                      | The middle level should meet today's limits (2 cm, 8 degrees). The far level is new and needs its own limit, since one pixel at 100 m is about 10 cm. Do not loosen the old limit                                                                  |
| `CREDITS.md`, `messages/yue-HK.json`, `messages/en-HK.json`, `docs/decisions.md` | Credits for seven authors, and correct the paragraph that says ready-made cars were left out                                                                                                                                                       |

**Traps**

- Fronts point to +Z in the game. Goedude, Andrasfi and businessyuen files already do. Sedan and hatch face -X with Y going down to negative values; the lorry faces +X; the scooter faces -X.
- Take wheel centres and radii from the bounds of the removed wheel nodes. Keep the game's own wheels, which are rounder than most of these. The bus has three axles, so six wheels: `attachWheels` and `drive` should cope, but suspension will be stiffer **[assumed]**. Two wheels means "scooter" in `vehicle.ts`.
- With interiors gone, light shows through the wheel arches. Put a dark box inside the body. Glass becomes opaque and dark, as now.
- The rider's pose in `person.ts` (`RIDING`) is fixed to the old scooter: bar at 1.08 m, floor at 0.38 m, seat at z -0.36. At 1.88 m long the new one has its bars near 1.05 m and a wheelbase of 1.31 m **[calculated, not tried]**. `src/actors/people` was off limits, so fit the scooter to the pose.
- `texture ... BOTTOM` coordinates may run outside 0 to 1. Not checked.

## Budgets

- Page size: at most 12 MB more. Estimate for ten models about 1.5 to 2 MB plus 0.2 MB of pictures. Baking the Harbour GT the same way would save about 4 MB, so the page could shrink **[estimate]**.
- Draw calls: at most 10 more in a street. The plan adds one for plates.
- Textures: 512x512 a vehicle. The plan uses one shared 1024x1024 sheet.
- No before-and-after measurements exist yet.

## Order of work

1. Packer, unpacker and bake script with sedan and minibus only. Look at both.
2. The other models, tram last. Levels of detail and `lod.test.ts`.
3. Vehicle material with the sheet, then paint colours.
4. Plates and their test.
5. Collision hulls, then scooter fit. `bunx playwright test vehicles`.
6. Hatch and lorry in traffic.
7. Credits, messages, fonts, docs.
8. Pictures near, middle and far, by day and night, both tiers, 1280x720 and 844x390. `bun run check`, `GPU=fast bun run clipping`, `bench` against `main`.

## Questions for the user

1. Is the taxi shell acceptable, given borrowed-looking parts that we would remove? Otherwise the coarser businessyuen taxi.
2. Is a tram made from two copies of a real single-decker model acceptable, or keep the present one?
3. Will you download the Coaster (and perhaps the HiAce) with your own Sketchfab account? The minibus gains most.
4. May the Harbour GT drop from 62k to 12k triangles up close?
5. Use the scooter as licensed, or write to its author first?

## Not verified

Nothing has been seen inside the game. I did not compare with photographs side by side, run any test, or search OpenGameArt, Wikimedia, Thingiverse or Objaverse-XL for a tram.
