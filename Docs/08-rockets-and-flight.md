# 8. Rockets and flight

Part numbers are in `PARTS` in `src/data.js`. Physics is in `src/game/flight-physics.js`. Launching, the camera and landing are in `src/game/flying.js`.

## Part numbers

| Number         | On               | Effect                                                        |
| -------------- | ---------------- | ------------------------------------------------------------- |
| `mass`         | All              | Weight. Lower flies higher                                    |
| `drag`         | Nose             | Air resistance. Lower is better                               |
| `guide: true`  | Nose             | Shows the yellow star on the dial                             |
| `fuel`         | Tank, boosters   | How long it burns. Also adds weight                           |
| `pad`          | Tank             | Launch pad level it needs                                     |
| `thrust`       | Engine, boosters | Push                                                          |
| `exhaustSpeed` | Engine, boosters | Fuel efficiency. Higher burns fuel more slowly                |
| `flame`        | Engine           | Not used. Flame colours are set in `rocket()` in `rockets.js` |
| `stability`    | Fins             | Steadiness from 0 to 1. Lower wobbles more                    |

Burn time in seconds is `fuel × exhaustSpeed ÷ thrust`. Lift is `thrust ÷ (total mass × gravity)`. Below 1.1 the shop refuses to launch.

The Rocket Shop's "Should reach" number comes from a simulated flight (`estimate()` in `flight-physics.js`), so you can test a change by opening the shop. To check many rockets, paste this in the browser console:

```js
const { estimate } = await import("/src/game/flight-physics.js");
for (let tier = 0; tier < 5; tier++) {
  const parts = { nose: tier, body: tier, engine: tier, fins: tier, boost: -1 };
  console.log(tier, estimate(game.planet, parts));
}
```

`Infinity` means it escapes the planet. Keep each tier inside the height goals in `GOALS`: Kitchen passes 500 m, Scrapyard with boosters passes 2,000 m, Steel with boosters passes 5,000 m.

## Physics numbers

| To change                                | Where                                                                                                    |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Gravity, planet size, where space starts | `gravity`, `radius`, `spaceAt` in `PLANETS`                                                              |
| How quickly air thins out                | `airScale` in `PLANETS`                                                                                  |
| Steering strength                        | `addScaledVector(steer, 2.4)` in `step()`                                                                |
| Wobble                                   | `wobble * 0.75` and `wobble * 1.1` in `step()`                                                           |
| How quickly turning settles              | `2 + specs.stability * 1.2` in `step()`                                                                  |
| Crash speed                              | `CRASH_SPEED` in `flying.js`                                                                             |
| When the parachute opens                 | `chuteHeight` in `moveRocket()` in `flying.js`                                                           |
| Speed-up key (4×)                        | `game.keys.KeyT ? 4 : 1` in `fly()` in `flying.js`                                                       |
| Countdown                                | `game.count = 3.2` in `launch()` in `flying.js`                                                          |
| Rocket size                              | `BODY_SIZES` in `rockets.js`, and `TANK_RADIUS` in `flight-physics.js` for drag. Keep the radii the same |

If you change `spaceAt`, also change `SPACE` in `flying.js`, `5000` in `flight-display.js`, `MILESTONES`, the goals and the sky (see [Make it feel different](07-scenes-and-planets.md#stage-2-make-it-feel-different)).

## Autopilot and guide

`guide()` in `flight-physics.js` decides where to point, in four phases:

1. **climb:** go straight up to 120 m, then lean east bit by bit.
2. **coast:** once the path peaks high enough, turn the engine off.
3. **circle:** near the top, burn sideways.
4. **done:** in orbit.

The yellow star shows the same directions that the autopilot follows. If you change gravity, `spaceAt` or the top parts, fly one autopilot launch to check that it still reaches orbit.

## Change a part's look

Rocket models are in `rocket(fit)` in `src/models/rockets.js`. Look for:

| Part     | Code                                                 |
| -------- | ---------------------------------------------------- |
| Tanks    | `if (tier === 0)` to `if (tier === 4)`               |
| Noses    | `if (nose === 0)` to `if (nose === 4)`               |
| Engines  | `if (engine === 0)` to `if (engine === 4)`           |
| Fins     | `finShape()`                                         |
| Boosters | `if (boosterTier === 2)` to `if (boosterTier === 4)` |
| Flames   | `FLAME_COLORS`, as `[middle, core, outer]` colours   |

## Add a sixth tier

Each tier is a position in several lists. All of these need a sixth value, or the new part will be missing or broken:

| File                | What                                                                                                                                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `data.js`           | A sixth entry in `nose`, `body`, `engine`, `fins` and `boost` in `PARTS`                                                                                                                                                                               |
| `data.js`           | A sixth name in `TIER_NAMES`                                                                                                                                                                                                                           |
| `flight-physics.js` | `TANK_RADIUS`                                                                                                                                                                                                                                          |
| `rockets.js`        | `BODY_SIZES` and `FIN_HEIGHTS`                                                                                                                                                                                                                         |
| `rockets.js`        | In `finShape()`: the lists after `width =` and `const color =`                                                                                                                                                                                         |
| `rockets.js`        | In `rocket()`: the list after `legs =`, the flame kind `[0, 1, 1, 2, 3][engine]`, the flame height `[0.15, 0.3, 0.62, 1.15, 1.4][engine]`, the flame size `[0.3, 0.7, 0.62, 0.75][engine]` and the booster size `[0, 0, 0.4, 0.42, 0.46][boosterTier]` |
| `rockets.js`        | Shapes for tank `tier === 5`, nose `nose === 5`, engine `engine === 5` and booster `boosterTier === 5`                                                                                                                                                 |
| `flying.js`         | The flame length list `[0.5, 0.8, 1, 1.25, 1.5]` in `showRocket()`                                                                                                                                                                                     |

The flame size list has only four values, because the top engine has three flames of its own. A sixth engine needs values in places 5 and 6.

## Add a launch pad level

1. Add an entry to `PADS` in `data.js`. The new level is its position in the list.
2. Draw it in `pad(level)` in `src/models/launch-pads.js`.
3. Add the height of its top to `PAD_TOP` in the same file.
4. Add its radius to `PAD_RADIUS` in `src/game/collisions.js`.
5. Set `pad: 4` on the tanks that need it.
