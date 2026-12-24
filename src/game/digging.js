// Digging, mining ore and chopping trees with the tool in your hands.
import { Color, Vector3 } from "three";
import { BAGS, ITEMS, TOOLS } from "../data.js";
import { cash, findElement } from "../interface/menus.js";
import { audio } from "../interface/sound.js";

const REACH = 4.6; // metres
const pick = (...choices) => choices[(Math.random() * choices.length) | 0];

/** Runs on every frame while walking. One swing hits a tree, a lump of ore or the ground. */
export function updateDigging(game, dt) {
  const tool = TOOLS[game.state.gear.tool],
    powered = game.state.gear.tool >= 2,
    eye = game.camera.position,
    aim = game.camera.getWorldDirection(new Vector3());
  game.swing = Math.min(1, game.swing + dt / tool.rate);

  const groundHit = game.terrain.raycast(eye, aim, REACH),
    // ore may sit just behind the surface
    oreReach = groundHit ? groundHit.distance + 0.7 : REACH,
    oreHit = game.ores.raycast(eye, aim, oreReach),
    hit = oreHit || groundHit;
  findElement("#cross").className = hit ? "hit" : "";
  audio.drill(game.mouse && powered ? 0.16 : 0);
  if (game.mouse) game.tool.userData.spin?.rotateY(dt * 25);

  if (!game.mouse || game.swing < 1) return;
  game.swing = 0;
  game.swingResult = "miss";
  const treeHit = game.plants.chop(
    eye,
    aim,
    Math.min(2.6, hit ? hit.distance : 9),
  );
  if (treeHit) return hitTree(game, treeHit);
  if (!hit) {
    if (!powered) audio.play("whoosh", 0.12, 2);
    return;
  }
  if (tool.id === "laser") drawLaser(game, hit.point);
  if (oreHit) hitOre(game, tool, oreHit);
  else hitGround(game, tool, groundHit.point, aim);
}

function hitTree(game, { point, down }) {
  game.swingResult = "clank";
  audio.play(down ? "whoosh" : "stone2", 0.5, 0.7);
  if (down) {
    const leavesAndWood = [0x3fae3a, 0x5fd24b, 0xb9743c];
    game.puffs.burst(point, 22, leavesAndWood, 5, 0.2, 0.8, { gravity: 6 });
  } else game.puffs.burst(point, 5, 0xb9743c, 3, 0.06, 0.8, { gravity: 6 });
}

function drawLaser(game, end) {
  const start = game.tool.localToWorld(new Vector3(0, 0.18, -0.3)),
    still = new Vector3();
  for (let i = 1; i < 9; i++)
    game.puffs.add(
      start.clone().lerp(end, i / 9),
      still,
      0.035,
      0.14,
      0x6ff5ff,
      { grow: 0 },
    );
}

function hitOre(game, tool, { ore, point }) {
  game.swingResult = "clank";
  ore.hp -= tool.damage;
  game.gamepad.rumble(0.35, 0.4, 80);
  audio.play(ore.hp > 0 ? "stone2" : "stone1", 0.6, 1.2);
  const colors = [ITEMS[ore.type].color, 0xffffff];
  game.puffs.burst(point, 5, colors, 3.5, 0.055, 0.5, { gravity: 9 });
  if (ore.hp <= 0) collectOre(game, ore);
  updateOre(game);
  game.terrain.carve(ore.pos.x, ore.pos.y, ore.pos.z, 0.75);
  game.terrain.flush();
}

function collectOre(game, ore) {
  const item = ITEMS[ore.type],
    { stats } = game.state,
    pieces = 2 + ((Math.random() * 2.4) | 0);
  game.ores.mine(ore);
  stats.mined += pieces;
  stats.by[ore.type] = (stats.by[ore.type] || 0) + pieces;
  // the pieces jump out, then fly into your bag
  for (let i = 0; i < pieces; i++)
    game.puffs.add(
      ore.pos,
      new Vector3(Math.random() - 0.5, 0.8, Math.random() - 0.5).multiplyScalar(
        4,
      ),
      0.13,
      9,
      item.color,
      { home: () => game.give(ore.type), drag: 1, grow: 0 },
    );
  game.ui.once(
    "ore_" + ore.type,
    item.name,
    `Sells for ${cash(item.price)} each at the Forge.`,
  );
}

function hitGround(game, tool, point, aim) {
  const digPoint = point.clone().addScaledVector(aim, tool.radius * 0.35);
  if (!game.terrain.canDig(digPoint)) return refuseToDig(game, digPoint);
  game.gamepad.rumble(0.1, 0.25, 60);
  const layer = game.terrain.layerAt(point);
  if (layer.power > tool.power) return bounceOff(game, layer, point);

  game.swingResult = "dig";
  game.tool.userData.load?.material.color.set(layer.color);
  const removed = carveHole(game, tool, layer, digPoint);
  playDigSound(game, layer);
  const darker = new Color(layer.color).multiplyScalar(0.75).getHex(),
    colors = [layer.color, darker];
  game.puffs.burst(point, 4, colors, 3, 0.09, 0.55, { gravity: 10 });
  game.plants.dug(digPoint, tool.radius + 0.5);
  if (layer.power > 1 && removed > 1) sometimesFindStone(game, point);
  updateOre(game);
}

// The town, the beach and the very bottom can't be dug.
function refuseToDig(game, digPoint) {
  clank(game, 0.4);
  if (game.terrain.isProtected(digPoint.x, digPoint.z))
    game.ui.once(
      "town",
      "No digging in town",
      "Rusty just swept. Head out past the paths to dig.",
    );
  else
    showWarning(
      game,
      game.terrain.height(digPoint.x, digPoint.z) < 0.7
        ? "Too soggy to dig by the sea"
        : "Solid bedrock, nothing below here",
    );
}
function bounceOff(game, layer, point) {
  clank(game, 0.6);
  game.puffs.burst(point, 3, 0xffe36b, 4, 0.03, 0.25); // sparks
  const needed = TOOLS.find((tool) => tool.power >= layer.power),
    hint = "hard" + layer.power;
  game.ui.once(
    hint,
    `${layer.name} is too hard`,
    `You need the ${needed.name}. Rusty sells it for ${cash(needed.price)}.`,
  );
  if (game.state.hints[hint])
    showWarning(game, `Too hard. Needs the ${needed.name}`);
}
function clank(game, loudness) {
  game.swingResult = "clank";
  audio.play("clank", loudness);
  findElement("#cross").className = "no";
}
function showWarning(game, text) {
  game.warn = [text, game.time + 1.2];
}

/** Returns how much ground was removed. */
function carveHole(game, tool, layer, { x, y, z }) {
  const { terrain, player } = game,
    // tools are slower in the hardest ground they can dig
    struggling = layer.power === tool.power && tool.power < 4,
    radius = tool.radius * (struggling ? 0.85 : 1),
    removed = terrain.carve(x, y, z, radius);
  // digging forwards also clears room for your head
  const forwards = Math.abs(player.pitch) < 1.05 && y < player.pos.y + 0.7,
    headY = y + 0.95;
  if (
    forwards &&
    terrain.canDig(new Vector3(x, headY, z)) &&
    terrain.density(x, headY + 0.5, z) > -radius
  )
    terrain.carve(x, headY, z, radius * 0.95);
  terrain.flush();
  return removed;
}
function playDigSound(game, layer) {
  const loudness = game.state.gear.tool >= 2 ? 0.2 : 0.5;
  if (layer.power === 1) audio.play(pick("dig1", "dig2"), loudness, 1.1);
  else audio.play(pick("stone1", "stone2"), loudness, 0.9);
}
function sometimesFindStone(game, point) {
  const hasRoom = game.bagCount() < BAGS[game.state.gear.bag].size * 0.6;
  if (Math.random() < 0.22 && hasRoom)
    game.puffs.add(point, new Vector3(0, 3, 0), 0.1, 9, ITEMS.stone.color, {
      home: () => game.give("stone"),
      grow: 0,
    });
}
const updateOre = (game) =>
  game.ores.update(game.player.pos, game.sniff(), true);
