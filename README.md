# Dragon Tiger Hill 龍虎山

港大學生麥傑，幫人畫咗幾張水耕菜房嘅通風圖，點知係大麻場。毒販要佢收聲，警察要佢做證人，仲打緊風。

An open-world crime story on and around the University of Hong Kong. Kit Mak is an architecture student who drew ventilation plans for a lettuce farm. It turns out to grow cannabis. The dealers want him quiet, the police want him as a witness, and a typhoon is coming. Trouble makes the storm worse. It is spoken in Cantonese, with English in the settings.

![The Main Building from the air](docs/media/title.jpg)

|                                                                        |                                                               |
| ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| ![A gunfight in the Main Building courtyard](docs/media/courtyard.jpg) | ![A green minibus on Queen's Road West](docs/media/night.jpg) |

## Play

Open `Dragon Tiger Hill.html` in a current browser. It is one file and works without a connection. Chrome, Edge and Safari use WebGPU where they can; other browsers use WebGL 2. Add `?webgl` to the address to force WebGL 2.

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
| Map, settings and pause        | M or Esc                | Start                                |
| Show or hide the key guide     | G                       | D-pad down                           |
| Next line of dialogue          | E, Enter or a click     | Y                                    |
| Skip a scene                   | X                       | D-pad up                             |

Phones get on-screen controls and the sights settle on the nearest gunman by themselves. Walk over someone you have beaten to take their ammunition.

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

`bunx playwright install chromium` fetches the browser for the tests, and `bun run hooks` adds the checks to git.

[Architecture](docs/architecture.md), [performance](docs/performance.md), [library decisions](docs/decisions.md), [quality gates](docs/quality.md) and [design](DESIGN.md) are written down. Coding agents should start at [AGENTS.md](AGENTS.md).

## Put it on the web

`bun run build:web` writes the game to `dist-web/` as separate files, because Cloudflare refuses any file over 25 MiB and the single page is about 60 MB. `wrangler.jsonc` describes it as a Cloudflare Worker that only serves files. For Workers, set the build command to `bun run build:web` and the deploy command to `npx wrangler deploy`. For Pages, use the same build command and the output directory `dist-web`.

## Licence

AGPL-3.0-or-later. Assets by other people are listed in [CREDITS.md](CREDITS.md).

This is a private, non-commercial project. It is not connected with the University of Hong Kong or with any other game. The story borrows its subject from Hong Kong news about cannabis cases. Every person, shop and event in it is made up.
