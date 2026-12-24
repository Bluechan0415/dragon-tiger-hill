# Architecture

```mermaid
flowchart LR
  messages[messages/*.json] --> i18n
  logic[src/logic: rules] --> game
  world[src/world: the place] --> game
  actors[src/actors: people and vehicles] --> game
  systems[src/systems: input, camera, police, sound] --> game
  game[src/game: director and frame loop] --> state
  state[src/state] --> ui[src/ui]
  i18n --> game
  i18n --> ui
```

`src/logic` is pure and has no imports from the rest of the game, so it is where rules are tested and mutated. The engine never imports the interface. `rules/no-suppressions.yml` enforces both.

## Folders

| Folder                               | What is in it                                                                            |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| `src/core/rendering/`                | The renderer, quality tiers, shared shader values, textures, and what is hidden far away |
| `src/core/geometry/`                 | Building, unpacking and simplifying meshes                                               |
| `src/core/`                          | Physics, seeded randomness, files that ship with the page, and notes on what happened    |
| `src/world/buildings/`               | The campus, the Main Building, the city, and the signs on them                           |
| `src/world/streets/`                 | Roads, and pressing the hillside down below them                                         |
| `src/world/landscape/`               | Terrain, trees and the harbour                                                           |
| `src/world/atmosphere/`              | Sky, weather, shadows and the light of lamps                                             |
| `src/world/material-factory/`        | The materials of each renderer                                                           |
| `src/world/`                         | The survey, the colliders, and `world.ts`, which puts the place together                 |
| `src/actors/people/`                 | Bodies, hands, guns and the player                                                       |
| `src/actors/vehicles/`               | Vehicles, their models and wheels, the street graph, traffic and the van that gets away  |
| `src/systems/combat/`                | Bullets, the player's guns, gunmen and police                                            |
| `src/systems/navigation/`            | Where people can walk, and the pedestrians                                               |
| `src/systems/presentation/`          | Camera, effects, sound and contact shadows                                               |
| `src/systems/input/`                 | The devices                                                                              |
| `src/logic/`                         | Rules. Flat, because its files may only import from the same folder                      |
| `src/state/`, `src/game/`, `src/ui/` | What the interface observes, the story and frame loop, and the interface                 |

A file or class is named after a pattern only if the code really follows it. The list is under [Patterns](#patterns).

## Where state lives

| Kind                                                | Library                 | Why                                                                                                                                           |
| --------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| What may happen now (title, playing, scene, paused) | XState                  | Impossible transitions are impossible. The finale once stalled because a choice was requested during a scene, and the chart made that visible |
| Live values (health, heat, objective)               | koota                   | Systems write them 60 times a second and React reads only what it shows                                                                       |
| Settings and saves                                  | Zustand, checked by Zod | Persistence, and a corrupt save becomes a new game                                                                                            |

React components have no effects. Canvas and joystick code attaches through ref callbacks that return their cleanup, and anything timed runs from `Game.onDisplay`.

## One frame

`Game.tick(dt)` reads input, moves physics in fixed 1/60 second steps, runs traffic, crowd, police and mission checks, then weather and light. `Graphics.render` draws. They are separate so tests can run minutes of play in seconds.

Most frames of a fast screen fall between two physics steps. Vehicles, and the player on foot, are drawn part of the way from the last step to the newest one, in `Vehicle.sync` and `Player.settle`. Everyone else on foot is moved once a frame and does not need it.

After each frame `Graphics.govern` compares the time it took with 60 frames a second. `src/logic/governor.ts` then decides whether to give up sharpness, when the graphics chip is late, or how far small things are drawn, when the processor is. It remembers which steps did not hold and takes the rest back when there is time to spare.

Shadows come from three maps, set up in `src/world/atmosphere/shadows.ts`. A sharp one near you and a wide one beyond it hold everything that stands still, and each is redrawn only after you have walked some way or the light has turned. The third holds people and vehicles near you and is redrawn every frame. An object says which it belongs to with a layer in `src/core/geometry/geometry-builder.ts`: `STILL`, `FINE` for railings, which only the sharp map can show, or `MOVING`.

## When something goes wrong

`trace(event, detail)` in `src/core/trace.ts` notes a change or a fault in a list of the last 48, with repeats merged and addresses taken out. `src/game/report.ts` adds what the device is, how the game is doing and a measurement of memory every minute, and the button in `src/ui/problem.tsx` copies it all as text for a chat. Nothing is sent. The end of a visit is kept in the browser, so a report after a crash also shows the visit that crashed. One that does not end with `left` did not end by itself.

## Patterns

| Pattern                           | Where                                                                                                                                                                                                               | Why it is used here                                                                                                                                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Builder                           | `GeometryBuilder` in `src/core/geometry/geometry-builder.ts`                                                                                                                                                        | Streets and buildings are drawn piece by piece, and `finish` turns the pieces into a few merged meshes                                                                                                                                             |
| Abstract factory                  | `src/world/material-factory/`: `createLiteMaterials` and `createStandardMaterials`                                                                                                                                  | Each makes a matching set of materials for one renderer. `buildWorld` picks one, and the code that draws streets and buildings only names a surface. There is no shared interface: `createLiteMaterials` also returns extras such as distant trees |
| Factory function                  | `createVehicleModels`, `createWheelGeometry`, `createFirearms`, in the files of `src/actors/` that end in `-factory.ts`                                                                                             | Shapes are worked out in one place, and whoever drives, rolls or holds them only asks for a finished one                                                                                                                                           |
| Strategy                          | `GeometryPackingStrategy`: `plainPackingStrategy` in `src/core/geometry/geometry-builder.ts`, `createLitePackingStrategy` in `src/world/material-factory/lite-material-factory.ts`                                  | `GeometryBuilder.finish` is the same for both renderers, but each groups materials and stores vertices its own way                                                                                                                                 |
| Adapter                           | `InputAdapter` in `src/systems/input/input-adapter.ts`                                                                                                                                                              | Keyboard, mouse, gamepad and touch all become one `Intent` a frame, which is what the rest of the game reads                                                                                                                                       |
| Facade                            | `NavigationFacade` in `src/systems/navigation/navigation-facade.ts`, `AudioFacade` in `src/systems/presentation/audio-facade.ts`                                                                                    | The game asks for a place to stand or a sound to play, and the work with Recast and Tone.js is done behind it. Walkers still hold the agent that Recast gave them                                                                                  |
| Registry                          | `VehicleRegistry` in `src/actors/vehicles/vehicle-registry.ts`                                                                                                                                                      | Traffic, police and the story all spawn, find and remove vehicles here, so there is one list of them                                                                                                                                               |
| State machine                     | `src/state/flow-machine.ts`, `src/logic/mission-machine.ts`                                                                                                                                                         | The first is an XState chart of screens. The second is a pure function from a mission, its progress and an event to the new progress, so it can be tested without a browser                                                                        |
| Object pool                       | `ContactShadowPool` in `src/systems/presentation/contact-shadow-pool.ts`, `WheelInstancePool` in `src/actors/vehicles/wheel-instance-pool.ts`, `puffPool` and `streakPool` in `src/systems/presentation/effects.ts` | A fixed number of slots is reused, so shadows, wheels, smoke and tracers create no new meshes                                                                                                                                                      |
| Flyweight                         | `CharacterFlyweight` in `src/actors/people/person.ts`                                                                                                                                                               | People with the same look share one body and one material                                                                                                                                                                                          |
| Observer                          | `src/state/observable-traits.ts`                                                                                                                                                                                    | Systems write a trait and React components subscribe to it, so the game never calls the interface                                                                                                                                                  |
| Functional core, imperative shell | `src/logic`, called from `src/systems`, `src/actors` and `src/game`                                                                                                                                                 | Rules are plain functions. The code around them holds the state and touches the scene                                                                                                                                                              |

## The place

Coordinates are in metres with north at negative z. `src/world/layout.ts` is the survey: streets, terraces and heights. The terrain mesh and the physics use the same height grid. Buildings are generated from footprints, the Main Building is modelled by hand from photographs and drawings, and signs are painted onto one atlas.

The map is compressed, so it does not match the real place metre for metre. `references/places.json` lists the real places with photos, maps and the conversion to latitude and longitude, and `references/README.md` explains how to compare them.

Static geometry is merged by material and tile. After it is merged, `src/world/streets/press.ts` lowers the hillside wherever it would show through paving, and the drawn pavements become the collision shapes, so what you see is what you stand on.

Where streets meet, `surface` in `src/world/streets/roads.ts` cuts each one along the edge of whatever outranks it and eases it to that street's height over the last two metres. Every edge left open gets a side that reaches the ground.

## People

Pedestrians share one draw for the picture and one for the shadows, in `src/actors/people/pedestrian-batch.ts`. Each still has a `Person` that poses their bones, and the bones of all of them go to the graphics chip in one texture. The player, the police, the gunmen and the people in the story are drawn one by one, because they may hold or aim something. Everybody's picture is a layer of one array texture.

Everyone on foot walks on a navigation mesh made by Recast from the collision shapes. It is baked by `bun run navigation` and ships inside the page. Pedestrians stroll between places chosen by `src/logic/stroll.ts`, appear and leave only out of sight, and scatter when a gun goes off. Gunmen use the same mesh to press in, back off and take cover, and officers use it to chase and search.

`clearance` in `src/logic/footprint.ts` says how far a spot is outside a building's walls. Getting out of a car uses it to pick the free side, and pavements use it to stop at a facade.

## Guns

`src/logic/arms.ts` holds the rules as data and pure functions: magazines, rate of fire, spread, damage, tracers, help with aiming and the odds of a gunman hitting you. `src/systems/combat/ballistics.ts` answers what a bullet meets, for the player, the crew and the police alike, so a wall or a van shelters everyone. `src/systems/combat/combat.ts` is the player's side, `src/systems/combat/gunmen.ts` decides what the crew does, and `src/systems/combat/police.ts` does the same for officers, who search the last place you were seen.

Nobody can get stuck without bullets. A kick puts one of the crew down in two, whoever is down leaves ammunition, and a kick always frees you from an officer who has hold of you.

`src/actors/people/firearm-factory.ts` says where each gun is held, where its muzzle is and which stance it needs. `src/actors/people/hand.ts` knows which way a resting hand points, and closes the fingers once in the geometry because the skeleton has no finger bones. `src/actors/people/arm-solver.ts` turns the arm bones so both hands reach the gun, using `elbow` in `src/logic/limb.ts` to find where the joint goes.

## Text

Paraglide compiles each message to a function. Text that is stored, such as an objective, is stored as the function and called when shown, so changing language mid-mission works. To add a language, add its tag to `project.inlang/settings.json`, copy a file in `messages/`, and add its own name to `LANGUAGES` in `src/i18n.ts`.
