# Rebuild the map of Dragon Tiger Hill so that a local recognises it

Dragon Tiger Hill 龍虎山 is a browser game set around the University of Hong Kong (HKU), Sai Ying Pun and Shek Tong Tsui. Its players live and study there. Today they recognise a few landmarks and miss most of the rest: well under half of the real buildings are there, many stand in the wrong place, and some do not look like themselves.

You are rebuilding it. This is a large job, meant to take many sessions and many agents. Keep going until the section "When it is finished" is true. Do not stop at a plan, a first version, or a summary of what is left.

## The five jobs, in order of importance

### 1. Put everything in the right place

Start here, because everything else stands on it.

Get the **relative** layout right first: which building is next to which, on which side of which street, how far apart they are compared with everything else, how streets join, and how the ground rises. Real distances may stay compressed by one common factor. What must go is the uneven compression, where one block is squeezed and the next is not. `references/README.md` explains the present conversion. It is off by 65.7 game metres on average (RMS over 15 points), and up to 101 at the Main Building. Its advice to preserve the compressed scale is replaced by this file.

Moving towards **life size** is the next goal. Begin it only after the relative layout is finished and merged into your own line of work, and only as far as walking and driving across the map stays fun.

Work from data, not from memory or by eye:

- Take the building outlines with heights and the streets from the sources below, convert them with one projection, and compare them with what the game has.
- Write a check that answers "which real buildings have no counterpart in the game, and how far off are those that do", as a list and as a share. Record the first result, and report progress with it. Every building outline inside the playable area is either built, or has a reason beside it.
- Streets and lanes that were left out or straightened count as missing too.

### 2. Build the buildings

**HKU comes first.** It is the heart of the game, and its players know every corner.

- Missing or only stand-ins: the footbridges, the Innovation Wing, the laboratory blocks, the student halls, the Run Run Shaw, Tang Chi Ngong, Eliot Hall and May Hall buildings, the University Lodge, and more that the map will show you. The Main Library exists, but needs to look like itself, inside as well as outside.
- The Main Building is wrong inside. Loke Yew Hall 陸佑堂 and the platform where the main characters talk belong on the same floor, and there is very little on the floor below the hall. Check this against floor plans and photographs, then correct the heights, the stairs and the story positions together.
- Look for the same kind of mistake, such as floors, entrances and terraces at the wrong height, in every other campus building. HKU stands on a slope, and many buildings are entered on different floors from different sides.

**Then the streets.** The owner misses these in particular. `references/places.json` lists more under `missing`, and that list is not complete.

- King's College 英皇書院, and the MTR entrance near it
- Kwan Yick Building Phase 3 均益大廈第三期, and its other phases
- Western Police Station 西區警署
- Sai Ying Pun Community Complex 西營盤社區綜合大樓, behind the old mental hospital front on High Street
- the park near there
- the dried seafood shops 海味舖 and the Chinese medicine and tonic shops 參茸藥材舖 of Des Voeux Road West and the streets around it, with their goods out in open sacks, jars and boxes
- all the ordinary residential and commercial blocks between the landmarks. They make a street look like itself.

For each building, get the outside right first: footprint, height, number of floors, bays, roof, colour, materials, signs, the ground floor and its shops. Then build the inside of the famous ones that a player would want to enter. Not every building needs an inside.

### 3. Improve people, vehicles, guns and street objects

These are in better shape, about 75 out of 100. They came from good models that were simplified and recoloured to save memory and time, and that is where they lost realism. Decide case by case, with measurements and pictures side by side, between:

- going back to the original textures and paying for it, or
- simplifying again from the original with a better method, so that it looks better at the same cost or less.

People, the minibus and the road surfaces gain the most. The taxi is already good. `scripts/bake-*.ts` hold the present method, and `references/research/` says where the originals came from.

### 4. Keep the game working

- Every mission, job, shop, spawn point, camera spot, collectable, parking place, patrol and map label has a position. Move them all with the places they belong to. The five chapters and all side jobs must be playable from start to end, on foot and by vehicle.
- Rebuild the walking map, and check that nobody gets stuck, falls through, floats or walks through a wall.
- Update the tests that hold the old layout, and add tests for the new one. Test the purpose, not today's number. Then run everything from end to end.

### 5. Make the new world fast, and the tools trustworthy

- Look at the cost of what you add: textures, models, draw calls, triangles, loading time, page size, memory. Use the usual means where they pay off, such as sharing geometry, instancing, levels of detail, texture atlases, compressed textures, and hiding what cannot be seen. General optimisation of the rest of the game is not the task.
- Players use laptops with integrated graphics, such as a Radeon 890M, and phones. Measure before and after with `bun run bench` and `bun run drive`, and say what your graphics chip is.
- The game ships twice: as one HTML file that opens from disk, and as a website on Cloudflare, where no single file may be larger than 25 MiB. Both must work.
- Review the scripts and tests about models and landscape: clipping, crowd, poses, navigation, references, bench, and the layout, geography and visual tests. Find out what they miss or report wrongly, and fix them as you go. Leave general game logic alone unless the map needs it to change, and do not restructure the project.

## Sources

`bun run references` already downloads OpenStreetMap streets and outlines, the government's building outlines with base and top heights, historic buildings, the 5 metre terrain model, two HKU campus maps, and photographs of 62 places. `bun run build && bun run references --shots` puts a picture of the game beside them. It does not fetch everything there is. Look further:

- the Lands Department and CSDI portal: 3D building models, 3D street data, iB1000 maps, footbridges, slopes and stairs
- HKU's own campus maps, floor plans, building pages, virtual tours and accessibility maps
- OpenStreetMap again, because it changes and holds shops, steps, footpaths and levels
- Wikimedia Commons, Mapillary, KartaView, and historic building appraisals
- Google Maps and Street View, to look at and compare with. Do not copy their models, textures or pictures into the game.

Extend the script when a source is worth keeping, and record it in `places.json`. When sources disagree, prefer the newest official one, and write down which you used. `references/research/` holds quick reports from 24 December 2026 about shops, vehicles, props and light. They are a head start, not a specification.

If a site refuses automated access, do not work around it. Use another source, or list the direct links for the person running you, and carry on with something else.

## How to work

- Read `AGENTS.md`, `references/README.md`, `docs/architecture.md`, `docs/performance.md` and `docs/quality.md` first. Start from the newest `main`, and rebase often, because the game keeps changing.
- **Use many agents, as many as you can keep busy and check, not just three.** Once the layout is fixed, streets and buildings are independent. Give each street or major building at least one agent of its own, and a second agent that has not seen the work to compare it with photographs. Let one agent own the layout and the shared files.
- Give every agent its own git worktree, and split shared files before you split the work, so that agents do not edit the same ones.
- Keep a written plan and a progress log in the repository's ignored `reports/` folder: what is done, what is next, what was tried, and the coverage figure. Read them and this file again after every compaction or restart.
- For every building or street: gather sources, build, take a picture from the same spot as a photograph, compare, fix the largest difference, repeat. A picture that you have not looked at proves nothing.
- Run, build and test whatever you need without asking. Decide open questions yourself and note why. If something blocks you, find another way, or continue with a different part.
- Do not add new named characters or change the story, beyond moving it.
- Every asset needs an entry in `CREDITS.md`, including the credits text in `messages/`.

## Pull requests

One pull request for everything could not be reviewed. Open about three to five to `eric15342335/dragon-tiger-hill`, each of them playable and passing its checks on its own. This order keeps them mostly independent:

1. **Layout**: projection, streets, terrain, footprints, simple blocks for every missing building, all moved positions, the coverage check
2. **HKU**: buildings, bridges, insides
3. **Streets**: buildings, shops and street objects outside HKU
4. **Models and textures**: people, vehicles, guns, surfaces
5. **Speed, tests and tools**: what did not belong to the others

If 2 to 5 must wait for 1, base them on its branch and say so. Change the division when the work asks for it. Keep the history linear, with small commits and no merge commits.

In each, tell the owner what a player will notice, with before and after pictures beside a real photograph, the coverage before and after, what it costs in speed and size, the choices you made and why, and what is still wrong. The owner decides about merging, so do not merge.

## When it is finished

All of this is true, and you have seen the evidence yourself:

- Every building outline and street in the playable area is built or has a written reason, and each stands in the right place relative to its neighbours.
- Someone who knows HKU, or Bonham Road, Queen's Road West, Des Voeux Road West, Centre Street and the streets between them, could name where they are from a picture without a caption. An agent that has not worked on it can match game pictures with photographs of the same spots.
- Loke Yew Hall and the platform of the main characters are on the same floor, and all campus entrances are at their right height.
- All five chapters and all jobs can be finished on the new map.
- `bun run verify`, `clipping`, `crowd`, `poses` and `playthrough` pass, without a weakened test.
- Speed on Medium and High is no worse than before for the same scene, or the pull request says how much and why it is worth it.
- The pull requests are open.

If all of that is true and you still have time, walk the streets by day and by night, on a desktop and a phone screen, find the weakest place, and improve it.
