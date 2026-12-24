// What you see on every frame: the camera, light, shadows, the tool in your hands and the scenery.
import { Color, Vector3 } from "three";
import { GEAR, TOOLS } from "../data.js";
import { sharedUniforms } from "../graphics/materials.js";
import { clamp, lerp, smoothstep } from "../maths.js";
import { SUN } from "../world/sky.js";
import { SITES } from "../world/terrain.js";
import { canSwing, isCarrying, swingPose } from "./tool-swing.js";

const UP = new Vector3(0, 1, 0),
  // sideways and upwards, as seen from the sun
  SHADOW_RIGHT = new Vector3().crossVectors(UP, SUN).normalize(),
  SHADOW_UP = new Vector3().crossVectors(SUN, SHADOW_RIGHT);
const DAY_FOG = new Color(0xd9c19a), // matches the horizon in graphics/shaders/sky.frag.glsl
  CAVE_FOG = new Color(0x1a130f);

/** How much of the remaining distance to cover in this frame, for smooth movement. */
const ease = (speed, dt) => 1 - Math.exp(-speed * dt);

export const isFlying = (game) =>
  game.mode === "flight" || game.mode === "landed";

// ---- Camera ----

export function moveWalkingCamera(game, dt) {
  const { camera, player } = game;
  camera.rotation.set(player.pitch, player.yaw, 0);
  // follow steps smoothly, but not a long fall or a taxi ride
  game.eyeY = lerp(game.eyeY ?? player.pos.y, player.pos.y, ease(18, dt));
  if (Math.abs(game.eyeY - player.pos.y) > 1) game.eyeY = player.pos.y;
  const bob = Math.sin(player.bob * 2.7) * 0.035;
  camera.position.set(player.pos.x, game.eyeY + 1.48 + bob, player.pos.z);
  if (camera.view) camera.clearViewOffset();
  camera.updateMatrixWorld();
}
/** Circles slowly around the town. */
export function moveTitleCamera(game) {
  const { camera } = game,
    angle = game.time * 0.035 + 2.45;
  camera.position.set(Math.sin(angle) * 44, 20, Math.cos(angle) * 44 + 4);
  camera.lookAt(0, 9, 4);
  shiftView(camera, innerWidth * 0.14);
}
export function movePanelCamera(game, dt) {
  const { camera } = game;
  if (game.ui.kind === "builder") {
    const { rocket } = game,
      height = rocket.visible ? rocket.userData.height : 2.5,
      front = game.state.pad ? Math.PI : -0.5,
      angle = front + Math.sin((game.viewAngle += dt * 0.3)) * 0.85,
      distance = 2.6 + height * 1.35,
      { x, y, z } = game.rocketSpot();
    camera.position.set(
      x + Math.sin(angle) * distance,
      y + height * 0.62 + 0.4,
      z + Math.cos(angle) * distance,
    );
    camera.lookAt(x, y + height * 0.46, z);
    shiftView(camera, Math.min(250, innerWidth * 0.17));
  } else if (game.ui.kind === "results") {
    const { x, y, z } = SITES.pad;
    camera.position.set(x - 9, y + 4, z - 14);
    camera.lookAt(x, y + 4, z);
  }
}
/** Moves the middle of the picture sideways, to leave room for a menu. */
function shiftView(camera, pixels) {
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    -pixels,
    0,
    innerWidth,
    innerHeight,
  );
}

// ---- Everything around you ----

export function updateView(game, dt) {
  const { camera } = game,
    altitude = altitudeOf(game, camera.position);
  setNearLimit(camera, isFlying(game) ? clamp(altitude * 0.004, 0.3, 3) : 0.06);
  wobbleRocket(game, dt);
  updateLight(game, dt, altitude);
  if (game.tool) holdTool(game, dt);
  turnShopkeeper(game, game.forge, dt);
  turnShopkeeper(game, game.shop, dt);
  burnForge(game, dt);

  const timeSpeed = isFlying(game) && game.keys.KeyT ? 2 : 1,
    { x, y, z } = camera.position;
  game.puffs.update(dt * timeSpeed, new Vector3(x, y - 0.5, z));
  if (altitude < 3000) game.plants.update(dt, altitude);
  game.plants.place(camera.position);
  game.sky.update(camera);
  const searchFrom = game.mode === "title" ? SITES.spawn : game.player.pos;
  game.ores.update(searchFrom, game.sniff());
  game.ores.glint.visible = game.mode === "walk";
  game.cullTimer = (game.cullTimer || 0) + dt;
  if (game.cullTimer > 0.25) {
    game.cullTimer = 0;
    game.terrain.cull(camera.position, isFlying(game));
  }
  updateShadows(game, altitude);
}

/** Metres above the sea, which curves away with the planet. */
function altitudeOf(game, position) {
  const { radius } = game.planet;
  if (position.length() < 300) return Math.max(0, position.y);
  const fromCentre = Math.hypot(position.x, position.y + radius, position.z);
  return Math.max(0, fromCentre - radius);
}
function setNearLimit(camera, near) {
  if (Math.abs(near - camera.near) < 0.02) return;
  camera.near = near;
  camera.updateProjectionMatrix();
}

// A new part makes the rocket wobble like jelly.
function wobbleRocket(game, dt) {
  if (!(game.squash > 0)) return;
  game.squash = Math.max(0, game.squash - dt * 2.2);
  const wobble = Math.sin(game.squash * 14) * game.squash * 0.16;
  game.rocket.scale.set(1 + wobble, 1 - wobble, 1 + wobble);
}

function updateLight(game, dt, altitude) {
  const { scene } = game,
    lamp = GEAR.lamp[game.state.gear.lamp];
  game.caveAmount = lerp(game.caveAmount || 0, caveDarkness(game), ease(3, dt));
  const cave = (sharedUniforms.cave.value = game.caveAmount);
  game.lamp.intensity = lamp.power * cave;
  game.lamp.distance = lamp.range;
  scene.fog.color.copy(DAY_FOG).lerp(CAVE_FOG, cave);
  scene.fog.near = lerp(90 + altitude * 6, 8, cave);
  scene.fog.far = lerp(420 + altitude * 16, 46, cave);
  game.hemi.intensity = lerp(1.7, 0.9, smoothstep(2500, 6000, altitude));
}
/** 0 in the open, up to 1 deep down with ground between you and the sun. */
function caveDarkness({ terrain, camera, mode }) {
  if (mode === "flight" || mode === "landed") return 0;
  const { x, y, z } = camera.position,
    depth = terrain.height(x, z) - y;
  if (depth <= 0.5) return 0;
  for (let i = 1; i < 8; i++)
    if (terrain.density(x + SUN.x * i, y + i * 1.3, z + SUN.z * i) > 0)
      return smoothstep(0.5, 5, depth);
  return 0;
}

function holdTool(game, dt) {
  const { tool, player } = game,
    { id } = TOOLS[game.state.gear.tool],
    sway = Math.sin(player.bob * 1.35) * 0.012,
    breathing = Math.sin(game.time * 1.6) * 0.004,
    bob = Math.sin(player.bob * 2.7) * 0.012 + breathing;
  tool.visible = game.mode === "walk";
  tool.scale.setScalar(0.82);
  game.readiness = lerp(game.readiness || 0, game.mouse ? 1 : 0, ease(9, dt));
  if (canSwing(id)) {
    const [right, up, forward, tipUp, turnLeft, roll] = swingPose(
      id,
      game.swing,
      game.swingResult,
      game.readiness,
    );
    tool.position.set(right + sway, up + bob, -forward);
    tool.rotation.set(tipUp, turnLeft, roll, "YXZ");
    const { load } = tool.userData; // the soil on the shovel
    if (load) load.visible = isCarrying(game.swing, game.swingResult);
  } else {
    const shake = game.mouse ? Math.random() * 0.018 : 0;
    tool.position.set(0.36 + sway, -0.4 + bob, -0.52 + shake);
    tool.rotation.set(0.08, 0.12, 0);
  }
}

// Shopkeepers breathe, and turn to face you.
function turnShopkeeper(game, building, dt) {
  const { npc } = building.userData,
    breath = Math.sin(game.time * 2.4 + building.position.x);
  npc.scale.y = 1 + breath * 0.018;
  if (isFlying(game)) return;
  const viewer = building.worldToLocal(game.camera.position.clone()),
    towardsYou = Math.atan2(
      viewer.x - npc.position.x,
      viewer.z - npc.position.z,
    );
  npc.rotation.y = lerp(
    npc.rotation.y,
    clamp(towardsYou, -1.1, 1.1),
    Math.min(1, dt * 4),
  );
}
function burnForge(game, dt) {
  const { forge, time } = game,
    { fire, light, chimney } = forge.userData,
    flicker = 0.9 + 0.12 * Math.sin(time * 13) + 0.06 * Math.sin(time * 31);
  fire[0].scale.setScalar(flicker);
  fire[1].scale.setScalar(2 - flicker);
  light.intensity = 15 * flicker;
  if (isFlying(game)) return;
  game.chimneyTimer = (game.chimneyTimer || 0) + dt;
  if (game.chimneyTimer < 0.42) return;
  game.chimneyTimer = 0;
  const top = forge.localToWorld(chimney.clone()),
    drift = new Vector3(0.4, 1.7, 0.2);
  game.puffs.add(top, drift, 0.34, 3.4, 0xf2ecff, { grow: 2.4, drag: 0.2 });
}

// ---- Shadows ----

export function setShadowArea(game, size) {
  const shadowCamera = game.sun.shadow.camera;
  shadowCamera.left = shadowCamera.bottom = -size;
  shadowCamera.right = shadowCamera.top = size;
  shadowCamera.near = 1;
  shadowCamera.far = 320;
  shadowCamera.updateProjectionMatrix();
  game.shadowSize = size;
}

/** The point that shadows are drawn around. */
function shadowCentre(game) {
  if (isFlying(game)) return game.rocket.position;
  return game.mode === "title" ? new Vector3(0, 6, 4) : game.camera.position;
}

// Redrawing the shadows costs about as much as the rest of the picture, so it only happens
// after a few steps, or when something that casts one changes.
function updateShadows(game, altitude) {
  const size = isFlying(game) || game.mode === "title" ? 60 : 46;
  if (size !== game.shadowSize) setShadowArea(game, size);
  const centre = shadowCentre(game),
    { shadowMap } = game.renderer;
  shadowMap.autoUpdate = false;
  if (!shadowsAreOld(game, centre, altitude)) return;
  game.shadowFocus = centre.clone();
  // move by whole shadow pixels, so the edges of shadows stay still
  const pixel = (size * 2) / game.sun.shadow.mapSize.x,
    snapped = (axis) => Math.round(centre.dot(axis) / pixel) * pixel,
    target = game.sun.target.position;
  target
    .copy(SUN)
    .multiplyScalar(centre.dot(SUN))
    .addScaledVector(SHADOW_RIGHT, snapped(SHADOW_RIGHT))
    .addScaledVector(SHADOW_UP, snapped(SHADOW_UP));
  game.sun.position.copy(target).addScaledVector(SUN, 150);
  shadowMap.needsUpdate = true;
}
function shadowsAreOld(game, centre, altitude) {
  game.frameCount = (game.frameCount || 0) + 1;
  // high up the rocket is all that casts a shadow, so it can be redrawn on every frame
  if (isFlying(game)) return altitude >= 150 || game.frameCount % 2 === 0;
  const casters = [
      game.mode,
      game.shadowSize,
      game.terrain.version,
      game.plants.version,
      game.ores.mined.size,
      game.pad.uuid,
      game.rocket.uuid,
      game.rocket.visible,
    ].join(),
    changed = casters !== game.shadowCasters;
  game.shadowCasters = casters;
  return changed || game.shadowFocus.distanceTo(centre) >= 4;
}
