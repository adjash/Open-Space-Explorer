// Floating labels that show where places are. The one for your goal stays at the edge of the
// screen when it is behind you.
import { Vector3 } from "three";
import { GOALS, ITEMS, TOOLS } from "../data.js";
import { findElement } from "../interface/menus.js";
import { clamp } from "../maths.js";
import { SITES } from "../world/terrain.js";

const point = new Vector3();

/** Runs on every frame while walking. */
export function updateMarkers(game) {
  const target = goalPlace(game),
    markers = [
      { id: "forge", name: "Forge", at: SITES.forge, height: 6.6 },
      { id: "shop", name: "Rocket Shop", at: SITES.shop, height: 8 },
      {
        id: "pad",
        name: game.state.pad ? "Launch pad" : "Launch site",
        at: SITES.pad,
        height: 5,
      },
    ];
  if (target === "ore" || target === "iron") {
    const ore = oreToMark(game, target);
    if (ore)
      markers.push({
        id: target,
        name: ITEMS[ore.type].name,
        at: ore.pos,
        height: 0.9,
      });
  }

  const box = findElement("#marks");
  while (box.children.length < markers.length)
    box.append(document.createElement("div"));
  [...box.children].forEach((label, i) =>
    placeLabel(game, label, markers[i], markers[i]?.id === target),
  );
}

/** Where the player should go next: "forge", "shop", "pad", "ore" or "iron". */
function goalPlace(game) {
  const goal = GOALS[game.state.goal],
    inBag = game.bagCount(),
    bagIsFull = inBag >= game.bagSize();
  if (bagIsFull) return "forge";
  const needsMoney = goal?.cash > game.state.money,
    needsOre = goal?.id === "sell" && !inBag;
  return needsMoney || needsOre ? "ore" : goal?.at;
}

/** Keeps marking the same lump for a while, so the label doesn't jump about. */
function oreToMark(game, target) {
  const current = game.markedOre;
  if (current?.hp > 0 && game.time <= game.markAgainAt) return current;
  game.markAgainAt = game.time + 2;
  return (game.markedOre = nearestOre(game, target));
}
function nearestOre({ ores, terrain, player, state }, target) {
  const { power } = TOOLS[state.gear.tool];
  let nearest = null,
    nearestDistance = Infinity;
  for (const ore of ores.list) {
    const wanted = target === "iron" ? ore.type === "iron" : ore.onSurface;
    if (ore.hp <= 0 || !wanted || terrain.layerAt(ore.pos).power > power)
      continue;
    let distance = ore.pos.distanceTo(player.pos);
    // shallow iron is easier to reach, and copper is the best start
    if (target === "iron")
      distance += (terrain.height(ore.pos.x, ore.pos.z) - ore.pos.y) * 2;
    else if (ore.type === "copper") distance -= 8;
    if (distance < nearestDistance)
      [nearest, nearestDistance] = [ore, distance];
  }
  return nearest;
}

function placeLabel(game, label, marker, isGoal) {
  const position = marker && positionOnScreen(game, marker, isGoal);
  label.style.display = position ? "" : "none";
  if (!position) return;
  const { x, y, distance } = position,
    scale = game.state.uiScale,
    left = (((x + 1) / 2) * innerWidth) / scale,
    top = (((1 - y) / 2) * innerHeight) / scale;
  label.className = isGoal ? "goal" : "";
  label.textContent = `${marker.name} ${distance.toFixed(0)} m`;
  label.style.transform = `translate(${left}px,${top}px) translate(-50%,-100%)`;
  label.style.opacity = isGoal ? 1 : 0.75;
}
/** Both x and y go from -1 to 1. Returns null when the label should be hidden. */
function positionOnScreen({ player, camera }, marker, isGoal) {
  const distance = player.pos.distanceTo(marker.at);
  if (!isGoal && (distance > 90 || distance < 9)) return null;
  point.copy(marker.at);
  point.y += marker.height;
  point.project(camera);
  let { x, y } = point;
  const isBehind = point.z > 1;
  if (!isGoal && (isBehind || Math.abs(x) > 1 || Math.abs(y) > 1)) return null;
  if (isBehind) {
    x = -Math.sign(x) * 2; // turn this way
    y = clamp(-y, -0.4, 0.4);
  }
  return { x: clamp(x, -0.92, 0.92), y: clamp(y, -0.75, 0.72), distance };
}
