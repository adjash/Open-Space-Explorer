// Keeps the player out of the ground, rocks, trees and buildings.
import { Vector3 } from "three";
import { PAD_TOP } from "../models/index.js";
import { SITES } from "../world/terrain.js";

// The body is three balls on top of each other: height above the feet, then radius.
const FEET = [0.38, 0.38];
const BODY = [FEET, [0.85, 0.34], [1.3, 0.3]];
const HEAD_ROOM = 1.75; // needed to step up
const STEP_HEIGHT = 0.42;
const PAD_RADIUS = [0, 2.75, 5.6, 5.6]; // for each level of launch pad

// Points all around a ball: straight down, straight up, and three rings of eight.
const DIRECTIONS = [new Vector3(0, -1, 0), new Vector3(0, 1, 0)];
for (const y of [-0.7, 0, 0.7])
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4,
      radius = Math.sqrt(1 - y * y);
    DIRECTIONS.push(
      new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
    );
  }

const wayOut = new Vector3(),
  shapeWayOut = new Vector3(),
  spot = new Vector3();

export function collide(game) {
  const { player, rocket, state } = game;
  collideWithGround(game);
  game.plants.solid(player.pos, 0.3, (x, z, radius) =>
    keepAway(player, x, z, radius),
  );
  keepOutOfBuilding(player, game.forge, 3.9, 3.2, -0.2);
  keepOutOfBuilding(player, game.shop, 4, 3.4, -0.6);
  standOn(player, SITES.pad, PAD_RADIUS[state.pad], PAD_TOP[state.pad]);
  if (rocket.visible)
    keepAway(
      player,
      rocket.position.x,
      rocket.position.z,
      rocket.userData.radius + 0.4,
    );
}

/** The ground plus the rocks and ore lumps close to the player. */
class SolidGround {
  constructor(game) {
    const { pos } = game.player;
    this.terrain = game.terrain;
    this.shapes = game.ores.lumpsNear(pos, game.plants.rocksNear(pos, []));
  }
  /** How deep a point is inside something solid, in metres. */
  depthAt(x, y, z) {
    let deepest = this.terrain.density(x, y, z);
    if (!this.shapes.length) return deepest;
    spot.set(x, y, z);
    for (const shape of this.shapes)
      deepest = Math.max(deepest, shape.touch(spot, shapeWayOut));
    return deepest;
  }
  isFree(x, y, z) {
    return this.depthAt(x, y, z) <= 0;
  }
  /** Sets wayOut to the shortest way out of whatever is there. Returns true for a rock or ore. */
  findWayOut({ x, y, z }) {
    let deepest = this.terrain.density(x, y, z),
      isRock = false;
    this.terrain.normal(x, y, z, wayOut);
    spot.set(x, y, z);
    for (const shape of this.shapes) {
      const depth = shape.touch(spot, shapeWayOut);
      if (depth <= Math.max(deepest, 0)) continue;
      deepest = depth;
      isRock = true;
      wayOut.copy(shapeWayOut);
    }
    return isRock;
  }
}

function collideWithGround(game) {
  const { player } = game,
    ground = new SolidGround(game);
  for (const ball of BODY)
    for (let attempt = 0; attempt < 2; attempt++) {
      const contact = deepestContact(ground, player, ball);
      if (!contact) break;
      const isRock = ground.findWayOut(contact.point),
        isFoot = ball === FEET;
      if (isFoot && canWalkOn(isRock)) {
        const mostAtOnce = isRock ? 0.1 : 0.25;
        rise(player, Math.min(contact.depth / wayOut.y, mostAtOnce));
      } else if (isFoot && canStepUp(ground, player, contact.point, isRock))
        rise(player, 0.07);
      else pushBack(player, contact, isRock, isFoot);
    }
  const { pos, vel } = player,
    fallingSlowly = vel.y <= 0 && vel.y > -3;
  if (fallingSlowly && !ground.isFree(pos.x, pos.y - 0.12, pos.z))
    player.ground = true;
}

function deepestContact(ground, player, [height, radius]) {
  let deepest = 0,
    direction = null;
  const point = new Vector3(),
    placePoint = (towards) => {
      point.copy(towards).multiplyScalar(radius).add(player.pos);
      point.y += height;
    };
  for (const towards of DIRECTIONS) {
    placePoint(towards);
    const depth = ground.depthAt(point.x, point.y, point.z);
    if (depth > deepest) [deepest, direction] = [depth, towards];
  }
  if (!direction) return null;
  placePoint(direction);
  return { depth: deepest, direction, point };
}

// A rock's sides are too steep to stroll up: step over low ones, jump onto tall ones.
const canWalkOn = (isRock) => wayOut.y > (isRock ? 0.7 : 0.45);

function canStepUp(ground, player, point, isRock) {
  const { pos } = player,
    stepTop = point.y + STEP_HEIGHT;
  return (
    ground.isFree(point.x, stepTop, point.z) &&
    (!isRock ||
      ground.isFree(
        point.x - wayOut.x * 0.3,
        stepTop,
        point.z - wayOut.z * 0.3,
      )) &&
    ground.isFree(pos.x, pos.y + HEAD_ROOM, pos.z)
  );
}

function rise(player, height) {
  player.pos.y += height;
  player.ground = true;
  if (player.vel.y < 0) player.vel.y = 0;
}

function pushBack(player, { depth, direction }, isRock, isFoot) {
  if (wayOut.dot(direction) > 0) wayOut.copy(direction).negate();
  // straight back, or leaning on a rock would lift the player up it
  if (isRock && Math.abs(wayOut.y) < 0.7) wayOut.setY(0).normalize();
  player.pos.addScaledVector(wayOut, Math.min(depth, 0.25));
  const intoSurface = player.vel.dot(wayOut);
  if (intoSurface < 0) player.vel.addScaledVector(wayOut, -intoSurface);
  if (isFoot && wayOut.y > 0.3) player.ground = true;
}

/** Keeps the player's middle outside a circle. */
function keepAway({ pos }, x, z, radius) {
  const offsetX = pos.x - x,
    offsetZ = pos.z - z,
    distance = Math.hypot(offsetX, offsetZ);
  if (distance >= radius || distance < 1e-4) return;
  pos.x = x + (offsetX / distance) * radius;
  pos.z = z + (offsetZ / distance) * radius;
}

/** Keeps the player outside a box that turns with the building. */
function keepOutOfBuilding({ pos }, building, halfWidth, halfDepth, centreZ) {
  if (pos.y > building.position.y + 7) return;
  const cos = Math.cos(building.rotation.y),
    sin = Math.sin(building.rotation.y),
    offsetX = pos.x - building.position.x,
    offsetZ = pos.z - building.position.z;
  let x = offsetX * cos - offsetZ * sin,
    z = offsetX * sin + offsetZ * cos - centreZ;
  const insideX = halfWidth - Math.abs(x),
    insideZ = halfDepth - Math.abs(z);
  if (insideX <= 0 || insideZ <= 0) return;
  // leave through the nearest wall
  if (insideX < insideZ) x = Math.sign(x) * halfWidth;
  else z = Math.sign(z) * halfDepth;
  z += centreZ;
  pos.x = building.position.x + x * cos + z * sin;
  pos.z = building.position.z - x * sin + z * cos;
}

/** Lifts the player onto a low, round platform. height: how far the top is above the place. */
function standOn(player, place, radius, height) {
  const { pos, vel } = player,
    top = place.y + height - 0.02,
    distance = Math.hypot(pos.x - place.x, pos.z - place.z);
  if (distance >= radius || pos.y >= top) return;
  pos.y = Math.min(top, pos.y + 0.15);
  vel.y = Math.max(0, vel.y);
  player.ground = true;
}
