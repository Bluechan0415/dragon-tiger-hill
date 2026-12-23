# Library decisions

What each part uses and what it was weighed against, as of December 2026.

| Need                   | Chosen                                             | Also considered                                                                                          |
| ---------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Rendering              | three.js WebGPURenderer with TSL, WebGL 2 fallback | Babylon.js, PlayCanvas. TSL lets one shader source serve both backends                                   |
| Physics, cars, walking | Rapier                                             | Jolt. ecctrl needs React Three Fiber                                                                     |
| Live state             | koota                                              | miniplex has no reactive React hooks of the same kind. bitECS is lower level than a game this size needs |
| Flow                   | XState 5                                           | robot, hand-written reducers                                                                             |
| Settings               | Zustand with Zod                                   | Jotai, Valtio, TanStack Store                                                                            |
| Translation            | Paraglide JS 3.5                                   | See below                                                                                                |
| Camera                 | camera-controls                                    | OrbitControls, a hand-written rig                                                                        |
| Keyboard and gamepad   | ritmo                                              | tinykeys has no gamepad support                                                                          |
| Touch stick            | nipplejs                                           |                                                                                                          |
| Music and effects      | Tone.js                                            | Howler plays files. The radio here is composed in code                                                   |
| Interface sounds       | cuelume                                            |                                                                                                          |
| Crowds                 | yuka                                               | recast-navigation is more than pavements need                                                            |
| Road graph and GPS     | graphology                                         | ngraph                                                                                                   |
| Menus                  | Radix                                              | Base UI, Ark UI                                                                                          |
| Trees                  | EZ-Tree, baked                                     |                                                                                                          |
| Sun position           | suncalc                                            |                                                                                                          |

## Translation

Most text in the game is written by the mission director and the frame loop, outside React. Paraglide gives plain typed functions, needs no provider, and fails the build on a missing key. Lingui 6 also compiles its messages, but its macros are designed for text inside JSX. i18next and use-intl look keys up at run time. Intlayer's per-component dictionaries solve a loading problem that a single-file build does not have. wuchale is promising and still at 0.26.

## Tried and dropped

- Takram's atmosphere and clouds. They work at planet scale and the clouds need WebGL.
- three's WaterMesh draws the scene a second time.
- webgpu-grass does not run on WebGL.
- tsl-textures costs too much per pixel for surfaces this large.
