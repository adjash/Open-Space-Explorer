# Open Space Explorer

Dig for ore on a little island planet, sell it to Rusty at the Forge, build a launch pad, and turn a plastic bottle into a rocket that can reach orbit.

## Run it

```sh
nvm use        # Node 26, from .nvmrc
pnpm install
pnpm dev       # opens the game in your browser
```

`pnpm test-world` opens a separate flat map with everything unlocked, for [trying new things](Docs/11-test-world.md) without touching the real game. `pnpm test` checks that the game still works. `pnpm build` writes a static version to `dist/`, which any web host can serve.

## Controls

| On foot                                        |                                       |
| ---------------------------------------------- | ------------------------------------- |
| Walk, run, jump                                | WASD, Shift, Space (hold for jetpack) |
| Dig                                            | Left mouse                            |
| Talk, open shop, use pad                       | E                                     |
| Build or upgrade the launch pad                | Hold B at the launch site             |
| Mole Taxi back to town (keeps 15% of your bag) | Hold R                                |
| Field guide, star map                          | H, M                                  |

| Flying                                 |          |
| -------------------------------------- | -------- |
| Tilt                                   | WASD     |
| Engine on/off, drop boosters           | X, Space |
| Autopilot (once bought), speed up time | G, T     |
| Recover the rocket                     | Enter    |

### Xbox controller

Connect it, click on the game, then press any button. On-screen prompts switch to match whatever you touched last.

**On a Mac, Firefox can't see Xbox controllers over a cable** ([Firefox bug 1609068](https://bugzilla.mozilla.org/show_bug.cgi?id=1609068)). Either:

- connect it by Bluetooth: unplug it, hold the pair button until the Xbox logo flashes quickly, then pick it in System Settings > Bluetooth ([Apple's steps](https://support.apple.com/111101)), or
- keep the cable and play in Safari or Chrome.

The field guide in the game says whether a controller was found.

| On foot                         |                                                          |
| ------------------------------- | -------------------------------------------------------- |
| Walk, look, run                 | Left stick, right stick, hold LB or click the left stick |
| Dig                             | RT                                                       |
| Jump, jetpack                   | A                                                        |
| Talk, open shop, use pad        | X                                                        |
| Build or upgrade the launch pad | Hold Y                                                   |
| Mole Taxi                       | Hold D-pad down                                          |
| Field guide, star map           | Menu, View                                               |

| Flying                   |                               |
| ------------------------ | ----------------------------- |
| Tilt, zoom               | Left stick, D-pad up and down |
| Engine, drop boosters    | X, A                          |
| Autopilot, speed up time | Y, RB                         |
| Recover the rocket       | B                             |

In menus: D-pad or left stick to move, A to pick, B to close, LB and RB to change tabs.

Browsers only allow sound after a click or key press, so click once if the game is silent.

## If it runs slowly

The game lowers its drawing resolution by itself when frames take too long. To choose yourself, open the field guide and set Graphics to Sharpest or Fastest.

## Change the game

The [Docs](Docs/README.md) folder explains how to change colours, movement, objects, collision, scenes, rockets and more, with worked examples.

## Where things are

```
src/main.js     starts the game
src/data.js     all tuning: planets, ores, tools, gear, rocket parts, pads, goals and their hints
src/game/       what happens when you play: walking, digging, flying, shops, saving
src/world/      the island: diggable ground, ore, sky, sea, plants, smoke
src/models/     every model, built in code
src/graphics/   materials, textures and ink lines, with the shaders in their own folder
src/interface/  menus, Xbox controller and sound
src/styles/     how the menus, HUD and title screen look, one file per area
src/test-world/ a separate map for trying new things, left out of the real game
tests/          automatic checks, run with pnpm test
```

[How it works](Docs/02-how-it-works.md) lists every file.

Progress saves in the browser (localStorage). Use "Start over" on the title screen to wipe it.

To add a planet, fill in one of the `soon` entries in `PLANETS` with the same fields as `home` (layers, ores, gravity, radius). Travel between planets is the next feature to build.

## Credits

- [three.js](https://threejs.org), MIT
- Textures: photos from [Poly Haven](https://polyhaven.com), CC0, with ink lines added (`public/textures/README.md`)
- Sounds: SFX Kit by Wyzowl, CC0 (`public/sounds/LICENSE-CC0.txt`). Engine rumble is synthesised.
- Fonts: Lilita One and Fredoka, SIL Open Font License
