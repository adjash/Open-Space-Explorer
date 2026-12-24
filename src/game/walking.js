// Walking, running, jumping, swimming and the jetpack.
import { Vector3 } from "three";
import { GEAR } from "../data.js";
import { audio } from "../interface/sound.js";
import { lerp } from "../maths.js";
import { collide } from "./collisions.js";

const WALK_SPEED = 5.4, // metres per second
  RUN_SPEED = 8.6,
  JUMP_SPEED = 8.2,
  GRAVITY = 22,
  WATER_LEVEL = -0.95,
  FURTHEST_SWIM = 93, // metres from the middle of the island
  STRIDE = 2.3; // metres between footsteps

/** Runs on every frame while walking. */
export function walk(game, dt) {
  const { player } = game;
  steer(game, dt);
  const swimming = swimOrFall(game, dt);
  jump(game, swimming);
  useJetpack(game, dt, swimming);
  move(game, dt);
  stayInTheWorld(game);
  const speed = Math.hypot(player.vel.x, player.vel.z);
  if (player.ground && speed > 1) takeSteps(player, speed * dt);
}

function steer({ keys, gamepad, player }, dt) {
  const held = (...codes) => (codes.some((code) => keys[code]) ? 1 : 0),
    forward = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown") + gamepad.y,
    sideways =
      held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + gamepad.x,
    running = held("ShiftLeft", "ShiftRight") || gamepad.run,
    // so walking diagonally is not faster
    speed =
      (running ? RUN_SPEED : WALK_SPEED) /
      Math.max(1, Math.hypot(forward, sideways)),
    sin = Math.sin(player.yaw),
    cos = Math.cos(player.yaw),
    grip = 1 - Math.exp(-(player.ground ? 13 : 5) * dt);
  player.vel.x = lerp(
    player.vel.x,
    (cos * sideways - sin * forward) * speed,
    grip,
  );
  player.vel.z = lerp(
    player.vel.z,
    (-sin * sideways - cos * forward) * speed,
    grip,
  );
}

/** Returns whether the player is in the sea. */
function swimOrFall(game, dt) {
  const { pos, vel } = game.player,
    overSea = game.terrain.height(pos.x, pos.z) < 0.2,
    swimming = overSea && pos.y < WATER_LEVEL + 0.25;
  if (swimming) {
    // float up to the surface
    vel.y = lerp(vel.y, (WATER_LEVEL - pos.y) * 5, 1 - Math.exp(-8 * dt));
    vel.x *= 1 - 1.5 * dt;
    vel.z *= 1 - 1.5 * dt;
    if (!game.wet) audio.play("splash", 0.6);
  } else vel.y -= GRAVITY * dt;
  game.wet = swimming;
  return swimming;
}

function jump(game, swimming) {
  const { player, keys } = game;
  if (!keys.Space) game.held = false;
  else if ((player.ground || swimming) && !game.held) {
    player.vel.y = swimming ? 6.5 : JUMP_SPEED;
    player.ground = false;
    game.held = true; // until the key is let go
  }
}

function useJetpack(game, dt, swimming) {
  const { player, state } = game,
    tank = GEAR.jet[state.gear.jet].fuel, // seconds, 0 without a jetpack
    onFoot = player.ground || swimming,
    // after a jump, wait until the player is nearly at the top
    ready = !game.held || player.vel.y < 3,
    flying = game.keys.Space && tank && player.fuel > 0 && !onFoot && ready;
  if (onFoot) player.fuel = Math.min(tank, player.fuel + dt * tank * 1.4);
  audio.engine(flying ? 0.25 : 0, 1.5);
  if (!flying) return;
  player.fuel -= dt;
  player.vel.y = Math.min(player.vel.y + 46 * dt, 8.5);
  if (Math.random() < dt * 40) {
    const position = new Vector3(Math.random() - 0.5, 0.3, Math.random() - 0.5)
        .multiplyScalar(0.5)
        .add(player.pos),
      color = state.gear.jet > 1 ? 0xffd76a : 0xffffff;
    game.puffs.add(position, new Vector3(0, -5, 0), 0.13, 0.6, color);
  }
}

// Moves at most 15 cm at a time, so fast falls can't pass through thin ground.
function move(game, dt) {
  const { player } = game,
    steps = Math.max(1, Math.ceil((player.vel.length() * dt) / 0.15));
  player.ground = false;
  for (let i = 0; i < steps; i++) {
    player.pos.addScaledVector(player.vel, dt / steps);
    collide(game);
  }
}

function stayInTheWorld(game) {
  const { pos } = game.player;
  if (pos.y < -55) pos.y = game.terrain.height(pos.x, pos.z) + 1;
  const fromCentre = Math.hypot(pos.x, pos.z);
  if (fromCentre <= FURTHEST_SWIM) return;
  pos.x *= FURTHEST_SWIM / fromCentre;
  pos.z *= FURTHEST_SWIM / fromCentre;
  game.ui.once(
    "sea",
    "Too far to swim",
    "You will need a rocket to leave this island.",
  );
}

function takeSteps(player, distance) {
  player.bob += distance;
  player.step += distance;
  if (player.step < STRIDE) return;
  player.step = 0;
  audio.play("step", 0.25, 0.8);
}
