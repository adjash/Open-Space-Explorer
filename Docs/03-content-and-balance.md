# 3. Content and balance

Everything here is in `src/data.js` unless it says otherwise.

## Quick changes

| To change                        | Edit                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------- |
| What an ore sells for            | `price` in `ITEMS`                                                            |
| How many hits an ore takes       | `hp` in `ITEMS` (each hit removes the tool's `damage`)                        |
| How deep an ore is, in metres    | `depth: [from, to]` in `ITEMS`                                                |
| How common an ore is             | `veins` in `ITEMS`                                                            |
| How much ore sits on the surface | `surface` in `ITEMS` (`0.2` is 20% of veins)                                  |
| Hole size, digging speed         | `radius`, `rate` in `TOOLS` (`rate` is seconds per swing, so lower is faster) |
| What a tool can dig              | `power` in `TOOLS`, compared with `power` in the planet's `layers`            |
| Bag size                         | `size` in `BAGS`, and the number in its `desc`                                |
| Jetpack flying time, in seconds  | `fuel` in `JETS`                                                              |
| Lamp brightness and reach        | `power`, `range` in `LAMPS`                                                   |
| How far away ore glints          | `range` in `SCANNERS`                                                         |
| Launch pad prices                | `price` in `PADS`, and the price in the matching goal                         |
| Prizes for height                | `MILESTONES`, as `[metres, money]`                                            |
| Prize for the first orbit        | `ORBIT_REWARD`                                                                |

`depth`, `veins` and `surface` move ore around, so they affect old saves. See [Protect saves](10-upgrades-and-fixes.md#protect-saves).

Some prices also appear in goal text and in `ui.once(...)` messages in `src/game/`. After a price change, search the project for the old number.

Other numbers:

| To change                       | Find                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------ |
| Pieces of ore per lump (2 to 4) | `2 + ((Math.random() * 2.4) \| 0)` in `src/game/digging.js`                                      |
| Digging reach, in metres        | `REACH` in `src/game/digging.js`                                                                 |
| Mole Taxi fee (15%)             | `* 0.15` in `taxi()` in `src/game/game.js`, and the text in `help()` in `src/interface/menus.js` |
| Starting money and gear         | `newSave()` in `src/game/game.js`                                                                |

## Add an ore

Example: ruby.

1. In `src/data.js`, find:

```text
crystal: {
```

Add before it:

```text
  ruby: {
    name: "Ruby",
    price: 400,
    color: 0xe0284a,
    hp: 14,
    depth: [40, 54],
    veins: 90,
  },
```

2. In `src/data.js`, find:

```text
"titanium", "crystal"],
```

Replace with:

```text
"titanium", "crystal", "ruby"],
```

Always add new ores to the **end** of the `ores` list, so old saves still know which ore was mined.

Prices, the bag, the field guide and glints all pick it up. It gets the standard nugget shape. For a special shape, add a case to `oreGeometry()` in `src/world/ores.js`, as `crystal` does.

## Add a digging tool

A tool needs an entry in `TOOLS` and a model with the same `id`. Without the model, the game stops when you buy it.

1. In `src/data.js`, find:

```text
];
export const BAGS = [
```

Add before it:

```text
  {
    id: "plasma",
    name: "Plasma Cutter",
    price: 12000,
    power: 4,
    radius: 2.4,
    rate: 0.12,
    damage: 6,
    desc: "Cuts a tunnel you could drive through.",
  },
```

2. In `src/models/tools.js`, find:

```js
group.add(kit.mesh(inkMaterial(1.6)));
```

Add before it:

```js
if (id === "plasma") {
  kit
    .add(roundedBox(0.2, 0.2, 0.5, 0.07), 0xff5a4d, 0, 0.18, 0)
    .add(ball(0.07), 0x6ff5ff, 0, 0.18, -0.3)
    .add(roundedBox(0.07, 0.2, 0.09, 0.03), 0x4a4560, 0, 0.03, 0.1);
  gripUpright([0, 0.02, 0.1], 1);
}
```

Tools are bought in list order. The third tool onwards counts as powered: it hums (`powered` in `src/game/digging.js`).

**How the shovel and pickaxe move** is in `src/game/tool-swing.js`. `REST` is how they are held: right, up, forward, tip up, turn left and roll. `STROKES` lists the poses in a swing, starting with when each one happens, from 0 to 1. `dig` plays when soil comes loose, `clank` when the tool bounces off, and `miss` when it hits nothing. Tools that are not in that list shake instead.

## Add an upgrade

Example: boots that make you faster. This is the pattern for any new kind of upgrade.

1. The levels. In `src/data.js`, find:

```text
export const GEAR = {
```

Add before it:

```js
export const BOOTS = [
  { name: "Old Trainers", price: 0, speed: 1 },
  {
    name: "Spring Boots",
    price: 250,
    speed: 1.25,
    desc: "Walk and run 25% faster.",
  },
];
```

Then in `src/data.js`, find:

```text
  scanner: SCANNERS,
```

Add after it:

```text
  boots: BOOTS,
```

The first level is what the player starts with. Every later level needs a `desc`.

2. The starting level. In `src/game/game.js`, find:

```text
lamp: 0, scanner: 0 }
```

Replace with:

```text
lamp: 0, scanner: 0, boots: 0 }
```

3. Old saves. They have no `boots`, so fill in missing gear when loading. In `src/game/game.js`, find:

```text
return saved ? { ...newSave(), ...saved } : null;
```

Replace with:

```text
return saved
        ? {
            ...newSave(),
            ...saved,
            gear: { ...newSave().gear, ...saved.gear },
          }
        : null;
```

4. Its label at the Forge. In `src/interface/menus.js`, find:

```text
scanner: "Ore finder",
```

Add after it:

```text
                boots: "Boots",
```

5. What it does. In `src/game/walking.js`, find:

```text
function steer({ keys, gamepad, player }, dt) {
```

Replace with:

```text
function steer({ keys, gamepad, player, state }, dt) {
```

Then in `src/game/walking.js`, find:

```text
(running ? RUN_SPEED : WALK_SPEED) /
```

Replace with:

```text
((running ? RUN_SPEED : WALK_SPEED) * GEAR.boots[state.gear.boots].speed) /
```

The Forge shows and sells it without any more code.

## Add a goal

Goals are the list in the top left, played in order. Add to the end of `GOALS`. In `src/data.js`, find:

```text
    done: (state) => state.orbits > 0,
  },
```

Add after it:

```text
  {
    id: "rich",
    title: "Save up $50,000",
    tip: "Star crystals sell best. Fill a big bag with them.",
    at: "forge",
    done: (state) => state.money >= 50000,
    cash: 50000,
  },
```

| Field          | Meaning                                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `title`, `tip` | The text. `{dig}`, `{use}` and others turn into the right key or button. The full list is `CONTROL_NAMES` in `controller.js` |
| `done`         | Gets the saved game, `state`. Return true when finished                                                                      |
| `progress`     | Optional progress bar: `[now, target]` or `[now, target, "m"]`                                                               |
| `cash`         | Optional. Shows savings, and points at ore until the player has enough                                                       |
| `at`           | Where the yellow marker points: `ore`, `iron`, `forge`, `shop` or `pad`                                                      |

Useful values for `done`: `state.money`, `state.best` (highest flight in metres), `state.orbits`, `state.pad`, `state.gear.tool`, `state.fit.engine`, `state.stats.mined`, `state.stats.sold`, `state.stats.launches`, `state.stats.by.iron`.

The save remembers the goal's **position** in the list. If you insert or remove a goal in the middle, players in the middle of a game shift by one.

To track something new, add it to `stats` in `newSave()` and count it where it happens. Write the goal as `(state.stats.trees || 0) >= 5`, because old saves will not have it.

## Ground layers

`layers` in `PLANETS.home` sets each layer's `name`, `color`, the `power` needed to dig it, and the depth it ends at (`to`).

Changing `color`, `name` or `power` is a one-line change. If you change `to`, also change the painted bands in `src/graphics/shaders/ground.frag.glsl`, or the colours will not match what you can dig:

- `past(5., depth)`, `past(18., depth)` and `past(32., depth)` are the borders at 5, 18 and 32 m.
- The line starting `float toLine =` draws the dark line on each border.
- `if (depth > 32.) glow` starts the glow.

The drawing code expects exactly four layers.
