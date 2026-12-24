// A flight from countdown to landing. The physics is in flight-physics.js.
import { Quaternion, Vector3 } from "three";
import { MILESTONES, ORBIT_REWARD } from "../data.js";
import { input } from "../interface/controller.js";
import { cash, findElement, metres } from "../interface/menus.js";
import { audio } from "../interface/sound.js";
import { clamp, lerp, smoothstep } from "../maths.js";
import { parachute } from "../models/index.js";
import { HALF_WORLD, SITES } from "../world/terrain.js";
import { prepareFlightDisplay, updateFlightDisplay } from "./flight-display.js";
import { Flight } from "./flight-physics.js";

const UP = new Vector3(0, 1, 0);
const SPACE = 5000; // metres
const CRASH_SPEED = 16; // metres per second

const randomVector = () =>
  new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);

export function launch(game) {
  game.mode = "flight";
  game.lock();
  game.state.stats.launches++;
  game.camera.clearViewOffset();
  game.setRocket();
  game.rocket.rotation.y = 0;
  game.flight = new Flight(game.planet, game.state.fit, game.rocket.position);
  game.flight.engine = true;
  game.count = 3.2; // seconds until lift-off
  game.auto = false;
  game.flightYaw = 0.6;
  game.flightPitch = 0.02;
  game.flightZoom = 1;
  game.shake = 0;
  game.newMiles = []; // prizes won on this flight
  game.orbited = false;
  game.loose = null; // boosters that were dropped
  prepareFlightDisplay(game);
  game.ui.once(
    "fly",
    "Steering",
    "{tilt} tilts the rocket. Keep the red dot near the middle of the dial, or on the star if there is one.",
  );
}

/** Runs on every frame of a flight. */
export function fly(game, dt) {
  if (game.count > 0) countDown(game, dt);
  else {
    // two small steps for each frame keep the physics steady
    const steps = 2 * (game.keys.KeyT ? 4 : 1);
    for (let i = 0; i < steps; i++) {
      moveRocket(game, dt / 2);
      if (game.mode === "landed") return;
    }
    givePrizes(game);
    showRocket(game, dt);
    if (game.loose) moveLooseBoosters(game, dt);
    if (game.chute) showParachute(game, dt);
  }
  moveFlightCamera(game, dt);
  updateFlightDisplay(game);
}

function countDown(game, dt) {
  const before = Math.ceil(game.count);
  game.count -= dt;
  const after = Math.ceil(game.count);
  if (before !== after && after > 0 && after < 4) {
    game.ui.big(after, "", 0.9);
    audio.play("pop2", 1, 0.8);
  }
  if (game.count > 0) return;
  game.ui.big("Lift-off", "", 1.2);
  audio.play("ignite", 0.9);
  game.shake = 0.6;
  game.gamepad.rumble(0.9, 0.6, 900);
}

function moveRocket(game, dt) {
  const { flight } = game;
  let steering;
  if (game.auto) {
    const guide = flight.guide();
    flight.engine = guide.engine;
    steering = flight.autosteer(guide.dir);
  } else steering = steeringFromKeys(game);
  flight.step(dt, steering);
  if (game.auto && flight.boosters && flight.boosterFuel <= 0) {
    flight.drop();
    dropBoosters(game);
  }

  const ground = groundBelow(game),
    aboveGround =
      ground === null
        ? flight.altitude + flight.startAltitude
        : flight.pos.y - ground,
    falling = flight.time > 1 && flight.climbSpeed < 0;
  if (falling && flight.lift && aboveGround < 0.15) {
    land(game, flight.vel.length(), ground === null || ground < 0.3);
    return;
  }
  const chuteHeight = clamp(-flight.climbSpeed * 5, 45, 600),
    needsChute = falling && flight.climbSpeed < -4 && !flight.burning;
  if (needsChute && !flight.chute && aboveGround < chuteHeight)
    openParachute(game);
  if (flight.orbit && !game.orbited) celebrateOrbit(game);
}

/** Which axis to turn around, from the keys or the left stick. */
function steeringFromKeys({ flight, keys, gamepad, cameraForward }) {
  const { up } = flight,
    forward = cameraForward
      .clone()
      .addScaledVector(up, -cameraForward.dot(up))
      .normalize(),
    right = forward.clone().cross(up),
    held = (...codes) => (codes.some((code) => keys[code]) ? 1 : 0),
    tiltForward =
      held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown") + gamepad.y,
    tiltRight =
      held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + gamepad.x;
  return new Vector3()
    .addScaledVector(right, -tiltForward)
    .addScaledVector(forward, tiltRight);
}

/** Height of the island or the sea under the rocket, or null when it is far from both. */
function groundBelow({ flight, terrain, planet }) {
  const { x, z } = flight.pos;
  if (
    Math.abs(x) >= HALF_WORLD ||
    Math.abs(z) >= HALF_WORLD ||
    flight.altitude >= 200
  )
    return null;
  // the sea curves away with the planet
  const sea = -(x * x + z * z) / (2 * planet.radius);
  return Math.max(terrain.height(x, z), sea);
}

export function dropBoosters(game) {
  const { flight, rocket, scene } = game;
  audio.play("clank");
  audio.play("whoosh", 0.5);
  game.loose = rocket.userData.boosters.map(({ model, side }) => {
    scene.attach(model);
    const sideways = new Vector3(side * 6, 0, 0).applyQuaternion(
      flight.rotation,
    );
    return { model, side, vel: sideways.add(flight.vel) };
  });
}
function moveLooseBoosters({ loose, flight }, dt) {
  for (const { model, side, vel } of loose) {
    vel.addScaledVector(flight.up, -9 * dt);
    model.position.addScaledVector(vel, dt);
    model.rotateZ(side * dt * 1.5);
    model.rotateX(dt);
  }
}

function openParachute(game) {
  game.flight.chute = true;
  audio.play("chute");
  game.chute = parachute();
  game.scene.add(game.chute);
  game.chuteOpen = 0;
}
function showParachute(game, dt) {
  const { chute, flight } = game,
    { radius, height } = game.rocket.userData;
  game.chuteOpen = Math.min(1, game.chuteOpen + dt * 2.5);
  const size = radius * 4.2 * (0.3 + 0.7 * game.chuteOpen);
  chute.scale.set(size, size * (0.8 + 0.2 * game.chuteOpen), size);
  chute.position.copy(flight.pos).addScaledVector(flight.nose, height * 0.92);
  chute.quaternion.setFromUnitVectors(UP, flight.up);
}

function celebrateOrbit(game) {
  const { state } = game;
  game.orbited = true;
  state.orbits++;
  if (state.orbits === 1) {
    game.newMiles.push(["First orbit", ORBIT_REWARD]);
    game.earn(ORBIT_REWARD);
  }
  audio.play("cheer");
  audio.play("confetti");
  game.ui.big("You are in orbit", input.text("Press {recover} to fly home"), 6);
  state.best = Math.max(state.best, game.flight.highest);
  game.save();
}
/** Pays for every height that was reached for the first time. */
function givePrizes(game) {
  const { state, flight } = game;
  while (
    state.miles < MILESTONES.length &&
    flight.highest >= MILESTONES[state.miles][0]
  ) {
    const [height, prize] = MILESTONES[state.miles],
      isSpace = height === SPACE;
    state.miles++;
    game.earn(prize);
    game.newMiles.push([metres(height), prize]);
    audio.play(isSpace ? "space" : "milestone");
    game.ui.big(
      isSpace ? "You reached space" : metres(height),
      "+" + cash(prize),
      isSpace ? 3.5 : 1.6,
    );
  }
}

// ---- What you see ----

function showRocket(game, dt) {
  const { flight, rocket } = game,
    { flames, boosters } = rocket.userData,
    engine = game.state.fit.engine,
    thrusting = flight.burning || flight.boosting,
    air = Math.exp(-Math.max(0, flight.altitude) / 1800); // 1 on the ground, 0 in space
  rocket.position.copy(flight.pos);
  rocket.quaternion.copy(flight.rotation);
  const flameLength = [0.5, 0.8, 1, 1.25, 1.5][engine];
  for (const flame of flames) flicker(flame, flight.burning, flameLength);
  for (const booster of boosters) flicker(booster.flame, flight.boosting, 1.2);
  audio.engine(thrusting ? 0.35 + 0.12 * engine : 0, 0.4 + engine * 0.12);
  game.shake = lerp(game.shake, thrusting ? 0.12 * air + 0.03 : 0, dt * 3);
  if (thrusting && air > 0.05) {
    game.smokeToEmit = (game.smokeToEmit || 0) + dt * 46;
    for (; game.smokeToEmit > 1; game.smokeToEmit--) addSmoke(game);
  }
}
function flicker(flame, isBurning, length) {
  flame.visible = isBurning;
  const size = (flame.userData.baseScale ??= flame.scale.x),
    random = () => size * (0.85 + Math.random() * 0.3);
  flame.scale.set(random(), random() * length, random());
}
function addSmoke(game) {
  const { flight } = game,
    { radius } = game.rocket.userData,
    usesWater = game.state.fit.engine === 0,
    backwards = flight.nose.multiplyScalar(-1),
    position = flight.pos
      .clone()
      .addScaledVector(backwards, radius * 1.5)
      .addScaledVector(randomVector(), radius),
    // smoke spreads out when it hits the ground
    spread = flight.altitude < 12 ? 12 * radius : 2.5,
    velocity = randomVector()
      .setY(0)
      .multiplyScalar(spread)
      .addScaledVector(backwards, usesWater ? 14 : 9 + radius * 8)
      .addScaledVector(flight.vel, 0.25);
  if (usesWater)
    game.puffs.add(position, velocity, radius * 0.35, 0.8, 0x9fe2ff, {
      grow: 0,
      drag: 1.4,
      gravity: 9,
    });
  else {
    const color = Math.random() < 0.2 ? 0xffc36b : 0xffffff;
    game.puffs.add(position, velocity, radius * 0.75, 1.9, color, {
      grow: 2.4,
      drag: 1.4,
      gravity: 0,
    });
  }
}

/** Follows the rocket. The mouse or right stick turns the camera around it. */
export function moveFlightCamera(game) {
  const { camera, flight, terrain } = game,
    { up } = flight,
    { height, radius } = game.rocket.userData,
    // look down on the planet from high up
    pitch = Math.min(
      1.5,
      game.flightPitch + 0.72 * smoothstep(900, SPACE, flight.altitude),
    ),
    distance =
      (3.4 + height * 2) *
      game.flightZoom *
      (1 + 0.35 * smoothstep(0, 400, flight.altitude)),
    middle = flight.pos.clone().addScaledVector(flight.nose, height * 0.45),
    direction = new Vector3(
      Math.sin(game.flightYaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(game.flightYaw) * Math.cos(pitch),
    ).applyQuaternion(new Quaternion().setFromUnitVectors(UP, up));
  const { position } = camera;
  position.copy(middle).addScaledVector(direction, distance);
  if (Math.abs(position.x) < HALF_WORLD && Math.abs(position.z) < HALF_WORLD) {
    const ground = Math.max(0, terrain.height(position.x, position.z));
    position.y = Math.max(position.y, ground + 0.5);
  }
  const shakeSize = game.shake * (0.4 + radius) * 0.35;
  position.addScaledVector(randomVector(), shakeSize);
  camera.up.copy(up);
  camera.lookAt(middle);
  camera.up.copy(UP);
  game.cameraForward = middle.sub(position).normalize();
}

// ---- The end ----

function land(game, speed, inWater) {
  const crash = speed > CRASH_SPEED;
  if (crash) {
    audio.play("boom");
    const colors = [0xff8a1f, 0xffe25a, 0xffffff, 0x6b6580];
    game.puffs.burst(game.flight.pos, 50, colors, 13, 0.8, 1.3);
    game.rocket.visible = false;
  } else audio.play(inWater ? "splash" : "dig2");
  game.shake = crash ? 1.2 : 0;
  game.gamepad.rumble(crash ? 1 : 0.4, 0.3, crash ? 600 : 150);
  audio.engine(0);
  game.mode = "landed";
  const title = crash ? "Kaboom" : inWater ? "Splashdown" : "Safe landing";
  setTimeout(() => endFlight(game, title, crash), crash ? 1300 : 700);
}

export function endFlight(game, title, crash) {
  if (game.mode === "panel") return;
  const { flight, player, scene, state } = game,
    isRecord = flight.highest > state.best + 0.5;
  state.best = Math.max(state.best, flight.highest);
  audio.engine(0);
  if (game.chute) scene.remove(game.chute);
  for (const { model } of game.loose ?? []) scene.remove(model);
  game.chute = game.loose = null;
  findElement("#flight").hidden = true;
  findElement("#big").innerHTML = "";
  game.panelMode();
  game.setRocket();
  player.pos.set(SITES.pad.x, SITES.pad.y + 0.1, SITES.pad.z - 8);
  player.vel.set(0, 0, 0);
  player.yaw = Math.PI;
  player.pitch = 0.05;
  if (isRecord) audio.play("confetti");
  game.ui.results({
    title: game.orbited ? "Home from orbit" : title,
    highest: flight.highest,
    best: state.best,
    record: isRecord,
    rewards: game.newMiles,
    crash,
    note: crash
      ? "Rusty glued it back together. It is on the pad again."
      : nextPrizeNote(state),
  });
  game.save();
}
function nextPrizeNote(state) {
  if (state.miles >= MILESTONES.length) return "Every height prize is yours.";
  const [height, prize] = MILESTONES[state.miles],
    place = height === SPACE ? "space" : metres(height);
  return `Next prize is ${cash(prize)} for reaching ${place}. Better parts get you there.`;
}
