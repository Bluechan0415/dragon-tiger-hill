# Dragon Tiger Hill 龍虎山

[![Tests](https://img.shields.io/github/actions/workflow/status/eric15342335/dragon-tiger-hill/pages.yml?label=tests)](https://github.com/eric15342335/dragon-tiger-hill/actions/workflows/pages.yml) [![Unit coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Funit.json)](docs/quality.md#numbers) [![Mutation score](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Fmutation.json)](docs/quality.md#numbers) [![Rules](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Flogic.json)](docs/quality.md#numbers) [![People and vehicles](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Factors.json)](docs/quality.md#numbers) [![World](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Fworld.json)](docs/quality.md#numbers) [![Systems](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Fsystems.json)](docs/quality.md#numbers) [![Interface](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Fui.json)](docs/quality.md#numbers) [![Rendering core](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Fcore.json)](docs/quality.md#numbers) [![Game loop](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Fgame.json)](docs/quality.md#numbers) [![State](https://img.shields.io/endpoint?url=https%3A%2F%2Feric15342335.github.io%2Fdragon-tiger-hill%2Fbadges%2Fstate.json)](docs/quality.md#numbers)

港大學生麥傑，幫人畫咗幾張水耕菜房嘅通風圖，點知係大麻場。毒販要佢收聲，警察要佢做證人，仲打緊風。

An open-world crime story on and around the University of Hong Kong. Kit Mak is an architecture student who drew ventilation plans for a lettuce farm. It turns out to grow cannabis. The dealers want him quiet, the police want him as a witness, and a typhoon is coming. Trouble makes the storm worse. It is spoken in Cantonese, with English in the settings.

![The Main Building from the air](docs/media/title.jpg)

|                                                                   |                                                               |
| ----------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Riding past the Main Building at sunset](docs/media/campus.jpg) | ![A green minibus on Queen's Road West](docs/media/night.jpg) |

[Campus and stations](docs/map-review/campus.webp) · [Streets](docs/map-review/streets.webp) · [Shopfronts](docs/map-review/shops.webp)

## Play

Open `Dragon Tiger Hill.html` in a current browser. It is one file and works without a connection. It uses WebGPU if the browser has it, and WebGL 2 if not. Add `?webgl` to the address to force WebGL 2.

|                                | Keyboard and mouse      | Gamepad                              |
| ------------------------------ | ----------------------- | ------------------------------------ |
| Move or steer                  | W A S D                 | Left stick                           |
| Look                           | Mouse                   | Right stick                          |
| Shoot                          | Left mouse button or J  | Right trigger, right bumper in a car |
| Aim                            | Right mouse button or K | Left trigger                         |
| Reload                         | R                       | B                                    |
| Change gun                     | X                       | D-pad up                             |
| Get in, get out, use           | E                       | Y                                    |
| Jump, open umbrella, handbrake | Space                   | A                                    |
| Sprint                         | Shift                   | Right bumper                         |
| Kick                           | Q                       | X                                    |
| Camera                         | C                       | Left bumper                          |
| Get unstuck                    | T                       | Select                               |
| Settings and pause             | Esc                     | Start                                |
| Large map                      | M                       | D-pad left                           |
| Show or hide the key guide     | G                       | D-pad down                           |
| Next line of dialogue          | E, Enter or a click     | Y                                    |
| Skip a scene                   | X                       | D-pad up                             |

Phones get on-screen controls, Start fills the screen where the browser allows it, and the sights settle on the nearest gunman by themselves. Walk over someone you have beaten to take their ammunition.

If something goes wrong, Settings and the error screens have a button that copies a problem report as text. Nothing is sent by itself.

## Build

You need [Bun](https://bun.sh).

```sh
bun install
bun run dev          # http://localhost:5173
bun run check        # the fast checks
bun run verify       # those, plus a build and the browser tests
bun run playthrough  # a bot plays the whole story
bun run package      # writes release/
```

With [Docker](https://www.docker.com) you need nothing else:

```sh
docker compose up --build                   # http://localhost:8080
docker build --target page --output dist .  # writes dist/index.html
```

`bunx playwright install chromium firefox` fetches the browsers for the tests, and `bun run hooks` adds the checks to git.

[Architecture](docs/architecture.md), [performance](docs/performance.md), [library decisions](docs/decisions.md), [quality gates](docs/quality.md) and [design](DESIGN.md) are written down. Coding agents should start at [AGENTS.md](AGENTS.md).

## Notes

This is a personal, non-commercial project. It is not connected with the University of Hong Kong or with any other game. The story borrows its subject from Hong Kong news about cannabis cases. The people, events and businesses in the story are made up. Real shop signs help you find your way around the district. These shops have no part in the story or sponsorship of the game. Names and marks belong to their owners. See [credits](CREDITS.md) for the OpenStreetMap survey and licence.
