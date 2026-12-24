# Quality gates

| Gate                      | Tool                  | Passes when                                                                                                                            |
| ------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Format                    | oxfmt                 | No changes                                                                                                                             |
| Lint                      | oxlint, type-aware    | No errors in correctness, suspicious and performance, plus the extra rules in `.oxlintrc.json`                                         |
| Types                     | TypeScript 7, strict  | No errors                                                                                                                              |
| Suppressions and layering | ast-grep, `rules/`    | No matches                                                                                                                             |
| Unused code               | knip                  | Nothing unused                                                                                                                         |
| Rules                     | Vitest and fast-check | Lines 95%, branches 90% in `src/logic`                                                                                                 |
| Are the tests any good    | Stryker               | At least 88% of mutants killed                                                                                                         |
| The game itself           | Playwright            | Story, driving, menus, touch layout, no console errors, no outside requests                                                            |
| The story                 | `bun run playthrough` | A bot finishes all five chapters with the player's own controls                                                                        |
| The scenery               | `bun run clipping`    | Thirteen kinds of fault, among them holes, pits, floating edges, open steps, paving inside and buried signs                            |
| Hands and guns            | `bun run poses`       | Both hands on every gun, no gun in a face, and barrels that point where the body aims                                                  |
| The crowd                 | `bun run crowd`       | Nobody jumps, gets lost or paces on the spot for a minute                                                                              |
| Accessibility             | axe on every screen   | No WCAG 2.2 AA violations                                                                                                              |
| The page                  | Lighthouse            | Accessibility 100, best practices 95, SEO 90                                                                                           |
| Workflows                 | actionlint and zizmor | No findings                                                                                                                            |

Lighthouse prints a performance score that is not gated. Build servers have no graphics card, so the number says nothing about a player's machine.

## No suppressions

ast-grep rejects disable comments, `@ts-ignore`, skipped or focused tests, double casts, hyphen divider comments, React effects and text typed into components. oxlint also reports unused directives.

These are the exceptions. Each is configuration in one place, with a reason.

| Exception                                                     | Reason                                                                                   |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `react/react-in-jsx-scope` is off                             | The compiler inserts the import                                                          |
| The react-perf plugin is not enabled                          | React Compiler memoises, and the plugin asks for the code the compiler makes unnecessary |
| CSS and the DOM shim may be imported for their effects        | They export nothing                                                                      |
| `vitest/valid-expect` allows two arguments                    | The second is Vitest's failure message                                                   |
| `.claude/`, `src/paraglide/` and `src/assets/` are not linted | Other people's code and generated files                                                  |
| knip ignores `@inlang/plugin-message-format`                  | It is loaded by `project.inlang/settings.json`, which knip does not read                 |
| zizmor's `self-repository` audit is off                       | actionlint 1.7.12 rejects the syntax it asks for                                         |
