# Contributing

Anybody may send a pull request, with or without the help of an AI. You do not have to do everything on this page. A maintainer finishes what is missing, often on your branch, so please leave "Allow edits by maintainers" on.

## Before you send it

1. Send one feature or fix per pull request, with a title that says what players get.
2. Describe what changed, how you tried it, and what you did not try. Add a screenshot of anything visible.
3. Run `bun run check`. It takes seconds and finds most problems.
4. Read [AGENTS.md](AGENTS.md) for the rules of the story, the language and the generated files. If you changed streets, buildings or scenery, read [changing the map](docs/map-changes.md) too.
5. Do not invent characters. Real places and shops need a source, and every asset needs an entry in `CREDITS.md`.

## What a change must meet before it is merged

The maintainer goes through this list for every pull request. "Merge this" means: do all of it, then merge.

### 1. Read it first

- Fetch the newest version. Contributors keep pushing, and they may force-push.
- Read the whole diff, and compare it with the title. Say what is missing and what nobody mentioned.
- Read every failed check on the pull request. Report all of them, also those that do not block the merge.
- Resolve conflicts yourself. Keep what both sides meant, not only what compiles.

### 2. The feature

- It fits Hong Kong, the storm and the tone of the game. New systems follow the typhoon signal.
- It breaks no mechanic and no part of the plot, and `bun run playthrough` still finishes the story.
- It survives death, arrest, a restart, a new chapter, a reload in the middle, and a save from an older version.
- It works with a keyboard, a gamepad and a touch screen. No existing control is lost. New keys appear on the HUD, in the key guide and in the pause menu.
- It respects reduced motion and the camera shake setting, and it has no strong flashes without a softer form.

### 3. Balance

- Look up the prices, rewards and times of what already exists before choosing a number: jobs, robberies, goods, weapons and police.
- Measure it in the game. Signals 8 and 9 are hard, and signal 10 is very hard to escape. Try the laziest way to abuse the new thing, such as standing still or repeating it.
- When in doubt, make the game harder, but never by taking away something that is fun. The umbrella opens at any height.
- Rare rewards stay rare. No weapon makes another one pointless, and no source of money makes the jobs pointless.
- A funny bug that harms nobody may stay.

### 4. The code

- It looks like the code around it, and it uses the helpers and libraries that are already here.
- It is the smallest change that will still be right after the next one. No options, layers or files for later.
- It leaves nothing behind: no dead code, old files, or documents that are no longer true.
- No suppressed rules, skipped tests or lowered limits. See [quality gates](docs/quality.md).

### 5. The tests

- Every fix has a test that failed before. Every new rule has a unit test, and every new thing that a player does has a browser test.
- A test checks what players would notice. It takes numbers from the code instead of repeating them, so that a new balance does not break it.
- Remove tests that repeat others or cannot fail. Keep the rest.
- When a test fails, ask what it protects. Then fix the game, or make the test say what it means.
- Mutation tests reach their limit for new logic.
- Run the tests that the change touches on your computer, at most three copies of the game at once. GitHub runs the full suites.

### 6. How it looks and how fast it is

- Look at it at 1280x720 and 844x390, on the medium and the high tier, by day and by night.
- Nothing clips, floats, overlaps or is cut off. `bun run clipping` and `bun run poses` pass where they apply.
- Measure speed on integrated graphics (a Radeon 890M). Medium aims at 120 frames a second and every tier at 60 or more. Never lower the resolution or cap the frame rate to get there, and ask before giving up picture quality.
- After any change to scenery, rebuild the maps as [changing the map](docs/map-changes.md) says.

### 7. The words

- Write spoken Cantonese first, then the English from it.
- Another model or a person rewrites new texts before the merge, and somebody checks that the facts are still the same.
- No middle dots, arrows or other symbols in place of words. No excuses, disclaimers or promises.
- Thank contributors by their GitHub username, not by their real name.

### 8. The merge

1. Push the finished work to the contributor's branch, in small signed commits that follow [Conventional Commits](https://www.conventionalcommits.org).
2. Wait for the checks. A known failure is explained in the pull request, not ignored.
3. Merge with GitHub's button, by squash or rebase and never with a merge commit, so that the pull request shows as merged and the contributor stays the author. Use a commit on `main` with `closes` only if the button cannot be used.
4. Check the live game. Close the issues that it solves, delete the branch and its worktree, and update the pictures in the README if the game looks different.
5. Tell the owner in a few lines what players will notice, what was changed in review, and what is still open.

A fix for a small fault may follow after the merge. A known serious fault may not go live.
