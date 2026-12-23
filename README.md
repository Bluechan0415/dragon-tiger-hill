# Dragon Tiger Hill 龍虎山

外賣仔踩住綿羊仔，身上有兩個失竊玉印，打風都打到嚟。你搞得越大鑊，個風就越大。

An open-world game about a delivery rider on and around the University of Hong Kong. The police response is measured in typhoon signals, and causing trouble makes the storm worse. It is spoken in Cantonese, with English in the settings.

![The Main Building from the air](docs/media/title.jpg)

|                                                         |                                                     |
| ------------------------------------------------------- | --------------------------------------------------- |
| ![Auntie Lin outside her café](docs/media/dialogue.jpg) | ![Queen's Road West at night](docs/media/night.jpg) |

## Play

Open `Dragon Tiger Hill.html` in a current browser. It is one file and works without a connection. Chrome, Edge and Safari use WebGPU where they can; other browsers use WebGL 2. Add `?webgl` to the address to force WebGL 2.

|                                | Keyboard | Gamepad      |
| ------------------------------ | -------- | ------------ |
| Move or steer                  | W A S D  | Left stick   |
| Look                           | Mouse    | Right stick  |
| Get in, get out, use           | E        | Y            |
| Jump, open umbrella, handbrake | Space    | A            |
| Sprint                         | Shift    | Right bumper |
| Camera                         | C        | Left bumper  |
| Map and pause                  | M or Esc | Start        |

Phones get on-screen controls. If it runs slowly, choose a lower graphics level in the pause menu.

## Build

You need [Bun](https://bun.sh).

```sh
bun install
bun run dev        # http://localhost:5173
bun run check      # the fast checks
bun run verify     # those, plus a build and the browser tests
bun run package    # writes release/
```

`bunx playwright install chromium` fetches the browser for the tests, and `bun run hooks` adds the checks to git.

[Architecture](docs/architecture.md), [library decisions](docs/decisions.md), [quality gates](docs/quality.md) and [design](DESIGN.md) are written down. Coding agents should start at [AGENTS.md](AGENTS.md).

## Licence

AGPL-3.0-or-later. Assets by other people are listed in [CREDITS.md](CREDITS.md).

This is a private, non-commercial project. It is not connected with the University of Hong Kong or with any other game.
