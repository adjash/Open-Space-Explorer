# 6. World and objects

## Build a model

Models are made in code from rounded shapes, so they all share one style. A `Kit` collects shapes and joins them into one mesh with an outline:

```js
const k = new Kit();
k.add(shape, colour, x, y, z, turnX, turnY, turnZ); // position and turns are optional
return k.mesh();
```

| Shape                                        | Makes                                     |
| -------------------------------------------- | ----------------------------------------- |
| `rbox(width, height, depth, round)`          | Rounded box, centred                      |
| `ball(radius, stretchX, stretchY, stretchZ)` | Ball or egg, centred                      |
| `can(radius, height, topRadius)`             | Cylinder or cone shape, standing on y = 0 |
| `torus(radius, thickness)`                   | Flat ring                                 |
| `tube([[x,y,z], ...], radius)`               | Bent pipe through points                  |
| `lathe([[radius, height], ...])`             | Vase shape, spun round the middle         |
| `slab([[x,y], ...], thickness)`              | Flat cut-out                              |

`person({ shirt, skin, hair, beard, cap, goggles, apron, glove })` makes a character. `sign(text, width, height, background, textColour, size)` makes a sign.

**Using a model file instead.** Save a `.glb` in `public/models/` and load it with GLTFLoader ([three.js docs](https://threejs.org/docs/)) from `three/addons/loaders/GLTFLoader.js`. To match the style, give each mesh a `toonMat({ map: oldMaterial.map, color: oldMaterial.color })`. Outlines also need `addSmoothN(geometry)`. This route is not set up or tested in the game yet.

## Add an object

Example: a telescope with a wooden deck, north of town. The next sections make it solid and usable.

1. The model. In `src/models.js`, find:

```js
export function parachute() {
```

Add before it:

```js
export function telescope() {
  const k = new Kit();
  k.add(can(1.6, 0.4), WOOD).add(can(0.12, 1.2), DARK, 0, 0.4, 0);
  k.add(can(0.2, 1.5, 0.28), BLUE, 0, 1.5, 0.5, -1.1).add(
    torus(0.29, 0.05),
    YEL,
    0,
    2.18,
    -0.84,
    -1.1,
  );
  return k.mesh();
}
```

2. The place. `SITES` gives it a name, and its height is worked out for you. In `src/terrain.js`, find:

```js
spawn: new V3(0, 0, 9) };
```

Replace with:

```js
spawn: new V3(0, 0, 9), scope: new V3(0, 0, -16) };
```

3. Put it in the world. In `src/main.js`, find:

```js
this.scene.add(this.forge, this.shop);
```

Add after it:

```js
this.scope = M.telescope();
this.scope.position.copy(SITES.scope);
this.scene.add(this.scope);
```

For something with no name or menu, skip `SITES` and work out the height yourself:

```js
const m = M.telescope();
m.position.set(20, this.t.height(20, -5), -5);
this.scene.add(m);
```

Useful calls: `m.rotation.y = 1`, `m.scale.setScalar(2)`, `this.scene.remove(m)`.

**Choosing a spot.** Walk there and type `game.p.pos` in the browser console. Town is flat to about 19 m from the centre. The player can't dig within 21 m of `(0, -3)` or within 11.5 m of the launch site, so objects there never end up floating. To protect another spot, add it to `isProtected()` in `terrain.js`.

**Moving things.** Change the object each frame. Add this kind of line to `frame()` in `main.js`:

```js
if (this.scope) this.scope.rotation.y += dt * 0.2;
```

## Collision

There is no physics engine. A model is **not** solid until you add it to `collide()` in `src/main.js`. The ground is always solid. Pick the simplest shape that fits:

| Object                            | Use      | Existing example      |
| --------------------------------- | -------- | --------------------- |
| Post, tree, barrel, statue        | Round    | The rocket            |
| Building, crate, wall             | Box      | Forge and Rocket Shop |
| Deck, step, roof you can stand on | Platform | Launch pad            |

### Round

`push(x, z, radius)` keeps the player's middle at least that far away. Add about 0.3 to the object's own radius for the player's body. In `src/main.js`, find:

```js
if (this.rocket.visible) push(
```

Add before it:

```js
push(SITES.scope.x, SITES.scope.z, 0.5);
```

It has no top, so the player can't jump over it. To limit the height, wrap it: `if (p.pos.y < SITES.scope.y + 2) push(...)`.

### Box

Boxes are a list in `collide()`: `[[this.forge, 3.9, 3.2, -0.2], [this.shop, 4, 3.4, -0.6]]`. Each entry is:

1. The object. Its position and `rotation.y` are used, so turned boxes work.
2. Half its width, plus about 0.3 for the player.
3. Half its depth, plus about 0.3.
4. How far the box is shifted forwards or back from the object's middle. Usually 0.

For a 2 m by 3 m crate saved as `this.crate`, add `[this.crate, 1.3, 1.8, 0]` to the list. Boxes are 7 m tall. The `7` in `g.position.y + 7` sets that for all of them.

A room you can walk into needs one box per wall, not one box for the whole building.

### Platform

A platform lifts the player onto its top when they walk into it. In `src/main.js`, find:

```js
push(SITES.scope.x, SITES.scope.z, 0.5);
```

Add after it:

```js
for (const [s, r, h] of [[SITES.scope, 1.6, 0.4]]) {
  const y = s.y + h - 0.02;
  if (Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < r && p.pos.y < y) {
    p.pos.y = Math.min(y, p.pos.y + 0.15);
    p.vel.y = Math.max(0, p.vel.y);
    p.ground = true;
  }
}
```

Each entry is the place, the radius and the height of the top. Use it for low things up to about 1 m. It lifts anyone inside the circle, so it does not work for a roof with space underneath.

### Many copies

For lots of solid objects, keep a list and loop over it:

```js
for (const c of this.crates) push(c.position.x, c.position.z, 0.9);
```

### Checking for a hit without blocking

For a pickup or a trigger, compare distances in `walk()`:

```js
if (p.pos.distanceTo(coin.position) < 1.2) {
  this.scene.remove(coin);
  this.earn(10);
  this.ui.hud();
  audio.play("pop");
}
```

Remove the coin from your own list as well, or it pays out every frame.

### What the player is aiming at

`this.t.raycast(from, direction, distance)` finds ground. `this.ores.raycast(...)` finds ore. For your own models, use `Raycaster` from [three.js](https://threejs.org/docs/).

## Make it usable

This shows a prompt near the telescope and opens the star map.

1. Notice the player. In `src/main.js`, find:

```js
near(SITES.pad, 7.6) ? "pad" : null;
```

Replace with:

```js
near(SITES.pad, 7.6) ? "pad" : near(SITES.scope, 3) ? "scope" : null;
```

2. The prompt. In `src/main.js`, find:

```js
pad: 'Check rocket and launch' }
```

Replace with:

```js
pad: 'Check rocket and launch', scope: 'Look through the telescope' }
```

3. What happens. In `src/main.js`, find:

```js
openAt() { this.panelMode();
```

Add after it:

```js
if (this.at === "scope") {
  this.ui.map();
  return;
}
```

To open your own menu instead, see [Add a menu](07-scenes-and-planets.md#add-a-menu).

To do something without a menu, put it **before** `this.panelMode()`, or the game stays stuck in menu mode:

```js
openAt() { if (this.at === 'scope') { this.earn(5); this.ui.hud(); return; } this.panelMode();
```

To give it a floating label, add `['Telescope', SITES.scope, 4, 'scope']` to `list` in `marks()`. A goal can then use `at: 'scope'`.

## Add a plant

1. The shape goes in `scenery` in `src/models.js`. `d` is the level of detail. In `src/models.js`, find:

```js
export const scenery = {
```

Add after it:

```js
  mushroom(d = 1) { const k = new Kit(); k.add(can(0.12, 0.4, 0.1, 0.03, q(12, d)), CREAM).add(ball(0.32, 1, 0.65, 1, q(14, d)), RED, 0, 0.42, 0); return k.geo(); },
```

2. Where it grows. In `src/world.js`, find:

```js
put(
  "tuft",
  5200,
  (x, z, h) => h > 2.3 && h < 13.5,
  0.8,
  1.7,
  false,
  0.9,
  0,
  42,
);
```

Add after it:

```js
put(
  "mushroom",
  120,
  (x, z, h) => h > 2.6 && h < 13 && forest(x, z) > 0.02,
  0.7,
  1.4,
  true,
  0.6,
  16,
  90,
);
```

The values are:

| Value              | Meaning                                                                |
| ------------------ | ---------------------------------------------------------------------- |
| `'mushroom'`       | Name in `scenery`                                                      |
| `120`              | How many                                                               |
| `(x, z, h) => ...` | Return true where it may grow. `h` is ground height                    |
| `0.7, 1.4`         | Smallest and largest size                                              |
| `true`             | Draw an outline                                                        |
| `0.6`              | How much it leans with the slope, 0 to 1                               |
| `16`               | Beyond this distance, use the simple version. 0 means one version only |
| `90`               | Beyond this distance, don't draw it                                    |

Add new plants after the existing ones, so the others stay where they are. Only trees, pines and palms are solid. To make another plant solid, add its name to the list in `solid()`. To let the player chop it down, add it to the list in `chop()`.

## Change the island

In `src/terrain.js`:

| To change                | Edit                                                                          |
| ------------------------ | ----------------------------------------------------------------------------- |
| A different island       | `seed` in `PLANETS.home` in `data.js`                                         |
| Island size              | `edge = 76` in `buildHeights()`. Stay under about 85 so it fits the map       |
| Hills and mountains      | `* 9` in `let h =`, and `13` in `h += mt *`                                   |
| Flat areas               | `const flat =`                                                                |
| Where paths go           | `const d = Math.min(seg(`                                                     |
| Caves                    | The block marked `// caves` in `buildDensity()`. Raise `0.19` for wider caves |
| Where buildings stand    | `SITES`                                                                       |
| Where digging is blocked | `isProtected()` and `canDig()`                                                |

If you move a building far, also move its flat area, path and protected area. All of these except `isProtected()` and `canDig()` change the ground, so start a new save to test them.

To dig a hole from code: `this.t.carve(x, y, z, radius); this.t.flush();`. The ground can only be removed, not added.
