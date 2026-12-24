# Make the map of Dragon Tiger Hill match the real place

## Goal

Dragon Tiger Hill 龍虎山 is a private, non-commercial browser game set around the University of Hong Kong, Sai Ying Pun and Shek Tong Tsui. Its players live there. Make the map recognisable to them: places on the right side of each other, streets in the right order, real shops on the streets, and vehicles, street furniture and surfaces that look like Hong Kong. Then open one pull request to `eric15342335/dragon-tiger-hill`.

I want the finished result, not a plan or a first version. Work through all six stages below, run the game, look at it, and fix what is wrong. The local builds, tests and scripts have no production access, so run them, fix what your change broke, and run them again without asking. Split the work among agents where it helps, but never let two of them edit the same file or run heavy browser jobs at once.

## What is prepared

`AGENTS.md` has the commands, the hard rules and the generated files you must not edit by hand. The rest:

- `references/README.md`: how the game's coordinates relate to the real world, how to compare, and known differences. Start here for stage 1.
- `references/places.json`: 36 places in the game and 26 missing ones, with positions, source code locations and photo addresses.
- `bun run references`: downloads the photos, building outlines with heights, OpenStreetMap data and the terrain model to `references/files/`, about 160 MB. `bun run build && bun run references --shots` adds a picture of the game from each place.
- `references/research/shops.md`, with 412 real shops in `shops/shops.json` and an art direction in `shops/gemini-direction.md`.
- `references/research/props.md`: street furniture, surfaces, colliders and campus details.
- `references/research/vehicles.md`: vehicle models and number plates.
- `references/research/realism.md`: lighting.
- `reports/downloads/`: the models that the props and vehicles reports chose, if you were given them. If not, download them from the addresses in the reports. Check every file against its SHA-256 either way.

The reports were written on 24 December 2026 at commit `f0ff917`. Line numbers have moved since. They mark claims as verified [V] or assumed [A]. Treat them as evidence, not orders: check assumptions before you rely on them, and where a photo, a map or the code disagrees with a report, follow the better evidence and say so in the pull request.

## Decisions already made

These settle the open questions in the reports.

- The map stays compressed, and buildings stay about life size. Correct order, side, orientation, connections and relative height. Do not rescale the map to real distances.
- The five chapters must stay playable. When a place moves, move its mission targets, spawns, routes and dialogue directions with it. The City Boundary stone stays at the battery, because the story needs it.
- Shops: only shops whose real street is in the game, on that street and in their real order. Skip shops on streets the game does not have, the two vulgar names, and dried-seafood shops that OpenStreetMap lacks. Correct obvious typing errors in names. Bays without a real shop get a plain shutter.
- No real shop, brand or person may take part in a crime, a gang or drugs, or stand beside a mission place. Shops in the story keep invented names, such as 永發冰室. Keep the 港大影印 sign.
- Assets: CC0, public domain or CC BY only. No CC BY-SA, no non-commercial licence, nothing taken from another game, nothing whose origin looks doubtful. Open each model's source page before shipping it. Write a brand's name in type unless its logo file is public domain.
- Do not download from Kenney's site, Street View or any site that refuses automated access. Do not sign in anywhere or create an account.
- Taxi: use the simple one by businessyuen, unless you can confirm that the shell of the detailed one is its author's own work.
- Tram: two decks made from the single-decker are fine if it looks like a Hong Kong tram. Otherwise keep the present one.
- The Harbour GT may drop to 12,000 triangles up close. The scooter may be used under its licence.
- Traffic lights are decoration only if traffic visibly ignoring them does not look wrong. Otherwise leave them out.
- Leave out the Hongkong Post mark.

## Stages

Do them in this order, because later ones depend on where things stand. Commit each stage in small commits, one concern each.

1. **Geography.** Fix the differences listed in `references/README.md`, then look for others: compare every place with its photos, the building outlines and the street data. Add the missing places that a local would notice from the streets and paths a player can reach. Add a repeatable check that finds places on the wrong side of each other and side streets in the wrong order, and record its result before you change anything.
2. **Solid things.** Colliders for lamp posts, columns, round piers and the other items in the props report. Fix the ledges near Water Street, up to 1.8 m at (187, -66), and the Centennial Campus glass wall, which is drawn for 128 m but solid for 60.
3. **Shops.** Real names, signs, window contents and closing hours. Replace the wording that says shops are invented, everywhere the shops report lists it.
4. **Street furniture, surfaces and campus details.**
5. **Vehicles and number plates.**
6. **Light.** Bake how buildings block street lamps and sky light, as the realism report describes.

## Limits

- Compare with the starting commit in the same browser on the same computer. Median frame time may be at most 10% worse on Medium and High.
- In total: at most 30 MB more page size, 60 MB more graphics memory on Low and Medium, 20 more draw calls in a street view, and 15% more triangles. If everything does not fit, keep what a player sees from the street and cut the rest.
- Keep every existing feature, both renderers (lite and standard), and both WebGPU and WebGL 2.
- Asset steps must be scripts that anyone can run again, with addresses and hashes, like the existing `scripts/bake-*.ts`.
- Update `CREDITS.md`, the credits text in both languages, `references/places.json` and any document your change makes wrong. OpenStreetMap needs its ODbL credit.

## How to know it is done

- For each place you touched, look at the real photo and a new picture of the game from the same direction. Compare floors, bays, roof shape, colours and what stands on each side. Fix it and look again until a local would name the place without a caption.
- Walk and ride every changed street at 13:00 and 21:00, on Medium and High, at 1280x720 and 844x390. Look for floating, sinking, overlapping, flickering or unreadable things.
- Your geography check passes, or names each remaining difference with its reason.
- Rebuild the walking map. Then `bun run verify`, `clipping`, `crowd`, `poses` and `playthrough` pass, with a new regression test for each rule you added. Run the browser tests once without `GPU=fast`.
- No threshold lowered, test skipped, check disabled or type cast through `unknown` to get there.

If an approach blocks you, change the approach within this scope and continue. If one item cannot be done, finish everything else and explain it in the pull request. Ask only before delivering something different from what is described here.

Keep a log in `reports/map-log.md`: check results, what changed, decisions with reasons, what is next. Read it again after your context is compacted.

## Pull request

Work on a branch of a fork, based on the latest `main`. Sign the commits if a signing key is set up, use conventional commit messages, and make no merge commits. Do not push to `main`, merge, tag or release.

Write the description for the owner, who knows the game but has not followed your work. Include what a player will notice, before and after pictures of the ten places that changed most, the measurements against the limits, new assets with licences, and what is left out and why. Then watch the checks and fix failures your change caused. You are finished when the pull request is open and its checks pass, or are waiting only for the owner's approval to run.
