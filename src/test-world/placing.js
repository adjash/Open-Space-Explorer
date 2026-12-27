// Puts buildings, plants and ore into the test world, and remembers them for next time.
import { Box3, Vector3 } from "three";
import { findThing } from "./catalogue.js";

const FURTHEST = 30; // metres

/** Places something where the player is looking, facing the player. */
export function placeAhead(game, thing) {
  const { camera, player } = game,
    aim = camera.getWorldDirection(new Vector3()),
    lookingAt = game.terrain.raycast(camera.position, aim, FURTHEST),
    model = thing.model?.(),
    size = model ? measure(model) : { halfDepth: 0.5 },
    // never on top of the player
    closest = size.halfDepth + 2,
    distance = Math.max(closest, lookingAt?.distance ?? closest + 3);
  const place = {
    name: thing.name,
    x: player.pos.x - Math.sin(player.yaw) * distance,
    z: player.pos.z - Math.cos(player.yaw) * distance,
    turn: player.yaw,
  };
  game.state.placed.push(place);
  addToWorld(game, place, model);
}

/** Puts back everything that was placed before. Things that no longer exist are left out. */
export function restorePlaced(game) {
  game.state.placed = game.state.placed.filter(({ name }) => findThing(name));
  for (const place of game.state.placed) addToWorld(game, place);
}

export function removeLast(game) {
  const last = game.state.placed.pop();
  if (last) takeAway(game, last);
}
export function removeAll(game) {
  while (game.state.placed.length) removeLast(game);
}

// What stands where: the save only holds names and places, so models are kept here.
const inWorld = new Map();

function addToWorld(game, place, model) {
  const thing = findThing(place.name),
    { x, z, turn } = place,
    y = game.terrain.height(x, z);
  if (thing.ore) {
    const ore = game.ores.add({
      type: thing.ore,
      pos: new Vector3(x, y + 0.12, z),
      size: 1.1,
      rotation: turn,
      onSurface: true,
    });
    inWorld.set(place, { ore });
    updateOres(game);
    return;
  }
  model ??= thing.model();
  const building = { model, ...measure(model) };
  model.position.set(x, y, z);
  model.rotation.y = turn;
  game.scene.add(model);
  if (thing.solid) game.buildings.push(building);
  inWorld.set(place, { building });
  redrawShadows(game);
}

function takeAway(game, place) {
  const { ore, building } = inWorld.get(place);
  inWorld.delete(place);
  if (ore) {
    game.ores.mine(ore);
    updateOres(game);
    return;
  }
  game.scene.remove(building.model);
  game.buildings = game.buildings.filter((other) => other !== building);
  redrawShadows(game);
}

/** The box around a model, before it is moved or turned. */
export function measure(model) {
  const { min, max } = new Box3().setFromObject(model),
    body = 0.3; // the player's own size
  return {
    halfWidth: Math.max(-min.x, max.x) + body,
    halfDepth: (max.z - min.z) / 2 + body,
    centreZ: (max.z + min.z) / 2,
    height: max.y,
  };
}
const updateOres = (game) =>
  game.ores.update(game.player.pos, game.sniff(), true);
const redrawShadows = (game) => (game.shadowCasters = null);
