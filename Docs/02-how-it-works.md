# 2. How it works

The game is plain JavaScript. [three.js](https://threejs.org/docs/) draws the 3D world, HTML and CSS draw the menus, and [Vite](https://vite.dev) runs and builds it. There is no game engine or framework.

## Files

| File               | What is in it                                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `src/data.js`      | Numbers and text: planets, ores, tools, upgrades, rocket parts, pads, goals                                 |
| `src/main.js`      | The `Game` class: input, walking, collision, digging, flying, saving, the frame loop                        |
| `src/terrain.js`   | `Terrain` (diggable ground) and `Ores`                                                                      |
| `src/world.js`     | `Sky` (sky and sea), `Scenery` (plants and clouds), `Puffs` (particles)                                     |
| `src/models.js`    | Every 3D model, built in code                                                                               |
| `src/toon.js`      | Inked materials, outlines, shape helpers, small maths helpers                                               |
| `src/surfaces.js`  | What things are made of: wood, rust, stone, cloth and so on                                                 |
| `src/picture.js`   | Finishes every frame: ink lines, corner shadows, colour grading                                             |
| `src/pacing.js`    | Keeps the time between frames even on fast screens                                                          |
| `src/solid.js`     | The shapes of rocks and ore lumps that you bump into and stand on                                           |
| `src/swing.js`     | How the shovel and pickaxe move                                                                             |
| `src/flight.js`    | Rocket physics, steering guide, autopilot                                                                   |
| `src/ui.js`        | Menus, HUD text and messages                                                                                |
| `src/gamepad.js`   | Xbox controller, and the button names shown on screen                                                       |
| `src/audio.js`     | Sounds                                                                                                      |
| `src/style.css`    | How menus and HUD look                                                                                      |
| `index.html`       | The empty HUD, menu and title screen elements                                                               |
| `public/sounds/`   | Sound files                                                                                                 |
| `public/textures/` | Surface photos with ink lines                                                                               |
| `tests/`           | Automatic checks, run with `pnpm test`. See [Test your changes](10-upgrades-and-fixes.md#test-your-changes) |

## Start-up

1. `index.html` loads `src/main.js`, which creates one `Game`.
2. `load()` builds the ground, ore, sky and plants, then places the buildings.
3. The Play button calls `begin()`.
4. From then on, `frame(dt)` runs once per screen refresh.

## The frame loop

`frame(dt)` in `main.js` does this every time:

1. Read the controller.
2. Run the current **mode** (see below).
3. Update light, fog, the held tool, shopkeepers, particles, plants and sky.
4. Draw.

`dt` is the time since the last frame, in seconds. Multiply movement by it (`x += speed * dt`), so the game runs at the same speed on every computer.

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

The save is one piece of JSON in the browser's `localStorage`, under the name in `SAVE_KEY` at the top of `main.js`.

- `newSave()` in `main.js` lists everything saved, with starting values. Anything you put on `game.state` is saved.
- It saves every 8 seconds, when a menu closes and when a flight ends.
- `edits` is every hole dug. Holes are dug again on load, which rebuilds the tunnels.
- `ore` is a list of mined ore numbers.
- The names inside the save, such as `vol` and `gfx`, must stay as they are, or players lose what was stored under them.

Read [Protect saves](10-upgrades-and-fixes.md#protect-saves) before you change the shape of the save, the ground or the ore list.
