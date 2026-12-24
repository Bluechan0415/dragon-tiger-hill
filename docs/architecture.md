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

| Folder                               | What is in it                                                                           |
| ------------------------------------ | --------------------------------------------------------------------------------------- |
| `src/core/rendering/`                | The renderer, quality tiers, shared shader values, textures and what is hidden far away |
| `src/core/geometry/`                 | Building, unpacking and simplifying meshes                                              |
| `src/core/`                          | Physics, seeded randomness, files shipped with the page and a log of what happened      |
| `src/world/buildings/`               | The campus, the Main Building, the city and their signs                                 |
| `src/world/streets/`                 | Roads and pressing the hillside down below them                                         |
| `src/world/landscape/`               | Terrain, trees and the harbour                                                          |
| `src/world/atmosphere/`              | Sky, weather, shadows and lamp lighting                                                 |
| `src/world/material-factory/`        | Materials for each renderer                                                             |
| `src/world/`                         | The survey, colliders and `world.ts`, which assembles the world                         |
| `src/actors/people/`                 | Bodies, hands, guns and the player                                                      |
| `src/actors/vehicles/`               | Vehicles, their models and wheels, the street graph, traffic and the getaway van        |
| `src/systems/combat/`                | Bullets, the player's guns, gunmen and police                                           |
| `src/systems/economy/`               | Invented businesses on the pavements                                                    |
| `src/systems/navigation/`            | Walkable areas and pedestrians                                                          |
| `src/systems/presentation/`          | Camera, effects, sound and contact shadows                                              |
| `src/systems/input/`                 | Input devices                                                                           |
| `src/logic/`                         | Rules. Kept flat because files here may only import from the same folder                |
| `src/state/`, `src/game/`, `src/ui/` | State observed by the interface, the story and frame loop, and the interface            |

A file or class is named after a pattern only if the code actually follows it. The list is under [Patterns](#patterns).

## Where state lives

| Kind                                                | Library                 | Why                                                                                                                                           |
| --------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| What may happen now (title, playing, scene, paused) | XState                  | Impossible transitions are impossible. The finale once stalled because a choice was requested during a scene, and the chart made that visible |
| Live values (health, heat, objective)               | koota                   | Systems write them 60 times a second and React reads only what it shows                                                                       |
| Settings and saves                                  | Zustand, checked by Zod | Persistence, and a corrupt save becomes a new game                                                                                            |

React components have no effects. Canvas and joystick code attaches through ref callbacks that return their cleanup, and anything timed runs from `Game.onDisplay`.

## One frame

`Game.tick(dt)` reads input, moves physics in fixed 1/60 second steps, runs traffic, crowd, police and mission checks, then weather and light. `Graphics.render` draws. They are separate so tests can run minutes of play in seconds.

On a fast screen, most frames fall between two physics steps. Vehicles and the player on foot are drawn partway between the previous step and the latest one, using `Vehicle.sync` and `Player.settle`. Everyone else on foot moves once per frame and does not need this.

After each frame `Graphics.govern` compares the time it took with 60 frames a second. `src/logic/governor.ts` then decides whether to give up sharpness, when the graphics chip is late, or how far small things are drawn, when the processor is. It remembers which steps did not hold and takes the rest back when there is time to spare.

Shadows come from three shadow maps set up in `src/world/atmosphere/shadows.ts`. Two hold static objects: a sharp map near you and a wide map beyond it. Each of these is redrawn only after you have moved some distance, the light has turned, or a static object has come or gone. The third map holds nearby people and vehicles and is redrawn every frame. An object sets which map it belongs to with a layer in `src/core/geometry/geometry-builder.ts`: `STILL`, `FINE` (for railings, which only the sharp map can show), or `MOVING`.

## When something goes wrong

`trace(event, detail)` in `src/core/trace.ts` records changes and faults in a list of the last 48 entries, with repeats merged and addresses stripped. `src/game/report.ts` adds device details, how the game is doing and a memory measurement taken every minute (less often on long visits). The button in `src/ui/problem.tsx` copies all of this as text for a chat. Nothing is sent. The browser keeps the end of a visit, so a report after a crash also shows the visit that crashed. A visit that does not end with `left` did not end by itself.

## Patterns

| Pattern                           | Where                                                                                                                                                                                                               | Why it is used here                                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Builder                           | `GeometryBuilder` in `src/core/geometry/geometry-builder.ts`                                                                                                                                                        | Streets and buildings are built piece by piece, and `finish` merges the pieces into a few meshes                                                                                                                                        |
| Abstract factory                  | `src/world/material-factory/`: `createLiteMaterials` and `createStandardMaterials`                                                                                                                                  | Each creates a matching set of materials for one renderer. `buildWorld` picks one, and the street and building code only names a surface. There is no shared interface: `createLiteMaterials` also returns extras such as distant trees |
| Factory function                  | `createVehicleModels`, `createWheelGeometry`, `createFirearms`, in `src/actors/` files ending in `-factory.ts`                                                                                                      | Shapes are built in one place, and callers that drive, roll or hold them only ask for a finished one                                                                                                                                    |
| Strategy                          | `GeometryPackingStrategy`: `plainPackingStrategy` in `src/core/geometry/geometry-builder.ts`, `createLitePackingStrategy` in `src/world/material-factory/lite-material-factory.ts`                                  | `GeometryBuilder.finish` is the same for both renderers, while each groups materials and stores vertices in its own way                                                                                                                 |
| Adapter                           | `InputAdapter` in `src/systems/input/input-adapter.ts`                                                                                                                                                              | Keyboard, mouse, gamepad and touch inputs all map to one `Intent` per frame, which the rest of the game reads                                                                                                                           |
| Facade                            | `NavigationFacade` in `src/systems/navigation/navigation-facade.ts`, `AudioFacade` in `src/systems/presentation/audio-facade.ts`                                                                                    | The game asks for a place to stand or a sound to play, and the facade handles the Recast and Tone.js calls behind it. Walkers still hold the agent Recast gave them                                                                     |
| Registry                          | `VehicleRegistry` in `src/actors/vehicles/vehicle-registry.ts`                                                                                                                                                      | Traffic, police and the story all spawn, find and remove vehicles here, so there is one list of them                                                                                                                                    |
| State machine                     | `src/state/flow-machine.ts`, `src/logic/mission-machine.ts`                                                                                                                                                         | The first is an XState chart of screens. The second is a pure function that takes a mission, its progress and an event and returns the new progress, so it can be tested without a browser                                              |
| Object pool                       | `ContactShadowPool` in `src/systems/presentation/contact-shadow-pool.ts`, `WheelInstancePool` in `src/actors/vehicles/wheel-instance-pool.ts`, `puffPool` and `streakPool` in `src/systems/presentation/effects.ts` | A fixed set of slots is reused, so shadows, wheels, smoke and tracers do not create new meshes                                                                                                                                          |
| Flyweight                         | `CharacterFlyweight` in `src/actors/people/person.ts`                                                                                                                                                               | People with the same look share one body and one material                                                                                                                                                                               |
| Observer                          | `src/state/observable-traits.ts`                                                                                                                                                                                    | Systems write a trait and React components subscribe to it, so the game never calls the interface                                                                                                                                       |
| Functional core, imperative shell | `src/logic`, called from `src/systems`, `src/actors` and `src/game`                                                                                                                                                 | Rules are plain functions. Surrounding code holds the state and touches the scene                                                                                                                                                       |

## The place

Coordinates are in metres with north at negative z. `src/world/layout.ts` is the survey: streets, terraces and heights. The terrain mesh and the physics use the same height grid. Buildings are generated from footprints, the Main Building is modelled by hand from photographs and drawings, and signs are painted onto one atlas.

The map is compressed, so it does not match the real place metre for metre. `references/places.json` lists the real places with photos, maps and the conversion to latitude and longitude. `references/README.md` explains how to compare them.

Static geometry is merged by material and tile. After it is merged, `src/world/streets/press.ts` lowers the hillside wherever it would show through paving, and the drawn pavements become the collision shapes, so what you see is what you stand on.

Where streets meet, `surface` in `src/world/streets/roads.ts` cuts each one along the edge of whatever outranks it and eases it to that street's height over the last two metres. Every edge left open gets a side that reaches the ground.

## People

In `src/actors/people/pedestrian-batch.ts`, pedestrians share one draw call for the visible image and one for shadows. Each still has a `Person` that poses their bones, and the bones for all of them go to the GPU in one texture. The player, police, gunmen and story characters are drawn one by one because they may hold or aim something. Everyone's image is a layer in one array texture.

Everyone on foot walks on a navigation mesh built by Recast from the collision shapes. `bun run navigation` bakes it, and it ships inside the page. Pedestrians stroll between places chosen by `src/logic/stroll.ts`, appear and leave only out of sight, and scatter when a gun goes off. Gunmen use the same mesh to press in, back off and take cover, while officers use it to chase and search.

`clearance` in `src/logic/footprint.ts` gives how far a point is outside a building's walls. Exiting a car uses it to pick the free side, and pavements use it to stop at a facade.

## Guns

`src/logic/arms.ts` holds the rules as data and pure functions: magazines, rate of fire, spread, damage, tracers, help with aiming and the odds of a gunman hitting you. `src/systems/combat/ballistics.ts` works out what a bullet hits for the player, the crew and the police alike, so a wall or a van shelters everyone. `src/systems/combat/combat.ts` handles the player's side. `src/systems/combat/gunmen.ts` decides what the crew does, and `src/systems/combat/police.ts` does the same for officers, who search the last place you were seen.

Nobody can get stuck without bullets. Two kicks take down a crew member, any crew member who is down leaves ammunition, and a kick always frees you from an officer holding you.

`src/actors/people/firearm-factory.ts` defines where each gun is held, where its muzzle is and which stance it needs. `src/actors/people/hand.ts` stores which way a resting hand points and closes the fingers once in the geometry because the skeleton has no finger bones. `src/actors/people/arm-solver.ts` rotates the arm bones so both hands reach the gun, using `elbow` in `src/logic/limb.ts` to find where the joint goes.

## Text

Paraglide compiles each message to a function. Text that is stored, such as an objective, is stored as the function and called when shown, so changing language mid-mission works. To add a language, add its tag to `project.inlang/settings.json`, copy a file in `messages/`, and add its own name to `LANGUAGES` in `src/i18n.ts`.
