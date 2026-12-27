# 10. Upgrades and fixes

## Check the game after a change

Run the [tests](#test-your-changes) first. Then spend three minutes on this:

1. `pnpm build` finishes without errors.
2. The browser console shows no red errors.
3. Walk, jump, and dig dirt and ore.
4. Sell at the Forge and buy something.
5. Build a pad, fit a rocket, launch and land.
6. Reload. Money, holes and position are still there.
7. Load an **old** save too, if you changed anything in the save.

The [cheats](01-getting-started.md#cheats-for-testing) make this quicker.

## Test your changes

```sh
pnpm test          # runs everything once, in about 20 seconds
pnpm test:watch    # keeps running, and re-tests as you save files
```

A failed test names the thing that broke, such as "the player can't walk through the Forge".

| File in `tests/`         | What it checks                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------- |
| `data.test.js`           | Ores, tools, parts and goals are complete                                              |
| `maths.test.js`          | Small sums, random numbers and noise                                                   |
| `shapes.test.js`         | Shapes, and joining them into models                                                   |
| `shaders.test.js`        | The shaders find the pieces they share                                                 |
| `surfaces.test.js`       | Materials, textures, rocks and crystals                                                |
| `solid-shapes.test.js`   | Bumping into rocks and ore                                                             |
| `frame-pacing.test.js`   | Even time between frames                                                               |
| `tool-swing.test.js`     | Shovel and pickaxe movement                                                            |
| `terrain.test.js`        | The island, digging, saving holes, ore                                                 |
| `world.test.js`          | Plants, particles, sky                                                                 |
| `flight-physics.test.js` | Rocket physics, and that the best rocket can still reach orbit                         |
| `models.test.js`         | Every model builds and has a sensible size                                             |
| `controller.test.js`     | Controller buttons, sticks and menus                                                   |
| `game.test.js`           | The whole game: walking, collision, digging, selling, buying, launching, orbit, saving |
| `test-world.test.js`     | The test world, and that it leaves the real game alone                                 |

The tests have no screen or speakers. They can't tell you that a colour is wrong, the ground turned white, a sound is missing or the game is slow, so still look at the game yourself.

Some tests describe today's rules, such as the $36 bottle rocket. If you change a rule on purpose, change its test in the same commit.

To test something new, add to `game.test.js`:

```js
test("the player starts with no money", () => {
  expect(game.state.money).toBe(0);
});
```

`run(game, 2)` plays 2 seconds, `hold(game, "KeyW", 1)` holds a key for 1 second, `press("KeyE")` taps one and `click("sell:all")` presses a menu button.

## Update packages

```sh
git checkout -b update-packages
pnpm outdated           # what is behind
pnpm update             # small, safe updates
pnpm test               # then pnpm dev, and run the checks above
```

`pnpm update --latest` also takes big updates. Do one package at a time: `pnpm add three@latest`.

| Package               | Risk     | Check                                     |
| --------------------- | -------- | ----------------------------------------- |
| `three`               | **High** | Everything visual. See below              |
| `vite`                | Low      | `pnpm dev` and `pnpm build`               |
| Fonts                 | Very low | Titles and menus                          |
| `vitest`, `happy-dom` | Very low | `pnpm test`. Players never download these |

**three.js** often changes between versions, even small-looking ones. Read its [migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide) first. The game adds to three.js's own graphics code by name: search for `addCode(` in `src/`. If three.js renames a piece, the game stops with an error that names it. Smaller changes give **no error**, and an effect just disappears. After an update, compare these with the old version:

- Wood, rust, stone and grass show their textures, and light looks slightly stepped.
- Leaves have gaps between them, not solid squares.
- Ground has grass, paths and coloured layers, not plain white.
- Caves are dark, and glowcore specks shine.
- Everything has an ink outline.
- Shadows are present.

To go back:

```sh
git restore package.json pnpm-lock.yaml && pnpm install
```

## Update Node

1. `nvm install node` installs the newest version and prints its number.
2. Put the main number, such as `28`, in `.nvmrc`.
3. `nvm use`, `pnpm install`, `pnpm build`.

Always commit `pnpm-lock.yaml`. Never commit `node_modules` or `dist`.

## Protect saves

| Change                                                             | Effect on old saves               | What to do                                                                                                    |
| ------------------------------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Prices, speeds, text, colours                                      | None                              | Nothing                                                                                                       |
| New top-level value in `newSave()`                                 | None                              | Nothing, it is filled in                                                                                      |
| New value **inside** `gear`, `fit`, `owned` or `stats`             | Missing, which can break the game | Fill it in inside `read()`, as in [Add an upgrade](03-content-and-balance.md#add-an-upgrade), or use `\|\| 0` |
| New ore at the end of `ores`                                       | None                              | Nothing                                                                                                       |
| Reordering ores, or changing `veins`, `depth`, `surface` or `seed` | The wrong ore is marked as mined  | New save name                                                                                                 |
| Changing the ground shape                                          | Old holes are in odd places       | New save name                                                                                                 |
| Reordering tools, parts or pads                                    | Players own the wrong thing       | Only add to the end                                                                                           |
| Adding a goal in the middle                                        | Progress shifts by one            | Add to the end                                                                                                |

**New save name.** Change `SAVE_KEY` at the top of `game.js` to `"open-space-explorer-2"`. Everyone starts again, and the old save stays in the browser, unused.

## Keep it fast

The aim is 60 frames per second, which is 16 ms per frame. On Automatic, the game lowers its resolution when frames stay above 19.5 ms (`tune()` in `game.js`). On a 120 Hz screen that keeps missing frames, it settles on an even 60 (`src/graphics/frame-pacing.js`), because uneven frames look jittery.

To see what is being drawn, paste this in the console:

```js
game.renderer.info.render; // calls and triangles in the last frame
```

Rules that keep it quick:

- **Many copies:** use `InstancedMesh`, or `PLANT_KINDS` for plants. Never add hundreds of separate models.
- **One object, one `Kit`:** a `Kit` joins its shapes into a single mesh. An outline doubles it.
- **Big models:** pass fewer segments, such as `ball(0.1, 1, 1, 1, 8)`.
- **Shadows:** drawing them costs about as much as the rest of the picture, so they are only redrawn after a few steps or when the ground, plants, ore, pad or rocket change (`shadowsAreOld()` in `view.js`). If you add something else that moves and casts a shadow, add it to the list there.
- **First appearance:** everything in the scene when the game loads is prepared behind the loading screen (`warmUp()` in `picture.js`). Something with a new material that is added later causes a short stop the first time it is seen, so reuse the existing materials.
- **Shaders:** a `frag` file runs millions of times per frame. Skip work that will not show with an `if`, as `groundColor()` does.
- **Lights:** each `PointLight` slows down every material. Glowing colours are free.
- **In `frame()`:** avoid creating objects or changing HTML every frame. The game compares the text first and only updates it when it changed.
- **Shadows:** set `castShadow = false` on small things.
- **Removing for good:** call `geometry.dispose()` as well as `scene.remove()`.

To find what is slow, record a few seconds in Chrome's Performance tab.

## Common problems

| Problem                                          | Likely cause                                                                                 |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Blank page                                       | A code error. Open the console (Cmd+Option+J). The first red line names the file             |
| `pnpm: command not found` or a version error     | Run `nvm use` first                                                                          |
| Loading bar stops                                | An error in `load()`, often in a new model                                                   |
| Nothing happens after opening a menu             | `panelMode()` ran, but no menu was shown                                                     |
| New object is invisible                          | Not added to the scene, or under the ground. Set its height with `this.terrain.height(x, z)` |
| New object can be walked through                 | It needs [collision](06-world-and-objects.md#collision)                                      |
| Player is stuck or pushed about                  | Two colliders overlap, or one covers the spawn point `(0, 9)`                                |
| New upgrade shows `NaN` or an error on old saves | Missing value in the save. See [Protect saves](#protect-saves)                               |
| `{jump}` shows as plain text                     | The name is not in `CONTROL_NAMES`, or the text skipped `input.text()`                       |
| Everything after a point in a line does nothing  | A `//` comment inside a long line switches off the rest of it. Use `/* */`                   |
| Ground turned white or black                     | An error in the graphics code. Look for "Shader Error" in the console                        |
| No sound                                         | Click once. Browsers block sound until then                                                  |
| Changes don't appear                             | Check `pnpm dev` is running in the right folder, then reload with Cmd+Shift+R                |

**Undo everything since your last commit:** `git restore .` (this cannot be undone). **Find when something broke:** `git log --oneline`, then `git checkout <id>` to try an older version, and `git checkout main` to come back.

## Keep these docs right

When you change something a guide describes, update the guide in the same commit. If you add a guide, link it from the [index](README.md).
