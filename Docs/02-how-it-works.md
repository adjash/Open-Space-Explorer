# 2. How it works

The game is plain JavaScript. [three.js](https://threejs.org/docs/) draws the 3D world, HTML and CSS draw the menus, and [Vite](https://vite.dev) runs and builds it. There is no game engine or framework.

## Files

| Folder or file          | What is in it                                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/main.js`           | Starts the game                                                                                             |
| `src/data.js`           | Numbers and text: planets, ores, tools, upgrades, rocket parts, pads, goals                                 |
| `src/maths.js`          | Small sums used everywhere, random numbers and noise                                                        |
| `src/game/`             | What happens when you play                                                                                  |
| `src/world/`            | The island and everything on it                                                                             |
| `src/models/`           | The shapes of buildings, people, tools, rockets and plants, built in code                                   |
| `src/graphics/`         | How things are drawn: materials, textures, ink lines                                                        |
| `src/graphics/shaders/` | Code that runs on the graphics card, one file for each thing it draws                                       |
| `src/interface/`        | Menus, controller and sound                                                                                 |
| `src/styles/`           | How menus, HUD and title screen look                                                                        |
| `src/test-world/`       | A separate map for trying new things. See [Test world](11-test-world.md)                                    |
| `index.html`            | The empty HUD, menu and title screen elements                                                               |
| `public/`               | Sound files, and surface photos with ink lines                                                              |
| `tests/`                | Automatic checks, run with `pnpm test`. See [Test your changes](10-upgrades-and-fixes.md#test-your-changes) |

### `src/game/`

| File                    | What is in it                                                    |
| ----------------------- | ---------------------------------------------------------------- |
| `game.js`               | The `Game` class: setup, modes, money, saving and the frame loop |
| `walking.js`            | Walking, jumping, swimming and the jetpack                       |
| `collisions.js`         | What you can't walk through                                      |
| `digging.js`            | Digging the ground and mining ore                                |
| `places.js`             | What you can do where you stand, building the pad, the taxi      |
| `markers.js`            | Floating labels, and where the goal marker points                |
| `flying.js`             | A flight, from countdown to landing                              |
| `flight-physics.js`     | Rocket physics, steering guide, autopilot                        |
| `flight-display.js`     | Height, fuel and the steering dial                               |
| `view.js`               | Camera, light, shadows and the tool in your hands                |
| `tool-swing.js`         | How the shovel and pickaxe move                                  |
| `keyboard-and-mouse.js` | Turns keys and mouse into actions                                |

### `src/world/`

| File                           | What is in it                                                               |
| ------------------------------ | --------------------------------------------------------------------------- |
| `terrain.js`                   | `Terrain`: the island's shape, and digging into it                          |
| `ground-mesh.js`               | Turns the ground into a smooth surface                                      |
| `ground-material.js`           | How the ground looks                                                        |
| `ores.js`                      | `Ores`: ore in the ground                                                   |
| `sky.js`                       | `Sky`: sky, sea, and the glow around the planet                             |
| `scenery.js`, `plant-kinds.js` | `Scenery`: plants, rocks and clouds. The second file lists what grows where |
| `particles.js`                 | `Puffs`: smoke, dust and sparks                                             |
| `solid-shapes.js`              | The shapes of rocks and ore that you bump into and stand on                 |

### `src/graphics/` and `src/interface/`

| File                              | What is in it                                                   |
| --------------------------------- | --------------------------------------------------------------- |
| `graphics/materials.js`           | Inked materials and outlines                                    |
| `graphics/shapes.js`              | Shapes to build models from                                     |
| `graphics/surfaces.js`            | What things are made of: wood, rust, stone, cloth and so on     |
| `graphics/noise-textures.js`      | Ready-made random patterns for the shaders                      |
| `graphics/shaders.js`             | Pieces that the shaders share                                   |
| `graphics/picture.js`             | Finishes every frame: ink lines, corner shadows, colour grading |
| `graphics/frame-pacing.js`        | Keeps the time between frames even on fast screens              |
| `interface/menus.js`              | Menus, HUD text and messages                                    |
| `interface/controller.js`         | Xbox controller, and the button names shown on screen           |
| `interface/controller-support.js` | Evens out how browsers report controllers                       |
| `interface/sound.js`              | Sounds                                                          |

### `src/styles/`

`main.css` loads the others in order. `index.html` loads `main.css`.

| File                | What is in it                                               |
| ------------------- | ----------------------------------------------------------- |
| `base.css`          | Main colours, fonts and the UI size                         |
| `controls.css`      | Buttons, bars, sliders, dropdowns and key names             |
| `hud.css`           | What you see while walking                                  |
| `flight.css`        | What you see while flying                                   |
| `messages.css`      | Tips, big words and the fade to dark                        |
| `menus.css`         | The menu window: header, middle and footer                  |
| `menu-contents.css` | What goes in a menu: tabs, shop rows, star map, field guide |
| `title.css`         | The title screen                                            |

Rules are nested: a rule inside `#goal { }` only affects things inside the goal box, and `&.pulse` means the goal box itself while it has the class `pulse`. This is ordinary CSS, so there is nothing to install.

## Shaders

A shader is a small program that the graphics card runs. They are in `src/graphics/shaders/`, written in a language called GLSL. The names say what each one does:

- `sky.vert.glsl` runs once for every corner of a shape, and decides **where** it goes on the screen.
- `sky.frag.glsl` runs once for every pixel, and decides its **colour**. Start reading at `main()`, at the bottom.
- Files without `vert` or `frag`, such as `noise.glsl`, are shared. `#include <game/noise>` puts one in.
- `toon` and `ground` add to three.js's own material. `materials.js` and `ground-material.js` say where each piece goes.

Values that change, such as `uTime`, come from JavaScript and start with `u`. Values that start with `v` go from the `vert` file to the `frag` file.

## Start-up

1. `index.html` loads `src/main.js`, which creates one `Game` (`src/game/game.js`).
2. `load()` builds the ground, ore, sky and plants, then places the buildings.
3. The Play button calls `begin()`.
4. From then on, `frame(dt)` runs once per screen refresh.

## The frame loop

`frame(dt)` in `game.js` does this every time:

1. Read the controller.
2. Run the current **mode** (see below).
3. Update light, fog, the held tool, shopkeepers, particles, plants and sky.
4. Draw.

`dt` is the time since the last frame, in seconds. Multiply movement by it (`x += speed * dt`), so the game runs at the same speed on every computer.

Most files in `src/game/` are plain functions that receive `game`, such as `walk(game, dt)`. `frame()` calls the ones for the current mode.

## Modes

`game.mode` says what the player is doing.

| Mode     | Meaning                     | Starts in             | Ends in                   |
| -------- | --------------------------- | --------------------- | ------------------------- |
| `title`  | Title screen                | constructor           | `begin()`                 |
| `walk`   | On foot                     | `begin()`, `closed()` | `panelMode()`, `launch()` |
| `panel`  | A menu is open              | `panelMode()`         | `closed()`, `launch()`    |
| `flight` | In the rocket               | `launch()`            | `land()`, `endFlight()`   |
| `landed` | Short pause after touchdown | `land()`              | `endFlight()`             |

## The objects on `game`

| Name                                                 | What it is                                                                 |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| `game.state`                                         | The save: money, bag, gear, rocket, goals, settings                        |
| `game.player`                                        | The player: `pos`, `vel`, `yaw`, `pitch`, `ground`                         |
| `game.keys`                                          | Keys held down, such as `game.keys.KeyW`                                   |
| `game.scene`, `game.camera`                          | The three.js scene and camera                                              |
| `game.terrain`, `game.ores`                          | The ground and the ore                                                     |
| `game.plants`, `game.puffs`, `game.sky`              | Scenery, particles, sky                                                    |
| `game.forge`, `game.shop`, `game.pad`, `game.rocket` | Models in the world                                                        |
| `game.ui`                                            | Menus and messages                                                         |
| `game.flight`                                        | The current flight, if any                                                 |
| `game.at`                                            | Which place the player can use now: `"forge"`, `"shop"`, `"pad"` or `null` |

## Positions and units

- 1 unit is 1 metre. Positions are `x, y, z`, and **y is up**.
- `(0, 0)` is the middle of town. Town ground is at `y = 6` and the sea is at `y = 0`.
- The island is 192 m square, so x and z run from -96 to 96.
- The player starts at `(0, 9)` looking towards negative z. The launch site is at positive z.
- Angles are in radians. `Math.PI` is half a turn.
- Colours are written `0xff5a4d` in JavaScript, which is `#ff5a4d` in CSS.

## Saves

The save is one piece of JSON in the browser's `localStorage`, under the name in `SAVE_KEY` at the top of `game.js`.

- `newSave()` in `game.js` lists everything saved, with starting values. Anything you put on `game.state` is saved.
- It saves every 8 seconds, when a menu closes and when a flight ends.
- `edits` is every hole dug. Holes are dug again on load, which rebuilds the tunnels.
- `ore` is a list of mined ore numbers.
- The names inside the save, such as `vol` and `gfx`, must stay as they are, or players lose what was stored under them.

Read [Protect saves](10-upgrades-and-fixes.md#protect-saves) before you change the shape of the save, the ground or the ore list.
