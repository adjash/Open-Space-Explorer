# Open Space Explorer

Dig for ore on a little island planet, sell it to Rusty at the Forge, build a launch pad, and turn a plastic bottle into a rocket that can reach orbit.

## Run it

```sh
nvm use        # Node 26, from .nvmrc
pnpm install
pnpm dev       # opens the game in your browser
```

`pnpm build` writes a static version to `dist/`, which any web host can serve.

## Controls

| On foot | |
| --- | --- |
| Walk, run, jump | WASD, Shift, Space (hold for jetpack) |
| Dig | Left mouse |
| Talk, open shop, use pad | E |
| Build or upgrade the launch pad | Hold B at the launch site |
| Mole Taxi back to town (keeps 15% of your bag) | Hold R |
| Field guide, star map | H, M |

| Flying | |
| --- | --- |
| Tilt | WASD |
| Engine on/off, drop boosters | X, Space |
| Autopilot (once bought), speed up time | G, T |
| Recover the rocket | Enter |

## Where things are

```
src/data.js     all tuning: planets, ores, tools, gear, rocket parts, pads, goals and their hints
src/terrain.js  diggable ground (density grid, surface nets) and ore veins
src/flight.js   rocket physics, steering guide, autopilot, height estimate
src/models.js   every model, sculpted in code from rounded shapes
src/toon.js     cel shading, ink outlines, shape helpers, noise
src/world.js    sky, ocean planet, clouds, plants, smoke
src/ui.js       panels, HUD and hints
src/main.js     game loop, player, shops, launches, saving
```

Progress saves in the browser (localStorage). Use "Start over" on the title screen to wipe it.

To add a planet, fill in one of the `soon` entries in `PLANETS` with the same fields as `home` (layers, ores, gravity, radius). Travel between planets is the next feature to build.

## Credits

- [three.js](https://threejs.org), MIT
- Sounds: SFX Kit by Wyzowl, CC0 (`public/sounds/LICENSE-CC0.txt`). Engine rumble is synthesised.
- Fonts: Lilita One and Fredoka, SIL Open Font License
