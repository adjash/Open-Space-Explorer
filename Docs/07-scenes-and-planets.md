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

```text
  results(result) {
```

Add before it:

```text
  notice() {
    this.kind = "notice";
    this.show(
      `${this.head("Notice board")}<main>
      <div class="row"><div><h3>Free money</h3><p>Rusty is feeling generous.</p></div><button data-do="gift:50">Take $50</button></div>
    </main>`,
      "mid",
      "#8a5fd0",
    );
  }
  gift(amount) {
    this.game.earn(+amount);
    audio.play("sell");
    this.notice();
  }
```

2. Open it from `main.js`, always with `panelMode()` first:

```js
this.panelMode();
this.ui.notice();
```

How it fits together:

- `this.kind` names the open menu.
- `this.show(html, size, colour)` draws it. The size is `"mid"` (centred) or `"side"` (left, so the world shows).
- `data-do="gift:50"` calls `gift("50")` on `UI` when clicked. Values arrive as text, so use `+amount` for numbers.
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
import {
  Vector3,
  sharedUniforms,
  Kit,
  roundedBox,
  roundedCylinder,
  clamp,
  lerp,
} from "./toon.js";

export class Room {
  constructor(game) {
    this.game = game;
    this.pos = new Vector3();
    this.vel = new Vector3();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x3a3152);
    const sun = new THREE.DirectionalLight(0xfff0cf, 2);
    sun.position.set(3, 6, 4);
    this.scene.add(sun, new THREE.HemisphereLight(0xcfeaff, 0xa89ad0, 1.6));
    const kit = new Kit();
    kit.add(roundedBox(10, 0.4, 8, 0.1), 0xb9743c, 0, -0.2, 0); // floor
    for (const z of [-4, 4])
      kit.add(roundedBox(10, 4, 0.4, 0.1), 0x9a93b5, 0, 2, z); // walls
    for (const x of [-5, 5])
      kit.add(roundedBox(0.4, 4, 8, 0.1), 0x857da3, x, 2, 0);
    kit.add(roundedBox(1.4, 1.4, 1.4, 0.12), 0xd48f4e, 2, 0.7, -1.5); // crate
    kit.add(roundedCylinder(0.5, 1.1), 0x8f5429, -2.5, 0, 1); // barrel
    this.scene.add(kit.mesh());
    this.halfSize = [4.5, 3.5]; // how far you can walk from the middle
    this.solid = [
      [2, -1.5, 1.1],
      [-2.5, 1, 0.8],
    ]; // x, z, radius
  }
  enter() {
    const { game } = this,
      { player } = game;
    game.mode = "room";
    game.mouse = false;
    sharedUniforms.cave.value = 0;
    document.querySelector("#hud").hidden = true;
    this.pos.set(0, 0, 3);
    this.vel.set(0, 0, 0);
    this.lookBefore = [player.yaw, player.pitch];
    player.yaw = player.pitch = 0;
    game.ui.big("Storeroom", "Press E or X to leave");
  }
  leave() {
    const { player } = this.game;
    [player.yaw, player.pitch] = this.lookBefore;
    this.game.closed();
  }
  update(dt) {
    const { keys, player, camera, gamepad } = this.game;
    const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + gamepad.y,
      sideways = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + gamepad.x,
      speed = 4.5 / Math.max(1, Math.hypot(forward, sideways)),
      sinYaw = Math.sin(player.yaw),
      cosYaw = Math.cos(player.yaw),
      targetX = (-sinYaw * forward + cosYaw * sideways) * speed,
      targetZ = (-cosYaw * forward - sinYaw * sideways) * speed,
      response = 1 - Math.exp(-13 * dt);
    this.vel.x = lerp(this.vel.x, targetX, response);
    this.vel.z = lerp(this.vel.z, targetZ, response);
    this.pos.addScaledVector(this.vel, dt);
    for (const [x, z, radius] of this.solid) {
      const dx = this.pos.x - x,
        dz = this.pos.z - z,
        distance = Math.hypot(dx, dz) || 1e-4;
      if (distance < radius) {
        this.pos.x = x + (dx / distance) * radius;
        this.pos.z = z + (dz / distance) * radius;
      }
    }
    const [halfWidth, halfDepth] = this.halfSize;
    this.pos.x = clamp(this.pos.x, -halfWidth, halfWidth);
    this.pos.z = clamp(this.pos.z, -halfDepth, halfDepth);
    camera.position.set(this.pos.x, 1.5, this.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    camera.updateMatrixWorld();
  }
}
```

2. Load it. In `src/main.js`, find:

```text
import { UI, findElement, cash, metres } from "./ui.js";
```

Add after it:

```js
import { Room } from "./room.js";
```

3. Create it. In `src/main.js`, find:

```text
if (this.state.pos) this.player.pos.fromArray(this.state.pos);
```

Add before it:

```js
this.room = new Room(this);
```

4. Run and draw it instead of the island. In `src/main.js`, find:

```text
sharedUniforms.time.value = this.time;
```

Add after it:

```js
if (this.mode === "room") {
  this.room.update(dt);
  if (draw && this.mode === "room")
    this.renderer.render(this.room.scene, this.camera);
  return;
}
```

5. Enter and leave. In `src/main.js`, find:

```text
  press(code) {
```

Add after it:

```text
    if (this.mode === "room") {
      if (code === "KeyE") this.room.leave();
      return;
    }
    if (this.mode === "walk" && code === "KeyO") {
      this.room.enter();
      return;
    }
```

6. Mouse look. In `src/main.js`, find this (it is there twice, change both):

```text
["walk", "flight"].includes(this.mode)
```

Replace with:

```text
["walk", "flight", "room"].includes(this.mode)
```

Then in `src/main.js`, find:

```text
      if (this.mode === "walk") {
        this.player.yaw -= moveX * sensitivity;
```

Replace with:

```text
      if (this.mode !== "flight") {
        this.player.yaw -= moveX * sensitivity;
```

7. Controller. In `src/gamepad.js`, find:

```text
["walk", "flight"].includes(game.mode)
```

Replace with:

```text
["walk", "flight", "room"].includes(game.mode)
```

Then in `src/gamepad.js`, find:

```text
      if (game.mode === "walk") {
```

Replace with:

```text
      if (game.mode === "walk" || game.mode === "room") {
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

```text
    name: "Crumb",
    soon: true,
```

Replace with:

```text
    name: "Crumb",
    seed: 21,
    radius: 3000,
    gravity: 4,
    spaceAt: 5000,
    airScale: 1300,
    layers: [
      { name: "Dust", to: 5, power: 1, color: 0xd8c89a },
      { name: "Rind", to: 18, power: 2, color: 0xe0b060 },
      { name: "Hard cheese", to: 32, power: 3, color: 0xc98a3a },
      { name: "Glowcore", to: 999, power: 4, color: 0x5a3f6b },
    ],
    ores: ["iron", "gold", "titanium", "crystal"],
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

```text
const SAVE_KEY = "open-space-explorer-1",
```

Replace with:

```text
const SAVE_KEY = "open-space-explorer-moon-test",
```

You now have a new island with its own ground, ore and flight gravity. Undo the last two edits when you finish testing.

### Stage 2: make it feel different

These parts are the same for every planet until you change them:

| Part                    | Where                                          | Suggestion                                                   |
| ----------------------- | ---------------------------------------------- | ------------------------------------------------------------ |
| Walking gravity (22)    | `walk()` in `main.js`                          | Use `this.planet.gravity * 2.2`, which is still 22 on Pebble |
| Grass, sand and paths   | `buildMaterial()` in `terrain.js`              | Read colours from the planet                                 |
| Island shape and sea    | `buildHeights()`                               | Raise `height` above 2 everywhere for no coast               |
| Plants                  | `Scenery` in `world.js`                        | Give each planet its own list of `plant(...)` lines          |
| Sky, sea and continents | `Sky` in `world.js`                            | Add planet colours as uniforms, as `uSun` does               |
| Fog colour              | `0xaee6ff`, twice in `main.js`                 | Read from the planet                                         |
| Buildings               | `load()` in `main.js`                          | Only add the Forge and shop on Pebble                        |
| Sky darkening           | `smoothstep(1800., 5600., uAlt)` in `world.js` | Tie to `spaceAt`                                             |
| "Space" label           | `5000` in `main.js`, several places            | Use `this.planet.spaceAt`                                    |

### Stage 3: travel

1. **Save per planet.** `edits`, `ore`, `pos` and `pad` belong to one planet. Move them into something like `state.worlds.home` and `state.worlds.moon`, and add `state.planet`. Convert old saves in `read()`.
2. **Choose where to go.** In `map()` in `ui.js`, add a Travel button to planets without `soon`. Show it only once the player has reached orbit (`state.orbits > 0`).
3. **Switch.** Save, set `state.planet`, then call `location.reload()`. The constructor picks `PLANETS[this.state.planet]`. A reload is simple and frees all the memory. Swapping without one means removing and disposing of every part of the old world.
4. **Goals.** Give each planet its own list, and save progress for each.

Finish stage 2 for one planet before starting a second.
