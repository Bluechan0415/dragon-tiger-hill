# Design

## The idea

Hong Kong street nameplates are white enamel with a black border, and the ones at junctions end in arrows that point down the street. The interface is built from those plates. Buttons that move the story forward are arrow plates. Everything else is a plain plate or nothing at all.

## Tokens

| Token    | Value     | Used for                                             |
| -------- | --------- | ---------------------------------------------------- |
| `enamel` | `#f3f3ee` | plate faces, text over the scene                     |
| `soot`   | `#15120f` | plate borders and text                               |
| `tram`   | `#0e5a45` | switches, sliders and ticks in the pause menu        |
| `taxi`   | `#c3201a` | the signal badge, arrest, damage                     |
| `sodium` | `#ffb454` | objectives in the world, on the map and in the title |
| `led`    | `#ff3b22` | the speed display only, as on a green minibus        |

Type is Barlow Semi Condensed for the interface, chosen because it descends from highway lettering. Chiron Hei HK sets Chinese in Hong Kong glyph forms. Dela Gothic One is for headings, notices and big numbers: the signal, speed and ammunition.

## Rules

- A plate has a 3px soot border, a 3px radius and no shadow.
- No blur, no gradients behind text during play, no coloured glow except on the LED digits.
- During play, the signal badge landing is the one moment of unprompted motion.
- The ring around the small map shows your health and turns `taxi` red when low. The `enamel` notch on it marks how far health recovers on its own. Body armour is a thinner steel-blue ring outside it, visible only while you have some left.
- The sights are four soot-edged ticks that turn `taxi` red over someone who can be hit. The gun and its rounds sit bottom right, in the same type as the speed.
- A boss has only his name over his head, small and light with a soft dark edge and no plate, and once hurt a thin `taxi` red line of health. It shows when he is close or the sights are near him, fades with distance, hides behind walls, and never covers the sights or other text.
- Touch targets sit inside the safe area and are at least 48px with 8px between them. The two under the thumb are 64 to 76px, depending on screen height.
- On a phone, the map stays in its corner and everything else makes room for it. At most four keys sit under the right thumb: two large ones at the edge, each with a small one beside it. Anything seldom needed sits along the top left, and getting on or in uses the plate in the middle.
- Each phone key shows an icon and a word unless the icon is clear on its own, as with pause. A key is shown only while it does something.
- Chinese and English appear together on the title and on street nameplates. Everything else is in the chosen language.
- React components contain no effects. Canvas and gesture code attaches through ref callbacks that return their own cleanup.
