# 9. Screen, sound and effects

These examples are for code in `src/game/`, where `game` is the game. Inside the `Game` class, in `game.js`, write `this` instead of `game`.

## Messages

| To show                          | Call                                                      |
| -------------------------------- | --------------------------------------------------------- |
| A tip in the bottom left         | `game.ui.tip("Title", "Text with {jump} in it.")`         |
| A tip shown only once per save   | `game.ui.once("my-id", "Title", "Text")`                  |
| Big text in the middle           | `game.ui.big("Well done", "Smaller line", 2)` (2 seconds) |
| A short line under the crosshair | `game.warn = ["Not here", game.time + 1.2]`               |

`game.ui.once` needs a different id for each tip. `{jump}`, `{use}` and the rest are listed in `CONTROL_NAMES` in `controller.js`. They work in tips, menus, goals and prompts, but not in `ui.big`: use `input.text("...")` there.

## Add a HUD item

Example: a depth record.

1. The element. In `index.html`, find:

```html
<div id="depth"></div>
```

Add after it:

```html
<div id="deepest"></div>
```

2. The style. In `src/styles/hud.css`, find:

```text
#cross {
```

Add before it:

```css
#deepest {
  position: absolute;
  top: 50px;
  left: 50%;
  transform: translateX(-50%);
  color: var(--yel);
  font-weight: 600;
  text-shadow:
    0 0 4px var(--ink),
    0 2px 0 var(--ink);
}
```

3. The value. In `src/game/places.js`, find:

```text
if (depth > 6)
```

Add before it:

```js
if (depth > (state.deepest || 0) + 1) state.deepest = Math.floor(depth);
findElement("#deepest").textContent =
  depth > 1.5 ? `Deepest: ${state.deepest || 0} m` : "";
```

Anything on `game.state` is saved, so the record survives a reload. `|| 0` covers saves made before it existed.

Items inside `#hud` show while walking. Put flight items inside `#flight`. HUD items ignore clicks, so buttons belong in [menus](07-scenes-and-planets.md#add-a-menu).

## Sounds

Play one with `audio.play(name, volume, speed)`:

```js
audio.play("goal"); // normal
audio.play("pop", 0.5, 1.3); // half volume, higher pitch
```

The built-in names are the `names` list at the top of `src/interface/sound.js`.

To add one:

1. Put `laser.mp3` in `public/sounds/`.
2. Add `"laser"` to `names` in `src/interface/sound.js`.
3. Call `audio.play("laser")`.

To replace one, save your file over the old one with the same name. A missing file is silent and does not cause an error.

Check the licence before adding sounds. The current ones are CC0, which allows any use. [Kenney](https://kenney.nl/assets) and [Freesound](https://freesound.org) (filter by CC0) are good sources.

`audio.engine(volume, pitch)` and `audio.drill(volume)` are constant noises. They keep going until you call them with 0.

**Music.** There is none yet. The simplest way is an `<audio loop>` element that you start in `begin()`, because browsers only allow sound after a click or key press. Set its volume in `UI`'s constructor, next to `audio.set`, so the Volume slider controls it.

## Particles

`Puffs` in `src/world/particles.js` draws smoke, dust, sparks and flying ore.

A burst in all directions:

```js
game.puffs.burst(position, count, colour, speed, size, seconds, options);
game.puffs.burst(game.player.pos, 20, [0xffffff, 0xffc933], 5, 0.15, 0.8, {
  gravity: 9,
});
```

A single puff:

```js
game.puffs.add(position, velocity, size, seconds, colour, options);
game.puffs.add(game.player.pos, new Vector3(0, 2, 0), 0.3, 2, 0xf2ecff, {
  grow: 2,
});
```

| Option    | Meaning                                                               | Normally |
| --------- | --------------------------------------------------------------------- | -------- |
| `gravity` | 0 floats, 9 falls                                                     | 0        |
| `drag`    | How quickly it slows down                                             | 1.5      |
| `grow`    | How much it swells                                                    | 1        |
| `home`    | A function. The puff flies to the player, then runs it. Ore uses this | None     |

At most 420 puffs exist at once. After that, the oldest disappear.

## Screen effects

| Effect                | Code                                         |
| --------------------- | -------------------------------------------- |
| Fade to dark and back | `game.fade(() => { /* runs while dark */ })` |
| Shake, in flight only | `game.shake = 1`                             |
| Controller rumble     | `game.gamepad.rumble(0.8, 0.5, 200)`         |
| Rocket wobble         | `game.squash = 1`                            |

## Text and language

All text is in `src/data.js`, `src/interface/menus.js`, `src/game/` and `index.html`. Money and distances are formatted by `cash()` and `metres()` at the top of `menus.js`, so changing `$` there changes most of it. Some goals and tips write prices out in full.
