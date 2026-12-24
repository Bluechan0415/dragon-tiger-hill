# Real shops: research for a later build

24 December 2026, on `main` at `f0ff917`. Nothing is built. **V** = verified, **A** = assumed or only read from metadata.

Data is in `shops/`:

| File                                   | What                                                                                                                                                             |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overpass-query.txt`, `osm-raw.json`   | The query and its answer (439 elements, ODbL). Sent as POST field `data` to `https://overpass-api.de/api/interpreter`, box 22.2795,114.1295,22.2905,114.1455 (V) |
| `shops.json`                           | 412 named shops: OSM id, zh, en, brand, type, category, lat, lon, street, game road, x, z, level, opening hours                                                  |
| `shops-by-street.md`                   | The same as one table per game road                                                                                                                              |
| `gemini-direction.md`                  | Gemini Neon high: art direction, all sign colours                                                                                                                |
| `logo-search.json`                     | Commons logo search                                                                                                                                              |
| `candidates.json`, `first-search.json` | CC0 and public-domain photo candidates with author, licence and address                                                                                          |
| `photo-search.ts.txt`                  | The photo search script                                                                                                                                          |

No "before" pictures are kept. Compare these six spots on medium and high, at 13:00 and 21:00: `60,12.4,-187,1.57;-100,12.4,-189,1.57;200,4.8,-243,1.57;-150,4.8,-257,-1.57;150,8,-220,3.14;250,40,-86,-1.57`. No 844x390 picture was taken.

## The shops

412 kept (V). 27 left out: unnamed, cash machines, malls, hospitals, post offices, betting shops, laboratory, vaccination and rehabilitation centres.

| Game road                    | Shops | Of these, by street address |
| ---------------------------- | ----- | --------------------------- |
| QRW Queen's Road West        | 154   | 85                          |
| DVR Des Voeux Road West      | 78    | 67                          |
| PKF Pokfield Road            | 53    | 0                           |
| PFL Pok Fu Lam / Bonham Road | 44    | 20                          |
| CEN Centre Street            | 21    | 8                           |
| THI Third Street             | 14    | 12                          |
| WES Western Street           | 13    | 8                           |
| UD University Drive          | 11    | 0                           |
| CRW Connaught Road West      | 10    | 9                           |
| WAT Water Street             | 7     | 2                           |
| EGD East Gate                | 4     | 0                           |
| HIL Hill Road                | 3     | 3                           |

- The rest went to the nearest game road, because their street (Belcher's, High, First, Second Street and others) is not in the game or is not tagged. `roadFrom` says which. All 53 on PKF are such guesses, mostly from Belcher's Street and Kennedy Town.
- UD and EGD shops are mostly on campus. Leave them out, or place them on campus.
- `x`, `z` = `toGame` plus a correction from the 15 survey points, weighted by inverse square distance. Positions were not checked against the map (A).
- Categories come from the OSM type plus name patterns (A). 51 are `general` (`shop=yes`) and need a sensible window.
- Only 59 have opening hours. Use a closing hour per category otherwise.
- `level` marks upstairs and basement shops: give those a hanging sign, not a front.
- OSM shows only three Chinese-medicine or tea shops and **no dried-seafood shop** (`shop=seafood` would have matched the query). The real street is known for them and Commons has photos, so ask the owner before adding any.
- Names are as in OSM, including typing errors (`Siu Hinf`), simplified characters (`华润万家`) and two vulgar names (`楚撚記大排檔`, `火鍋撚`).

## Logos

The search is inconclusive: most brands returned nothing, even 7-Eleven, so an empty result does not mean there is no free file. Licences are from metadata; no file was opened (A).

| Brand     | File on Commons                    | Licence                                                |
| --------- | ---------------------------------- | ------------------------------------------------------ |
| Mannings  | `File:Mannings logo 2013.svg`      | Public domain                                          |
| Yoshinoya | `File:Yoshinoya Logo.svg`          | Public domain                                          |
| Pizza Hut | `File:Pizza Hut logo.svg`          | Public domain                                          |
| ICBC      | `File:ICBC China logo.svg`         | Public domain                                          |
| Centaline | `File:Centaline Property logo.png` | CC BY-SA 4.0; check that the uploader could license it |

Page addresses and authors are in `logo-search.json`. Until more are found, set names in type with the colours in Gemini's section 3. Those hex values are Gemini's, unchecked.

## Contents and sources

Plan: one 512x512 card per category, one-point perspective, replacing the 9 painted shop looks. High finds the point by ray against a room box; low and medium show it flat.

| Category                                                    | In the card                                                                 |
| ----------------------------------------------------------- | --------------------------------------------------------------------------- |
| convenience                                                 | Glowing fridges behind, snack rows, white counter                           |
| supermarket                                                 | Aisles into the distance, price tags, crates in front                       |
| pharmacy                                                    | White shelves packed with small boxes, glass counter                        |
| chinese-medicine                                            | Dark drawers, glass jars of dried goods, warm light                         |
| roast-meat                                                  | Hanging meats under red-amber lamps, chopping block                         |
| cha-chaan-teng, restaurant                                  | Green and cream tiles, wall menus, round tables, stools                     |
| fast-food                                                   | Menu strip, steel counter, booths                                           |
| coffee                                                      | Dark wood, pendant lamps, counter                                           |
| bakery                                                      | Trays of golden buns, white tiles                                           |
| bank                                                        | Pale stone, teller screens, cash machine                                    |
| estate-agent                                                | Grid of listing sheets over most of the glass, desks                        |
| clinic                                                      | Frosted lower half, reception desk                                          |
| hair, clothes, electronics, stationer, pet, laundry, garage | Mirrors and chairs; rails; screens; racks; tanks; machines; tools and tyres |

| Source                                                                                     | Licence                       | State                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------ | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wikimedia Commons "HK … R12S/N13P" photo series, many from Sai Ying Pun and Shek Tong Tsui | CC0 (older ones are CC BY-SA) | V: found. Includes Tang's Roast (唐順興), Queen's Road West. Sheets for conv, conv2, pharm2, tcm, cct, cct2, fast, agent2, roast, clothes, pet. The other searches returned none. Check for recognisable people                                                                                     |
| Poly Haven, `https://api.polyhaven.com/assets?t=models`, 522 models                        | CC0                           | V: list read. Useful: CashRegister_01, steel_frame_shelves_01 to 03, wooden_display_shelves_01, chinese_cabinet, chinese_stool, round_wooden_table_01, metal_stool_01, croissant, cardboard_box_01, plastic_crate_01, wicker_basket_01, tool_cart, old_tyre, BarberShopChair_01, rollershutter_door |
| Google Scanned Objects, `https://fuel.gazebosim.org/1.0/GoogleResearch/models`             | CC BY 4.0                     | V: list answers. For packets on shelves                                                                                                                                                                                                                                                             |
| Khronos CommercialRefrigerator                                                             | Not read                      | Check the licence                                                                                                                                                                                                                                                                                   |
| Kenney Mini Market, Food Kit, Furniture Kit                                                | CC0 (A)                       | See below                                                                                                                                                                                                                                                                                           |

No model or asset file was downloaded, so there are no sizes or SHA-256 values.

**Kenney:** the owner said not to drop it and that downloads may name them. `kenney.nl/robots.txt` disallows AI agents by name (including ClaudeBot and Claude-User), so I did not fetch the zips there. Either the owner clicks download, or use a GitHub copy: `EthannYakabuski/corner-market-rush`, `assets/kenney/market/*.glb` (V: `shelf-end` and `freezers-standing` are listed; contents and licence file not opened).

**Wikimedia:** `scripts/lib/fetch.ts` already names the repository in its User-Agent, and the owner agrees.

## Gemini's direction

Order: 1 bay shell, 2 night brightness cap and the top 8 cards, 3 chain signs and six palettes for independents, 4 staggered shutters, 5 other cards and props, 6 awnings, hanging signs, lights. Bay: piers 0.35 to 0.5 m wide, stall riser 0.45 to 0.75 m, doorway 1 to 1.8 m wide and recessed 0.25 to 0.65 m, shutter box at 2.95 to 3.35 m, sign at 3.35 to 4.45 m. Five front types: glass box, stone wall, open shophouse, frosted portal, garage. Independents: at least 40% white, cream or charcoal grounds.

Deviations I would make: recess only on flat stretches; plain shutters without a name for bays beyond the real shops.

## Files to change

| File                                          | Change                                                                                                                                                                                         |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/bake-shops.ts` (new), `package.json` | Query, clean, categorise, write `src/assets/shops.json`; render or crop the cards to `src/assets/shops/*.webp`. List that folder where `attachments()` is called                               |
| `src/logic/shops.ts` (new)                    | Pure function that matches shops to bays: same road first, then nearest; closing hours                                                                                                         |
| `src/world/buildings/city.ts`                 | `shopfront`: draw after all bays are known. **Keep the number and order of `r` calls**, or the whole city changes. Bay shell; category in the free `aux.w` of `fac`                            |
| `src/world/buildings/signs.ts`                | Real names. The 2048 atlas has room for about 30 full-colour signs. For the rest: one 2048² RGBA texture with 64 signs of 512x128 in each channel (256 in all, about 22 MB), colours by vertex |
| `src/core/rendering/panes.ts`                 | Cards in place of the painted shop looks                                                                                                                                                       |
| Both material factories                       | `trade`/`room` (standard) and the `shop` branch of `city` (lite): pick by category, shutter after hours, cap brightness at night                                                               |
| `src/world/world.ts`                          | Hand `sky.minutes` to a new shared uniform for the shutters                                                                                                                                    |
| `put` in `city.ts`                            | Ground-floor collider set back, plus piers and window boxes, only where the pavement is level (`climb` near 0). Then rebuild navigation                                                        |
| `tests/unit/` (new test)                      | Every placed shop has a name and category; no story place carries a real brand                                                                                                                 |

## Wording to change

| Place                                            | Now                                                                  | Proposed                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md` line 74                              | "Every person, shop and event in it is made up."                     | "The people, gangs and events in it are made up. The shops on the streets are real, placed from OpenStreetMap, and none of them has any part in the story, sponsors the game or is connected with it. Names and marks belong to their owners."                                                                                                                                                        |
| `AGENTS.md` line 40                              | "Places are real; people, shops, crimes and gangs are invented."     | "Places and shops are real; people, crimes and gangs are invented. No real shop may be the scene of, or a party to, a crime, gang or drug: shops the story uses keep invented names." Keep the rest of the line                                                                                                                                                                                       |
| `messages/yue-HK.json` line 246, `credits_about` | "…當中人物、店舖及情節純屬虛構。"                                    | "呢個係個人非商業作品，同香港大學冇關係。故事靈感嚟自近年本港大麻案新聞，人物、幫派同情節全部都係虛構。街上面嘅舖頭係真嘅，但同故事同埋呢隻遊戲都冇關係，亦冇贊助；名稱同商標屬於各自嘅擁有人。舖頭資料：© OpenStreetMap 貢獻者。"                                                                                                                                                                    |
| `messages/en-HK.json` line 246, `credits_about`  | "…all characters, shops, and events are fictional."                  | "This is a personal, non-commercial project with no connection to the University of Hong Kong. The story was inspired by recent local cannabis cases, and its people, gangs and events are all made up. The shops on the streets are real, but have nothing to do with the story or the game and do not sponsor it. Names and marks belong to their owners. Shop data: © OpenStreetMap contributors." |
| `src/world/buildings/signs.ts` line 1            | "All businesses are invented."                                       | Say that names come from `shops.json` and story shops are invented                                                                                                                                                                                                                                                                                                                                    |
| `src/game/story.ts` line 2                       | "Every person, business and crime is invented; the places are real." | "Every person and crime, and every business in the story, is invented; the places and the other shops are real."                                                                                                                                                                                                                                                                                      |
| `CREDITS.md`                                     | No row                                                               | OpenStreetMap contributors, ODbL 1.0; a row per asset; the line about marks. "Everything else was made for this game: … signs" also needs a change                                                                                                                                                                                                                                                    |

Then `bun run messages` and `bun run fonts`. The font script reads only `src/**/*.{ts,tsx,css}` and `messages/*.json`, so it must also read `shops.json`.

## Names that stay invented

- 永發冰室 WING FAT CAFE, the story's café (`CAFE` in `city.ts`, target `cafe`, chapter 1 start). V.
- The other story targets are campus places, the pier, the yard, the farm, the battery and vehicles, not shops (V, from `TARGETS`). The dialogue was only searched for words like shop and café, not read through.
- 港大影印 THESIS BINDING: left as it is, as briefed. It is a sign in the general list, so removing the invented signs would also remove it unless it is kept on purpose.
- Keep real shops off the bays beside mission places.

## Budgets

Limits: page +10 MB, low/medium graphics memory +25 MB, +10 draw calls a street.

Before (V, medium, RTX 5060, 1688x780): page 60,317,414 bytes; street 105 draws, 366,764 triangles, 267 MB; campus 106 draws, 267 MB; pier 102 draws, 268 MB.

Estimate (A): sign texture 22 MB; a 512 layer with mips about 1.4 MB, so 16 cards for 9 old looks adds about 10 MB. **Together 32 MB, over the limit**, so use fewer cards, 384-pixel signs, or fewer names.

## Order of work

1. Bake script, data, matching function, test. 2. Names and colours on signs, wording, credits. 3. Cards. 4. Night brightness and shutters. 5. Bay shell with colliders, navigation. 6. Props, awnings. Steps 1 and 2 already replace the fake names.

## Open questions for the owner

1. Dried-seafood shops missing from OSM: add from dated Commons photos, or leave out?
2. Shops from Belcher's and High Street on other roads, or only shops from modelled streets?
3. Are the two vulgar shop names fine on signs?
4. CC BY-SA photos and logos: allowed beside AGPL-3.0, or CC0 and CC BY only?
5. Kenney: will you download the zips, or is a GitHub copy fine?

## Skipped for later

- Bay count: decides how many shops fit and the sign texture size. Start: count sign quads at y 3.35 while `buildCity` runs; it needs a fake canvas because `lightmap.ts` draws at import.
- Looking at the candidate photos: decides photo or rendered model per category. Start: `candidates.json`. The contact sheets were all the same picture because of a bug, so nobody has seen the photos yet.
- Photos for supermarket, coffee, bakery, bank, dried seafood, hair, garage, laundry, hardware: their last search was empty. Start: simpler words in `photo-search.ts.txt`; `first-search.json` lists CC0 dried-seafood, laundry and hardware photos.
- Logos of the other chains: real marks sell the street. Start: each brand's Commons category instead of text search.
- Brand colours: Gemini's are unchecked. Start: Commons shop photos.
- Asset downloads with size, licence and SHA-256: needed for `CREDITS.md`. Start: the source table.
- Reading all dialogue for shops: no real shop may touch a crime. Start: `messages/en-HK.json`, keys `m1` to `m5`.
- Pictures at 844x390 and comparison with reference photographs: required evidence. Start: `scripts/tour.ts` with the six spots.
- All building, tests, clipping and navigation: not started.
