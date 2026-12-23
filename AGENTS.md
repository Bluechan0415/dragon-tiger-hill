# Working on Dragon Tiger Hill

Use Bun. Do not add another lockfile.

| When                                              | Run                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| After every change (about 10 seconds)             | `bun run check`                                                           |
| Before you say you are finished (about 4 minutes) | `bun run verify`                                                          |
| One unit test file                                | `bunx vitest run tests/unit/heat.test.ts`                                 |
| One browser test                                  | `bunx playwright test -g "finale"`                                        |
| To see the game                                   | `bun run build && bun run shot --chapter 2`, then open `reports/shot.jpg` |

CI runs these same scripts. If Playwright cannot download a browser, set `CHROMIUM_PATH` in `.env.local`.

## Things the code will not tell you

- The players are from Hong Kong. Dialogue is spoken Cantonese (係, 嘅, 唔, 喺), never written Chinese (是, 的, 不, 在). Write the Cantonese line first and the English one from it. A test rejects the common mistakes, but it cannot judge tone, so read lines aloud.
- Trouble is weather. The wanted level is the Observatory's typhoon signal: 1, 3, 8, 9, 10. There is no signal 2 or 5. Keep new systems tied to the storm.
- Places are real; people, shops and the jade seals are invented. Check a source before adding a fact about HKU, and never put the university's name or arms on something fictional.
- This is an original game. Do not add names, logos, maps, characters or music from Grand Theft Auto or any other game.
- Every asset needs a licence compatible with AGPL-3.0 and an entry in `CREDITS.md`, including the credits text in `messages/`.
- WebGPU canvases come out blank in headless screenshots. Tests use `?webgl`. Shaders are written in TSL and must work on both backends.
- `?e2e` stops the frame loop and puts `game` and `flow` on `window`. Step time with `game.tick(1 / 30)`.

## Rules with teeth

A failing check is a problem in the code. Do not add disable comments, skip tests, cast through `unknown`, lower a threshold or widen an ignore list to get past one. If a rule is wrong for this project, say so in your summary and leave it failing. The few exceptions that exist are explained in `docs/quality.md`.

Never edit these by hand:

| Path                                      | Comes from                                                       |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `src/paraglide/`                          | `bun run messages`, from `messages/*.json`                       |
| `src/assets/fonts/`                       | `bun run fonts`. Run it whenever you add a new Chinese character |
| `src/assets/*.json`, `src/assets/people/` | `bun run assets`                                                 |
| `.claude/skills/` except `playtest`       | Other people's skills, pinned in `skills-lock.json`              |

## Finishing

Show evidence. For a change to rules, that is a test that failed before and passes now. For anything visible, take a shot at desktop size and at 844x390 and look at both.

More: [architecture](docs/architecture.md), [library decisions](docs/decisions.md), [quality gates](docs/quality.md), [interface design](DESIGN.md), [product](PRODUCT.md).
