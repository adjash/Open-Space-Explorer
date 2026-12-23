# Open Space Explorer

Dig for ore on a little island planet, sell it to Rusty at the Forge, build a launch pad, and turn a plastic bottle into a rocket that can reach orbit.

## Run it

```sh
nvm use        # Node 26, from .nvmrc
pnpm install
pnpm dev       # opens the game in your browser
```

`pnpm test` checks that the game still works. `pnpm build` writes a static version to `dist/`, which any web host can serve.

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

Plug it in or pair it, then press any button. On-screen prompts switch to match whatever you touched last.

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
src/data.js     all tuning: planets, ores, tools, gear, rocket parts, pads, goals and their hints
src/terrain.js  diggable ground (density grid, surface nets) and ore veins
src/flight.js   rocket physics, steering guide, autopilot, height estimate
src/models.js   every model, built in code
src/toon.js     inked materials, outlines, shape helpers, noise
src/surfaces.js wood, rust, rock and grass textures
src/picture.js  ink lines, corner shadows and colour grading on the finished frame
src/pacing.js   keeps the time between frames even on fast screens
src/solid.js    the shapes of rocks and ore lumps that you bump into and stand on
src/swing.js    how the shovel and pickaxe move
src/world.js    sky, ocean planet, clouds, plants, smoke
src/gamepad.js  Xbox controller, and the button names shown in prompts
src/ui.js       panels, HUD and hints
src/main.js     game loop, player, shops, launches, saving
tests/          automatic checks, run with pnpm test
```

Progress saves in the browser (localStorage). Use "Start over" on the title screen to wipe it.

To add a planet, fill in one of the `soon` entries in `PLANETS` with the same fields as `home` (layers, ores, gravity, radius). Travel between planets is the next feature to build.

## Credits

- [three.js](https://threejs.org), MIT
- Textures: photos from [Poly Haven](https://polyhaven.com), CC0, with ink lines added (`public/textures/README.md`)
- Sounds: SFX Kit by Wyzowl, CC0 (`public/sounds/LICENSE-CC0.txt`). Engine rumble is synthesised.
- Fonts: Lilita One and Fredoka, SIL Open Font License
