# Comparing the map with the real place

This folder is for whoever corrects the map later: positions, routes, terrain, the look of buildings, and buildings that are missing. Nothing here is loaded by the game.

[`map-task.md`](map-task.md) is a complete task for a coding agent that corrects the map, and `research/` holds the reports it builds on.

`places.json` lists each real place in the game, where it is, which code builds it, and photos, plans and maps of it. The files themselves are not in Git. A script downloads them.

```sh
bun run references                     # everything into references/files/, about 160 MB
bun run references --place main-library
bun run references --check             # only ask whether the addresses still answer
bun run build && bun run references --shots   # also a picture of the game at each place
```

Then read `references/files/index.json`. It joins every file with its place, its position in the game, the code that builds it and, with `--shots`, `game.jpg` from the same place.

## What is in places.json

| Part                                | Meaning                                                                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `map`                               | The conversion between the game and the real world, the points it comes from, and maps of the whole area               |
| `places`                            | Places the game has. `game` is its position there, and `from` is a spot to look at it. `source` is the file and symbol |
| `missing`                           | Notable real places inside the same area that the game does not have. The list is not complete                         |
| `used`                              | Whether the game was built from this reference. It needs `evidence`                                                    |
| `checked`                           | Somebody opened the file and it shows what `side` and `use` say                                                        |
| `download` is null                  | The site needs a choice on a page, or does not allow scripts. Open the page yourself                                   |
| `streetView` in the generated index | A link for a person to open. Do not download from it                                                                   |

The photos used when the map was first built were not written down. The code only says that the Main Building was "rebuilt from photographs". So `used` is false everywhere, and all references were found later, in December 2026.

Photos come from Wikimedia Commons at up to 1920 pixels, because Wikimedia blocks scripts that take many originals. If it still asks for a break, the script says so, and running it again later fetches the rest. If it refuses because of its robot policy, open the pages by hand, or let the owner decide whether to add a contact to the User-Agent in `scripts/lib/fetch.ts`, which that policy asks for. Remove `/thumb/` and the last part of the address for the original. Every photo has its own author and licence, so look at both before copying anything from one into the game. `CREDITS.md` lists what the game itself uses.

## The maps

- `openstreetmap.json`: roads, steps, tram, coast, and building outlines, many with `building:levels`.
- `government-buildings.geojson`: every building outline with `BaseHeight` and `TopHeight` in metres and `Storeys`. This is the best source for heights and for finding missing buildings.
- `historic-buildings.geojson`: historic buildings and their grades. The layer name in the address holds a date. If the address stops working, ask the same service for `GetCapabilities` and use the new name.
- `whole_hk_dtm_5m.zip`: ground height every 5 metres, without buildings, in the HK 1980 grid. It is one text file of 300 MB, rows from north to south, so read it line by line. `https://www.geodetic.gov.hk/transform/v2/?inSys=wgsgeog&outSys=hkgrid&lat=22.28405&long=114.137858` converts a point.

## Coordinates

The game is in metres, x to the east, z to the south (north is negative z), y up.

The game is a compressed cross-section and not a scale map. Buildings are about life size, but the distances between them are shorter, and by different amounts. No single conversion fits. `map` holds the best one made of a shift, a turn and one scale, by least squares over 15 points: 13 street corners, the Main Building and Pinewood Battery.

| Value             | Result                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------- |
| Origin (x 0, z 0) | 22.283674, 114.137219                                                                   |
| Scale             | 1.756 real metres for one metre in the game                                             |
| Turn              | The game's axes point 7.7 degrees clockwise of true east and south                      |
| Error             | 91 game metres RMS, from 35 (Western Street and Third Street) to 199 (Pinewood Battery) |

The error of each point is in `map.points`. Allowing a different scale in each direction brings the RMS error down to 52: about 1.3 real metres for one in the game from east to west, and about 1.7 from north to south.

`toGame` and `toReal` in `scripts/lib/references.ts` convert both ways, and `fit` finds the values again when points change. A unit test fails when the recorded values no longer match the points.

`expected` in the index is where a place would stand if the game followed the conversion. Use the difference from `game` to see what is out of order, such as a building on the wrong side of another. A difference below about 90 metres says little. For real distances, measure on the maps.

## How to compare

1. Run with `--shots`, and open the photos of one place next to its `game.jpg`. For another angle use `bun run shot --at x,y,z,heading`.
2. Compare what is countable first: floors, bays, towers, roof shape, colours, then what stands on each side.
3. For routes, compare the order of side streets and junctions with `openstreetmap.json`.
4. For terrain, compare height differences between two places, not absolute heights.
5. Decide with the owner whether the map should stay compressed. Missions, traffic and the walking map depend on today's positions.

## Differences noticed so far

Seen while collecting. None is fixed, and the list is not complete.

- Hung Hing Ying Building stands north of the Main Building, facing its entrance. The game has it to the east. Its dome is low and pale, not green on a tall drum.
- The Main Library is south of the Main Building. The game has it to the west.
- The Fung Ping Shan Building is east and slightly south of the Main Building, and its front is curved. The game has it to the north-east with a flat front.
- Loke Yew Hall is up a wide staircase. In the game its doors are on the ground floor.
- Pinewood Battery is south-west of the Main Building. The game has it to the south-east.
- Heights are compressed too. The ground is about 61 metres high at the Main Building and 309 at Pinewood Battery. The game has 55 and 162.
- The City Boundary stone stands beside Hatton Road below the battery, without a plinth. The game has it at the battery, for the story.
- Water Street goes uphill to Pok Fu Lam Road. In the game it stops at Queen's Road West. Third Street also goes on further west.
- Pokfield Road ends at Smithfield. In the game it runs down to the harbour.
- The upper part of Centre Street is steps with covered escalators. In the game it is a road.
- The elevated road above Connaught Road West is missing, and so are the tram depot tracks and the turn to Kennedy Town.
- HKU Station exit A is a tall terracotta lift tower with a bridge to the campus. In the game it is a small glass box.
- The station entrance in Sai Ying Pun has an HKU Station sign, and so has the one on the pier, where there is no station.
- Bonham Road and Pok Fu Lam Road are one road in the game, called Pok Fu Lam Road.

## Gaps

- No photo was found of `elliot-pumping-station`, so its `references` are empty.
- Only one photo each: `sai-ying-pun-station`, `boundary-stone`, `tt-tsui`, `kadoorie`, `eliot-may-halls`, `st-pauls-college`, `st-stephens-church`, `st-louis-school`, `chiu-sheung-school`, `kau-yan-church`, `western-police-station`.
- The blocks on the Haking Wong terrace are not matched to real buildings one by one.

## After changing the map

1. `bun run build && bun run navigation && bun run build`, because people walk on a baked map.
2. `bun run clipping`, `bun run crowd` and `bun run playthrough`.
3. Update `game`, `from` and `source` in `places.json`, and the points in `map`. The unit test prints the values it expects.
4. `bun run references --shots` for new pictures, then `bun run verify`.
