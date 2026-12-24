# Make Dragon Tiger Hill look like the real place

Dragon Tiger Hill 龍虎山 is a browser game set around the University of Hong Kong, Sai Ying Pun and Shek Tong Tsui. Its players live there. I want them to walk out of a street and recognise it without a caption: the right buildings on the right side of each other, streets that connect the way they really do, the real shops with their real names, and vehicles, street furniture, surfaces and light that feel like Hong Kong.

See how far you can take it. Rebuild whatever holds it back: the layout, the scale, the buildings, the models, the materials. Then open one pull request to `eric15342335/dragon-tiger-hill`.

## What you can build on

- `references/README.md` and `places.json`: how the game relates to the real map, 36 places in the game, 26 missing ones, and the differences found so far.
- `bun run references`: downloads photos, building outlines with heights, street data and terrain. `bun run build && bun run references --shots` puts a picture of the game beside them.
- `references/research/`: reports on real shops (412 of them, with data), street furniture, vehicles and lighting, with models already picked out. Most of those models are in `reports/downloads/` if you were given them, and the reports have the addresses if not.
- `AGENTS.md`: commands, tools and the rules of the repository.

The research is a head start, not a specification. It was done quickly on 24 December 2026, much of it is untested, and its budgets, orders of work and open questions are only suggestions. The questions are yours to answer. If you find a better source, model or approach, use it.

## What has to stay true

- The five chapters can still be played from start to end. Move missions along with the places they use.
- The game still runs smoothly on an ordinary laptop and on a phone. Measure before and after, and tell me what the changes cost.
- Shops and roads carry their real names, and all of them are innocent. They are where the story happens to pass, never part of it: no real shop, business or person commits, hides, supplies or profits from a crime, or is hinted to. Whatever the story needs for that is invented, and stands apart from the real shops.
- What you add is licensed for this use and credited in `CREDITS.md`.

## Finding assets

You decide what to gather, from where, and what is good enough to use. Models, textures, photos, sounds, fonts, logos, data: look as widely as you like, replace anything the research picked, and judge each licence yourself. Nobody has to approve a choice. Note the source and licence, and move on.

Some good sources, such as Kenney, refuse AI agents on their own site. Their assets are still welcome here. Get them through a mirror, a package, an official API or a dataset that allows it. If there is none, put the direct links in one list for the person running you, who can download them in a browser into `reports/downloads/`, and carry on with other work until they arrive.

## When it is finished

Do not stop at a first version. Play it, walk the streets by day and by night, on a desktop and a phone screen, and compare what you see with photos of the same spot. Fix the weakest thing and look again, until a local would name each place you worked on and nothing floats, clips or flickers. `bun run verify`, `clipping`, `crowd`, `poses` and `playthrough` pass.

Run, build and test whatever you need without asking. Split the work among agents where it helps. If something blocks you, find another way and carry on with the rest.

In the pull request, tell me what a player will notice, with before and after pictures, the choices you made and why, and what you would do next. I decide about merging.
