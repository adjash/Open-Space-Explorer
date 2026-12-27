# 6. World and objects

## Build a model

Models are made in code from simple shapes, so they all share one style. A `Kit` collects shapes and joins them into one mesh with an outline:

```js
const kit = new Kit();
kit.add(shape, colour, x, y, z, turnX, turnY, turnZ); // position and turns are optional
return kit.mesh();
```

| Shape                                        | Makes                                       |
| -------------------------------------------- | ------------------------------------------- |
| `roundedBox(width, height, depth, round)`    | Rounded box, centred                        |
| `ball(radius, stretchX, stretchY, stretchZ)` | Ball or egg, centred                        |
| `roundedCylinder(radius, height, topRadius)` | Cylinder or cone shape, standing on y = 0   |
| `torus(radius, thickness)`                   | Flat ring                                   |
| `tube([[x,y,z], ...], radius)`               | Bent pipe through points                    |
| `lathe([[radius, height], ...])`             | Vase shape, spun round the middle           |
| `slab([[x,y], ...], thickness)`              | Flat cut-out                                |
| `boulder(radius, random)`                    | Chipped rock. `random` is `seededRandom(1)` |
| `shard(radius, height)`                      | Crystal with a point                        |

**What it is made of.** The game guesses from the colour: browns are wood, greens leaves, greys stone, and the rest painted metal with rust. To choose, call `kit.madeOf("steel")` before adding shapes. It lasts until you change it, and `kit.madeOf()` goes back to guessing. The names are in `SURFACES` in `src/graphics/surfaces.js`: `plain`, `metal`, `wood`, `stone`, `leaf`, `cloth`, `steel` and `crystal`.

`src/models/shared-parts.js` has ready-made parts: `board`, `crate`, `bolts`, `corrugated` (roofing iron) and `limb` (arms and pipes).

`person({ shirt, skin, hair, beard, cap, goggles, apron, glove, trousers, scarf })` makes a character. `sign(text, width, height, background, textColour, size)` makes a sign.

**Using a model file instead.** Save a `.glb` in `public/models/` and load it with GLTFLoader ([three.js docs](https://threejs.org/docs/)) from `three/addons/loaders/GLTFLoader.js`. To match the style, give each mesh a `toonMaterial({ map: oldMaterial.map, color: oldMaterial.color })`. Outlines also need `addSmoothNormals(geometry)`. This route is not set up or tested in the game yet.

## Add an object

Example: a telescope with a wooden deck, north of town. The next sections make it solid and usable.

1. The model. In `src/models/buildings.js`, find:

```text
export function shop() {
```

Add before it:

```js
export function telescope() {
  const kit = new Kit();
  kit
    .add(roundedCylinder(1.6, 0.4), WOOD)
    .add(roundedCylinder(0.12, 1.2), 0x4a4560, 0, 0.4, 0)
    .add(roundedCylinder(0.2, 1.5, 0.28), 0x3fa9f5, 0, 1.5, 0.5, -1.1)
    .add(torus(0.29, 0.05), YELLOW, 0, 2.18, -0.84, -1.1);
  return kit.mesh();
}
```

Then add it to the list of models. In `src/models/index.js`, find:

```text
export { forge, shop } from
```

Replace with:

```text
export { forge, shop, telescope } from
```

2. The place. `SITES` gives it a name, and its height is worked out for you. In `src/world/terrain.js`, find:

```text
spawn: new Vector3(0, 0, 9),
```

Add after it:

```text
  scope: new Vector3(0, 0, -16),
```

3. Put it in the world. In `src/game/game.js`, find:

```js
this.scene.add(this.forge, this.shop);
```

Add after it:

```js
this.scope = models.telescope();
this.scope.position.copy(SITES.scope);
this.scene.add(this.scope);
```

For something with no name or menu, skip `SITES` and work out the height yourself:

```js
const telescope = models.telescope();
telescope.position.set(20, this.terrain.height(20, -5), -5);
this.scene.add(telescope);
```

Useful calls: `telescope.rotation.y = 1`, `telescope.scale.setScalar(2)`, `this.scene.remove(telescope)`.

**Choosing a spot.** Walk there and type `game.player.pos` in the browser console. Town is flat to about 19 m from the centre. The player can't dig within 21 m of `(0, -3)` or within 11.5 m of the launch site, so objects there never end up floating. To protect another spot, add it to `isProtected()` in `terrain.js`.

**Moving things.** Change the object each frame. Add this kind of line to `frame()` in `game.js`:

```js
if (this.scope) this.scope.rotation.y += dt * 0.2;
```

## Collision

There is no physics engine. A model is **not** solid until you add it to `collide()` in `src/game/collisions.js`. The ground, rocks, ore lumps and tree trunks are already solid. Pick the simplest shape that fits:

| Object                            | Use      | Function             | Existing example      |
| --------------------------------- | -------- | -------------------- | --------------------- |
| Post, tree, barrel, statue        | Round    | `keepAway()`         | The rocket            |
| Building, crate, wall             | Box      | The `buildings` list | Forge and Rocket Shop |
| Deck, step, roof you can stand on | Platform | `standOn()`          | Launch pad            |

Example: the telescope's post and its deck. In `src/game/collisions.js`, find:

```text
standOn(player, SITES.pad,
```

Add before it:

```js
keepAway(player, SITES.scope.x, SITES.scope.z, 0.5);
standOn(player, SITES.scope, 1.6, 0.4);
```

### Round

`keepAway(player, x, z, radius)` keeps the player's middle at least that far away. Add about 0.3 to the object's own radius for the player's body.

It has no top, so the player can't jump over it. To limit the height, wrap it: `if (player.pos.y < SITES.scope.y + 2) keepAway(...)`.

### Box

Boxes are in the list `this.buildings`, which `load()` in `src/game/game.js` fills. Each one has:

- `model`: the object. Its position and `rotation.y` are used, so turned boxes work.
- `halfWidth` and `halfDepth`: half its size, plus about 0.3 for the player.
- `centreZ`: how far the box is shifted forwards or back from the object's middle. Leave it out for 0.
- `height`: leave it out for 7 m.

For a 2 m by 3 m crate saved as `this.crate`, add this to the end of `load()`:

```js
this.buildings.push({ model: this.crate, halfWidth: 1.3, halfDepth: 1.8 });
```

A room you can walk into needs one box per wall, not one box for the whole building.

### Platform

`standOn(player, place, radius, height)` lifts the player onto the top when they walk into it. `height` is how far the top is above the place. Use it for low things up to about 1 m. It lifts anyone inside the circle, so it does not work for a roof with space underneath.

### Many copies

For lots of solid objects, keep a list and loop over it:

```js
for (const crate of game.crates)
  keepAway(player, crate.position.x, crate.position.z, 0.9);
```

### Checking for a hit without blocking

For a pickup or a trigger, compare distances in `walk()` in `walking.js`:

```js
if (player.pos.distanceTo(coin.position) < 1.2) {
  game.scene.remove(coin);
  game.earn(10);
  game.ui.hud();
  audio.play("pop");
}
```

Remove the coin from your own list as well, or it pays out every frame.

### What the player is aiming at

`game.terrain.raycast(from, direction, distance)` finds ground. `game.ores.raycast(...)` finds ore. For your own models, use `Raycaster` from [three.js](https://threejs.org/docs/).

## Make it usable

This shows a prompt near the telescope and opens the star map.

1. Notice the player. In `src/game/places.js`, find:

```text
if (isNear(game, SITES.forge, 8.6)) return "forge";
```

Add before it:

```js
if (isNear(game, SITES.scope, 3)) return "scope";
```

2. The prompt. In `src/game/places.js`, find:

```text
if (game.at === "shop") return "Open the Rocket Shop";
```

Add before it:

```js
if (game.at === "scope") return "Look through the telescope";
```

3. What happens. In `src/game/game.js`, find:

```text
if (this.at === "forge") {
```

Add before it:

```js
if (this.at === "scope") {
  this.ui.map();
  return;
}
```

To open your own menu instead, see [Add a menu](07-scenes-and-planets.md#add-a-menu).

To do something without a menu, put it **before** `this.panelMode()`, or the game stays stuck in menu mode:

```text
  openAt() {
    if (this.at === "scope") {
      this.earn(5);
      this.ui.hud();
      return;
    }
    this.panelMode();
```

To give it a floating label, add `{ id: "scope", name: "Telescope", at: SITES.scope, height: 4 }` to `markers` in `src/game/markers.js`. A goal can then use `at: "scope"`.

## Add a plant

1. The shape goes in `scenery` in `src/models/plants-and-rocks.js`. `detail` is 1 for the full model and 0.5 for the lighter one. In `src/models/plants-and-rocks.js`, find:

```text
export const scenery = {
```

Add after it:

```text
  mushroom(detail = 1) {
    const kit = new Kit();
    kit
      .add(roundedCylinder(0.12, 0.4, 0.1, 0.03, segmentsFor(12, detail)), 0xfff1d6)
      .add(ball(0.32, 1, 0.65, 1, segmentsFor(14, detail)), 0xff5a4d, 0, 0.42, 0);
    return kit.geometry();
  },
```

2. Where it grows. `PLANT_KINDS` lists every plant. In `src/world/plant-kinds.js`, find:

```text
};
```

Add before it:

```text
  mushroom: {
    count: 120,
    size: [0.7, 1.4],
    lean: 0.6,
    detailRange: 16,
    drawRange: 90,
    outlined: true,
    grows: (place) =>
      place.height > 2.6 && place.height < 13 && place.forest > 0.02,
  },
```

The top of that file explains each value. `grows` receives a place with:

| Value                             | Meaning                                      |
| --------------------------------- | -------------------------------------------- |
| `place.height`                    | Metres above the sea                         |
| `place.fromTown`, `place.fromPad` | Metres from the town and from the launch pad |
| `place.forest`                    | Above 0 where trees grow close together      |
| `place.flatness`                  | 1 is flat, 0 is a cliff                      |
| `place.x`, `place.z`              | Where it is                                  |

Add new plants after the existing ones, so the others stay where they are. Only trees, pines, palms and rocks are solid. To give another plant a solid trunk, add its name to the list in `solid()` in `src/world/scenery.js`. Rocks use their real shape instead, from `rockLumps()` in `plants-and-rocks.js` and `src/world/solid-shapes.js`, so the player can also stand on them. To let the player chop it down, add it to the list in `chop()`.

## Change the island

In `src/world/terrain.js`:

| To change                | Edit                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------ |
| A different island       | `seed` in `PLANETS.home` in `data.js`                                                |
| Island size              | `76` in `coastDistance`, in `buildHeights()`. Stay under about 85 so it fits the map |
| Hills and mountains      | `* 9` in `let height =`, and `13` in `height += mountain *`                          |
| Flat areas               | `const flat =`                                                                       |
| Where paths go           | `const pathDistance = Math.min(`                                                     |
| Caves                    | The block marked `// caves` in `buildDensity()`. Raise `0.19` for wider caves        |
| Where buildings stand    | `SITES`                                                                              |
| Where digging is blocked | `isProtected()` and `canDig()`                                                       |

If you move a building far, also move its flat area, path and protected area. All of these except `isProtected()` and `canDig()` change the ground, so start a new save to test them.

To dig a hole from code: `game.terrain.carve(x, y, z, radius); game.terrain.flush();`. The ground can only be removed, not added.
