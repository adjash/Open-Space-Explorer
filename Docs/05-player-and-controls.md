# 5. Player and controls

Walking is in `walk(dt)` in `src/main.js`. Collision is in `collide()`, just below it.

## Movement numbers

Search `src/main.js` for the text in the second column.

| To change                         | Find                         | Now                                                    |
| --------------------------------- | ---------------------------- | ------------------------------------------------------ |
| Run and walk speed                | `run ? 8.6 : 5.4`            | 8.6 and 5.4 m/s                                        |
| Grip: how fast you start and stop | `p.ground ? 13 : 5`          | 13 on the ground, 5 in the air. Lower is more slippery |
| Gravity                           | `(swim ? 0 : 22)`            | 22. The Moon would be about 4                          |
| Jump strength                     | `swim ? 6.5 : 8.2`           | 6.5 from water, 8.2 from the ground                    |
| Jetpack push and top speed        | `p.vel.y + 46 * dt, 8.5`     | 46 and 8.5                                             |
| Jetpack refill speed              | `dt * jet * 1.4`             | Higher is faster                                       |
| Water line                        | `wl = -0.95`                 | How low you float                                      |
| How far you can swim              | `rr > 93` and both `93 / rr` | 93 m from the centre                                   |
| Footstep spacing                  | `p.step > 2.3`               | 2.3 m                                                  |

Jump height is `strength × strength ÷ (2 × gravity)`. Now that is 8.2 × 8.2 ÷ 44, or about 1.5 m. If you raise gravity, raise jump strength too.

Speeds above about 25 m/s are untested.

## Camera

| To change                        | Find in `main.js`          | Now                                   |
| -------------------------------- | -------------------------- | ------------------------------------- |
| Field of view                    | `PerspectiveCamera(72,`    | 72 degrees                            |
| Eye height                       | `this.eye + 1.48`          | 1.48 m                                |
| Head bob                         | `* 0.035` on the same line | Set to 0 for none                     |
| Mouse speed                      | `0.0022 * this.s.sens`     | Players also have a Look speed slider |
| How far you can look up and down | `-1.55, 1.55`              | Keep below 1.57                       |
| Position of the held tool        | `T.position.set(`          |                                       |

Rocket camera: `flightCam()`. Its distance is `(3.4 + U.height * 2)`.

The game is first person. The player has no body model, so third person would need one, plus a camera that avoids walls.

## Body size

`collide()` treats the player as three stacked balls: `[[0.38, 0.38], [0.85, 0.34], [1.3, 0.3]]`. Each pair is height above the feet, then radius. `1.75` in the same function is the headroom needed to step up. If you change eye height, change these to match, so the camera does not go through ceilings.

## Add a double jump

In `src/main.js`, find:

```js
if (!k.Space) this.held = false;
```

Replace with:

```js
if (p.ground || swim) this.jumps = 1;
else if (
  k.Space &&
  !this.held &&
  this.jumps > 0 &&
  !GEAR.jet[this.s.gear.jet].fuel
) {
  p.vel.y = 8.2;
  this.jumps--;
  this.held = true;
  audio.play("whoosh", 0.3, 1.4);
}
if (!k.Space) this.held = false;
```

It turns itself off once the player owns a jetpack, because both use Space.

## Keys

Keys use names such as `KeyE`, `Space`, `ShiftLeft`, `Digit1` and `ArrowUp`. There are two ways to read them:

- **Pressed once:** add to `press(c)` in `main.js`.
- **Held down:** check `this.keys.KeyZ` inside `walk()`, `flying()` or `frame()`.

To move an existing action to another key, change it in all of these:

1. `press()`, or the `k.KeyX` or `this.keys.KeyX` check in `main.js`.
2. `NAMES` in `src/gamepad.js`, which is what the game shows on screen.
3. The number maps `WALK` or `FLY` in `src/gamepad.js`, because controller buttons act as keys.
4. The table in the main `README.md`.

Keys in use: W A S D, arrows, Space, Shift, E, B, R, H, M, and in flight X, G, T and Enter.

## Add a control

Example: hold Z, or the right stick button, to zoom.

1. In `src/main.js`, find:

```js
if (draw) this.r.render(this.scene, c);
```

Add before it:

```js
const fov = lerp(
  c.fov,
  this.mode === "walk" && this.keys.KeyZ ? 30 : 72,
  1 - Math.exp(-12 * dt),
);
if (Math.abs(fov - c.fov) > 0.01) {
  c.fov = fov;
  c.updateProjectionMatrix();
}
```

2. The controller button. In `src/gamepad.js`, find:

```js
9: 'KeyH', 13: 'KeyR' };
```

Replace with:

```js
9: 'KeyH', 11: 'KeyZ', 13: 'KeyR' };
```

3. Its name on screen. In `src/gamepad.js`, find:

```js
const NAMES = {
```

Add after it:

```js
  zoom: [kb('Z'), btn('Right stick click', 'wide')],
```

4. Show it. In `src/main.js`, find:

```js
<span>Mole Taxi home {taxi}</span>
```

Replace with:

```js
<span>Mole Taxi home {taxi}</span><span>Zoom {zoom}</span>
```

`{zoom}` now works in any goal, tip or prompt, and shows the key or the button to match what the player is using.

## Controller buttons

`src/gamepad.js` uses the standard button numbers:

| Number | Button | Number | Button            |
| ------ | ------ | ------ | ----------------- |
| 0      | A      | 8      | View              |
| 1      | B      | 9      | Menu              |
| 2      | X      | 10     | Left stick click  |
| 3      | Y      | 11     | Right stick click |
| 4      | LB     | 12     | D-pad up          |
| 5      | RB     | 13     | D-pad down        |
| 6      | LT     | 14     | D-pad left        |
| 7      | RT     | 15     | D-pad right       |

- `WALK` and `FLY` map a button to a key. LT is free.
- RT digs, set by `down[7]` in `poll()`.
- Look speed is `rx * 3` and `ry * 2.1` in `poll()`.
- `curve` sets the dead zone (0.15) and how gentle small stick movements are (`1.6`).
- `this.gp.rumble(strong, weak, milliseconds)` in `main.js` shakes the controller. Strengths run from 0 to 1.
- Menus need no work: any `<button>` in a menu can be reached with the controller.
