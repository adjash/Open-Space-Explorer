# 7. Scenes and planets

"Scene" can mean three things here. Pick the smallest that does the job.

| You want                                    | Build                                            | Effort |
| ------------------------------------------- | ------------------------------------------------ | ------ |
| A shop, letter, puzzle or map screen        | [A menu](#add-a-menu)                            | Small  |
| A new area on the island                    | [Objects](06-world-and-objects.md#add-an-object) | Small  |
| A separate place, such as a room or station | [A scene](#add-a-scene)                          | Medium |
| A world to land on                          | [A planet](#add-a-planet)                        | Large  |

## Add a menu

Menus are methods on `UI` in `src/ui.js`. Example: a notice board.

1. In `src/ui.js`, find:

```js
  results(r) {
```

Add before it:

```js
  notice() {
    this.kind = 'notice';
    this.show(`${this.head('Notice board')}<main>
      <div class="row"><div><h3>Free money</h3><p>Rusty is feeling generous.</p></div><button data-do="gift:50">Take $50</button></div>
    </main>`, 'mid', '#8a5fd0');
  }
  gift(n) { this.g.earn(+n); audio.play('sell'); this.notice(); }
```

2. Open it from `main.js`, always with `panelMode()` first:

```js
this.panelMode();
this.ui.notice();
```

How it fits together:

- `this.kind` names the open menu.
- `this.show(html, size, colour)` draws it. The size is `'mid'` (centred) or `'side'` (left, so the world shows).
- `data-do="gift:50"` calls `gift('50')` on `UI` when clicked. Values arrive as text, so use `+n` for numbers.
- After changing something, call the menu again to redraw it.
- `this.head(title)` adds the title, money and Close button. E and Escape also close it.
- Controllers work without extra code.

Ready-made styles: `row`, `row on` (green), `tabs`, `go` (big yellow button), `soft`, `stats`, and `<footer>`.

## Add a scene

A scene is its own three.js `Scene` with its own `mode`. Example: a storeroom. Press O to enter and E to leave.

1. Create `src/room.js`:

```js
// A separate indoor scene: its own objects, light and collision.
import * as THREE from "three";
import { V3, G, Kit, rbox, can, clamp, lerp } from "./toon.js";

export class Room {
  constructor(game) {
    this.g = game;
    this.pos = new V3();
    this.vel = new V3();
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color(0x3a3152);
    const sun = new THREE.DirectionalLight(0xfff0cf, 2);
    sun.position.set(3, 6, 4);
    s.add(sun, new THREE.HemisphereLight(0xcfeaff, 0xa89ad0, 1.6));
    const k = new Kit();
    k.add(rbox(10, 0.4, 8, 0.1), 0xb9743c, 0, -0.2, 0); // floor
    for (const z of [-4, 4]) k.add(rbox(10, 4, 0.4, 0.1), 0x9a93b5, 0, 2, z); // walls
    for (const x of [-5, 5]) k.add(rbox(0.4, 4, 8, 0.1), 0x857da3, x, 2, 0);
    k.add(rbox(1.4, 1.4, 1.4, 0.12), 0xd48f4e, 2, 0.7, -1.5).add(
      can(0.5, 1.1),
      0x8f5429,
      -2.5,
      0,
      1,
    ); // crate, barrel
    s.add(k.mesh());
    this.half = [4.5, 3.5]; // how far you can walk from the middle
    this.solid = [
      [2, -1.5, 1.1],
      [-2.5, 1, 0.8],
    ]; // x, z, radius
  }
  enter() {
    const g = this.g;
    g.mode = "room";
    g.mouse = false;
    G.cave.value = 0;
    document.querySelector("#hud").hidden = true;
    this.pos.set(0, 0, 3);
    this.vel.set(0, 0, 0);
    this.back = [g.p.yaw, g.p.pitch];
    g.p.yaw = g.p.pitch = 0;
    g.ui.big("Storeroom", "Press E or X to leave");
  }
  leave() {
    const g = this.g;
    [g.p.yaw, g.p.pitch] = this.back;
    g.closed();
  }
  update(dt) {
    const g = this.g,
      k = g.keys,
      p = g.p,
      c = g.cam;
    const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) + g.gp.y,
      r = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + g.gp.x,
      l = Math.max(1, Math.hypot(f, r)),
      sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw),
      a = 1 - Math.exp(-13 * dt);
    this.vel.x = lerp(this.vel.x, ((-sn * f + cs * r) / l) * 4.5, a);
    this.vel.z = lerp(this.vel.z, ((-cs * f - sn * r) / l) * 4.5, a);
    this.pos.addScaledVector(this.vel, dt);
    for (const [x, z, rad] of this.solid) {
      const dx = this.pos.x - x,
        dz = this.pos.z - z,
        d = Math.hypot(dx, dz) || 1e-4;
      if (d < rad) {
        this.pos.x = x + (dx / d) * rad;
        this.pos.z = z + (dz / d) * rad;
      }
    }
    this.pos.x = clamp(this.pos.x, -this.half[0], this.half[0]);
    this.pos.z = clamp(this.pos.z, -this.half[1], this.half[1]);
    c.position.set(this.pos.x, 1.5, this.pos.z);
    c.rotation.set(p.pitch, p.yaw, 0);
    c.updateMatrixWorld();
  }
}
```

2. Load it. In `src/main.js`, find:

```js
import { UI, $, cash, metres } from "./ui.js";
```

Add after it:

```js
import { Room } from "./room.js";
```

3. Create it. In `src/main.js`, find:

```js
this.setPad();
this.setRocket();
this.setTool();
```

Add after it:

```js
this.room = new Room(this);
```

4. Run and draw it instead of the island. In `src/main.js`, find:

```js
G.time.value = this.time;
const c = this.cam,
  p = this.p;
```

Add after it:

```js
if (this.mode === "room") {
  this.room.update(dt);
  if (draw && this.mode === "room") this.r.render(this.room.scene, c);
  return;
}
```

5. Enter and leave. In `src/main.js`, find:

```js
if (this.mode === 'walk') { if (c === 'KeyE' && this.at) this.openAt();
```

Replace with:

```js
if (this.mode === 'room') { if (c === 'KeyE') this.room.leave(); return; }
    if (this.mode === 'walk') { if (c === 'KeyO') { this.room.enter(); return; } if (c === 'KeyE' && this.at) this.openAt();
```

6. Mouse look. In `src/main.js`, find this (it is there twice, change both):

```js
["walk", "flight"].includes(this.mode);
```

Replace with:

```js
["walk", "flight", "room"].includes(this.mode);
```

Then in `src/main.js`, find:

```js
if (this.mode === 'walk') { this.p.yaw -= x * k;
```

Replace with:

```js
if (this.mode !== 'flight') { this.p.yaw -= x * k;
```

7. Controller. In `src/gamepad.js`, find:

```js
["walk", "flight"].includes(g.mode);
```

Replace with:

```js
["walk", "flight", "room"].includes(g.mode);
```

Then in `src/gamepad.js`, find:

```js
      if (g.mode === 'walk') {
```

Replace with:

```js
      if (g.mode === 'walk' || g.mode === 'room') {
```

To enter through a door instead of the O key, [make a door usable](06-world-and-objects.md#make-it-usable) and call `this.room.enter()` **before** `this.panelMode()`.

Good to know:

- The island is still there, only paused and not drawn. The player returns to where they left.
- The held tool belongs to the island scene, so it is hidden in the room.
- For a fade, use `this.fade(() => this.room.enter())`.
- For a second scene, copy the file, use a new mode name, and repeat steps 2 to 7.

## Add a planet

The star map already lists Crumb, Rusthollow and Slush as `soon` entries in `PLANETS`. Only one planet can be loaded at the moment, and travel is not built. Do it in these stages.

### Stage 1: make the planet load

Fill in the entry with the same fields as `home`. In `src/data.js`, find:

```js
  moon: { name: 'Crumb', soon: true, blurb: 'A cheesy little moon with bouncy gravity.', color: 0xe8dfc4 },
```

Replace with:

```js
  moon: {
    name: 'Crumb', seed: 21, radius: 3000, gravity: 4, spaceAt: 5000, airScale: 1300, blurb: 'A cheesy little moon with bouncy gravity.', color: 0xe8dfc4,
    layers: [
      { name: 'Dust', to: 5, power: 1, color: 0xd8c89a },
      { name: 'Rind', to: 18, power: 2, color: 0xe0b060 },
      { name: 'Hard cheese', to: 32, power: 3, color: 0xc98a3a },
      { name: 'Glowcore', to: 999, power: 4, color: 0x5a3f6b },
    ],
    ores: ['iron', 'gold', 'titanium', 'crystal'],
  },
```

Then load it. In `src/main.js`, find:

```js
this.planet = PLANETS.home;
```

Replace with:

```js
this.planet = PLANETS.moon;
```

And give it a separate save, so it can't damage your real one. In `src/main.js`, find:

```js
const KEY = "open-space-explorer-1";
```

Replace with:

```js
const KEY = "open-space-explorer-moon-test";
```

You now have a new island with its own ground, ore and flight gravity. Undo the last two edits when you finish testing.

### Stage 2: make it feel different

These parts are the same for every planet until you change them:

| Part                    | Where                                          | Suggestion                                                   |
| ----------------------- | ---------------------------------------------- | ------------------------------------------------------------ |
| Walking gravity (22)    | `walk()` in `main.js`                          | Use `this.planet.gravity * 2.2`, which is still 22 on Pebble |
| Grass, sand and paths   | `buildMaterial()` in `terrain.js`              | Read colours from the planet                                 |
| Island shape and sea    | `buildHeights()`                               | Raise `h` above 2 everywhere for no coast                    |
| Plants                  | `Scenery` in `world.js`                        | Give each planet its own list of `put(...)` lines            |
| Sky, sea and continents | `Sky` in `world.js`                            | Add planet colours as uniforms, as `uSun` does               |
| Fog colour              | `0xaee6ff`, twice in `main.js`                 | Read from the planet                                         |
| Buildings               | `load()` in `main.js`                          | Only add the Forge and shop on Pebble                        |
| Sky darkening           | `smoothstep(1800., 5600., uAlt)` in `world.js` | Tie to `spaceAt`                                             |
| "Space" label           | `5000` in `main.js`, several places            | Use `this.planet.spaceAt`                                    |

### Stage 3: travel

1. **Save per planet.** `edits`, `ore`, `pos` and `pad` belong to one planet. Move them into something like `s.worlds.home` and `s.worlds.moon`, and add `s.planet`. Convert old saves in `read()`.
2. **Choose where to go.** In `map()` in `ui.js`, add a Travel button to planets without `soon`. Show it only once the player has reached orbit (`s.orbits > 0`).
3. **Switch.** Save, set `s.planet`, then call `location.reload()`. The constructor picks `PLANETS[this.s.planet]`. A reload is simple and frees all the memory. Swapping without one means removing and disposing of every part of the old world.
4. **Goals.** Give each planet its own list, and save progress for each.

Finish stage 2 for one planet before starting a second.
