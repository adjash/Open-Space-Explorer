# 5. Player and controls

Walking is in `src/game/walking.js`. Start at `walk()`: each step it calls has its own function. Collision is in `src/game/collisions.js`.

## Movement numbers

In `src/game/walking.js`:

| To change                         | Find                                | Now                                                    |
| --------------------------------- | ----------------------------------- | ------------------------------------------------------ |
| Run and walk speed                | `RUN_SPEED`, `WALK_SPEED`           | 8.6 and 5.4 m/s                                        |
| Grip: how fast you start and stop | `player.ground ? 13 : 5`            | 13 on the ground, 5 in the air. Lower is more slippery |
| Gravity                           | `GRAVITY`                           | 22. The Moon would be about 4                          |
| Jump strength                     | `JUMP_SPEED`, and `6.5` in `jump()` | 8.2 from the ground, 6.5 from water                    |
| Jetpack push and top speed        | `player.vel.y + 46 * dt, 8.5`       | 46 and 8.5                                             |
| Jetpack refill speed              | `dt * tank * 1.4`                   | Higher is faster                                       |
| Water line                        | `WATER_LEVEL`                       | How low you float                                      |
| How far you can swim              | `FURTHEST_SWIM`                     | 93 m from the centre                                   |
| Footstep spacing                  | `STRIDE`                            | 2.3 m                                                  |

Jump height is `strength × strength ÷ (2 × gravity)`. Now that is 8.2 × 8.2 ÷ 44, or about 1.5 m. If you raise gravity, raise jump strength too.

Speeds above about 25 m/s are untested.

## Camera

| To change                        | Find                                                              | Now                                   |
| -------------------------------- | ----------------------------------------------------------------- | ------------------------------------- |
| Field of view                    | `PerspectiveCamera(72,` in `game.js`                              | 72 degrees                            |
| Eye height                       | `game.eyeY + 1.48` in `view.js`                                   | 1.48 m                                |
| Head bob                         | `* 0.035` just before it                                          | Set to 0 for none                     |
| Mouse speed                      | `0.0022 * game.state.sens` in `keyboard-and-mouse.js`             | Players also have a Look speed slider |
| How far you can look up and down | `-1.55` and `1.55` in `keyboard-and-mouse.js` and `controller.js` | Keep below 1.57                       |
| Position of the held tool        | `tool.position.set(` in `view.js`                                 |                                       |

Rocket camera: `moveFlightCamera()` in `flying.js`. Its distance is `(3.4 + height * 2)`.

The game is first person. The player has no body model, so third person would need one, plus a camera that avoids walls.

## Body size

The player is three stacked balls: `BODY` in `src/game/collisions.js`. Each pair is height above the feet, then radius. `HEAD_ROOM` is the space needed to step up. If you change eye height, change these to match, so the camera does not go through ceilings.

## Add a double jump

In `src/game/walking.js`, find:

```js
if (!keys.Space) game.held = false;
```

Replace with:

```js
const hasJetpack = GEAR.jet[game.state.gear.jet].fuel > 0;
if (player.ground || swimming) game.jumps = 1;
else if (keys.Space && !game.held && game.jumps > 0 && !hasJetpack) {
  player.vel.y = JUMP_SPEED;
  game.jumps--;
  game.held = true;
  audio.play("whoosh", 0.3, 1.4);
}
if (!keys.Space) game.held = false;
```

It turns itself off once the player owns a jetpack, because both use Space.

## Keys

Keys use names such as `KeyE`, `Space`, `ShiftLeft`, `Digit1` and `ArrowUp`. There are two ways to read them:

- **Pressed once:** add to `press(code)` in `game.js`.
- **Held down:** check `game.keys.KeyZ` in a function that runs on every frame, such as `walk()` or `fly()`.

To move an existing action to another key, change it in all of these:

1. `press()` in `game.js`, or the `KeyX` check in the other files in `src/game/`.
2. `CONTROL_NAMES` in `src/interface/controller.js`, which is what the game shows on screen.
3. The number maps `WALK_BUTTONS` or `FLIGHT_BUTTONS` in `src/interface/controller.js`, because controller buttons act as keys.
4. The table in the main `README.md`.

Keys in use: W A S D, arrows, Space, Shift, E, B, R, H, M, and in flight X, G, T and Enter.

## Add a control

Example: hold Z, or the right stick button, to zoom.

1. In `src/game/game.js`, find:

```js
if (draw) this.picture.draw(this.scene, this.camera);
```

Add before it:

```js
const { camera } = this;
const fov = lerp(
  camera.fov,
  this.mode === "walk" && this.keys.KeyZ ? 30 : 72,
  1 - Math.exp(-12 * dt),
);
if (Math.abs(fov - camera.fov) > 0.01) {
  camera.fov = fov;
  camera.updateProjectionMatrix();
}
```

2. The controller button. In `src/interface/controller.js`, find:

```text
9: "KeyH",
```

Add after it:

```text
  11: "KeyZ",
```

3. Its name on screen. In `src/interface/controller.js`, find:

```text
const CONTROL_NAMES = {
```

Add after it:

```text
  zoom: [keyboardKeys("Z"), padButton("Right stick click", "wide")],
```

4. Show it. In `src/game/game.js`, find:

```text
<span>Mole Taxi home {taxi}</span>
```

Replace with:

```text
<span>Mole Taxi home {taxi}</span><span>Zoom {zoom}</span>
```

`{zoom}` now works in any goal, tip or prompt, and shows the key or the button to match what the player is using.

## Controller buttons

`src/interface/controller.js` uses the standard button numbers:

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

- `WALK_BUTTONS` and `FLIGHT_BUTTONS` map a button to a key. LT is free.
- RT digs, set by `down[7]` in `poll()`.
- Look speed is `rightX * 3` and `rightY * 2.1` in `poll()`.
- `curve` sets the dead zone (0.15) and how gentle small stick movements are (`1.6`).
- `game.gamepad.rumble(strong, weak, milliseconds)` shakes the controller. Strengths run from 0 to 1.
- `src/interface/controller-support.js` handles browser differences. `inStandardOrder` fixes controllers whose buttons arrive in another order, and `controllerStatus` writes the controller line in the field guide.
- Firefox on a Mac can't see Xbox controllers over a cable. Use Bluetooth, Safari or Chrome.
- Menus need no work: any `<button>` in a menu can be reached with the controller.
