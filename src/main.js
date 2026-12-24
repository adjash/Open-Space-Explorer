// The game loop: walking, digging, trading, building and flying.
import "./style.css";
import * as THREE from "three";
import {
  PLANETS,
  ITEMS,
  TOOLS,
  BAGS,
  GEAR,
  PARTS,
  PADS,
  AUTOPILOT,
  MILESTONES,
  ORBIT_REWARD,
  GOALS,
} from "./data.js";
import {
  Vector3,
  sharedUniforms,
  INK,
  clamp,
  lerp,
  smoothstep,
} from "./toon.js";
import { loadSurfaces } from "./surfaces.js";
import { canSwing, swingPose, isCarrying } from "./swing.js";
import { Picture } from "./picture.js";
import { Pacer } from "./pacing.js";
import { Terrain, Ores, SITES, HALF_WORLD } from "./terrain.js";
import * as models from "./models.js";
import { Sky, Scenery, Puffs, SUN } from "./world.js";
import { Flight, estimate } from "./flight.js";
import { audio } from "./audio.js";
import { Gamepad, input } from "./gamepad.js";
import { UI, findElement, cash, metres } from "./ui.js";

const SAVE_KEY = "open-space-explorer-1",
  UP = new Vector3(0, 1, 0);
// sideways and upwards, as seen from the sun
const SHADOW_RIGHT = new Vector3().crossVectors(UP, SUN).normalize(),
  SHADOW_UP = new Vector3().crossVectors(SUN, SHADOW_RIGHT);
const PROBE_DIRECTIONS = [
  [0, -1, 0],
  [0, 1, 0],
];
for (const y of [-0.7, 0, 0.7])
  for (let i = 0; i < 8; i++) {
    const radius = Math.sqrt(1 - y * y),
      angle = (i * Math.PI) / 4;
    PROBE_DIRECTIONS.push([
      Math.cos(angle) * radius,
      y,
      Math.sin(angle) * radius,
    ]);
  }
PROBE_DIRECTIONS.forEach(
  (direction, index) => (PROBE_DIRECTIONS[index] = new Vector3(...direction)),
);
const newSave = () => ({
  money: 0,
  bag: {},
  gear: { tool: 0, bag: 0, jet: 0, lamp: 0, scanner: 0 },
  fit: { nose: -1, body: -1, engine: -1, fins: -1, boost: -1 },
  owned: { nose: [], body: [], engine: [], fins: [], boost: [] },
  pad: 0,
  autopilot: false,
  goal: 0,
  best: 0,
  miles: 0,
  orbits: 0,
  stats: { mined: 0, sold: 0, launches: 0, by: {} },
  hints: {},
  vol: 0.7,
  sens: 1,
  gfx: "auto",
  pos: null,
  edits: "",
  ore: [],
});

const DAY_FOG = 0xd9c19a; // matches the horizon colour of the sky in world.js

class Game {
  constructor() {
    this.planet = PLANETS.home;
    this.state = this.read() || newSave();
    this.keys = {};
    this.mouse = false;
    this.mode = "title";
    this.time = 0;
    this.renderer = new THREE.WebGLRenderer({
      canvas: findElement("#view"),
      antialias: false, // Picture smooths the edges instead
      powerPreference: "high-performance",
    });
    this.renderer.info.autoReset = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.picture = new Picture(this.renderer);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(DAY_FOG, 90, 420);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.06, 40000);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);
    this.sun = new THREE.DirectionalLight(0xffd6a0, 3.9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.1;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun, this.sun.target);
    this.shadowBox(48);
    this.hemi = new THREE.HemisphereLight(0xb4d3e4, 0x7d5c44, 1.7);
    this.scene.add(this.hemi);
    this.lamp = new THREE.PointLight(0xffe2ae, 3, 14, 0.55);
    this.camera.add(this.lamp);
    this.lamp.position.set(0.2, 0.25, 0);
    this.player = {
      pos: SITES.spawn.clone(),
      vel: new Vector3(),
      yaw: 0,
      pitch: -0.05,
      ground: false,
      fuel: 0,
      step: 0,
      bob: 0,
    };
    this.swing = 1;
    this.swingResult = "miss";
    this.dig = 0;
    this.flyers = [];
    this.ui = new UI(this);
    this.gamepad = new Gamepad(this);
    this.pacer = new Pacer();
    this.setGfx(this.state.gfx);
    addEventListener("resize", () => this.resize());
    this.resize();
    this.input();
  }
  shadowBox(size) {
    const shadowCamera = this.sun.shadow.camera;
    shadowCamera.left = shadowCamera.bottom = -size;
    shadowCamera.right = shadowCamera.top = size;
    shadowCamera.near = 1;
    shadowCamera.far = 320;
    shadowCamera.updateProjectionMatrix();
    this.shadowSize = size;
  }
  // Moves the shadows along with the player. Redrawing them costs about as much as the rest of
  // the picture, so it only happens after a few steps, or when something that casts one changes.
  updateShadows(focus, flying, altitude) {
    const target = this.sun.target.position,
      shape = [
        this.mode,
        this.shadowSize,
        this.terrain?.version,
        this.plants?.version,
        this.ores?.mined.size,
        this.pad?.uuid,
        this.rocket?.uuid,
        this.rocket?.visible,
      ].join(),
      shadowMap = this.renderer.shadowMap;
    this.frameCount = (this.frameCount || 0) + 1;
    shadowMap.autoUpdate = false;
    if (flying) {
      // high up the rocket is all that casts a shadow, so it can be redrawn on every frame
      if (altitude < 150 && this.frameCount % 2) return;
    } else if (
      shape === this.shadowShape &&
      this.shadowFocus.distanceTo(focus) < 4
    )
      return;
    this.shadowShape = shape;
    (this.shadowFocus ??= new Vector3()).copy(focus);
    // move by whole shadow pixels, so the edges of shadows stay still
    const pixel = (this.shadowSize * 2) / this.sun.shadow.mapSize.x,
      along = (axis) => Math.round(focus.dot(axis) / pixel) * pixel;
    target
      .copy(SUN)
      .multiplyScalar(focus.dot(SUN))
      .addScaledVector(SHADOW_RIGHT, along(SHADOW_RIGHT))
      .addScaledVector(SHADOW_UP, along(SHADOW_UP));
    this.sun.position.copy(target).addScaledVector(SUN, 150);
    shadowMap.needsUpdate = true;
  }
  // Automatic graphics: lower the resolution if frames run slow.
  setGfx(quality) {
    this.state.gfx = quality;
    const screenRatio = devicePixelRatio || 1;
    this.pixelRatio =
      quality === "sharp"
        ? Math.min(screenRatio, 2)
        : quality === "fast"
          ? 0.8
          : Math.min(screenRatio, 1.5);
    this.slowTime = 0;
    this.pacer.reset();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.picture.setSimple(quality === "fast");
  }
  tune(frameTime) {
    if (this.state.gfx !== "auto" || frameTime > 200) return;
    // one long frame is a hiccup, not a slow computer
    this.averageFrameTime = lerp(
      this.averageFrameTime ?? 16,
      Math.min(frameTime, 40),
      0.05,
    );
    this.slowTime =
      this.averageFrameTime > 19.5 ? this.slowTime + frameTime : 0;
    if (this.slowTime < 900 || this.pixelRatio <= 0.7) return;
    this.pixelRatio = Math.max(0.7, this.pixelRatio * 0.82);
    if (this.pixelRatio < 1) this.picture.setSimple(true);
    this.slowTime = 0;
    this.averageFrameTime = 16;
    this.renderer.setPixelRatio(this.pixelRatio);
  }
  sound(name, loudness) {
    audio.play(name, loudness);
  }
  deviceChanged() {
    this.keyHelp();
    this.flightKeysHtml = this.flightMessage = this.promptHtml = null;
    if (this.terrain && this.ready && this.mode !== "title") this.ui.goal();
    if (this.ui.kind && this.ui.kind !== "results") {
      const panel = this.ui.kind;
      this.ui[panel]();
    }
    this.gamepad.refocus(true);
    if (this.mode === "walk" && !input.pad) this.lock();
  }
  keyHelp() {
    findElement("#keys").innerHTML = input.text(
      "<span>Field guide {guide}</span><span>Mole Taxi home {taxi}</span>",
    );
  }
  resize() {
    const width = innerWidth,
      height = innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    sharedUniforms.screenHeight.value = height;
  }

  async load() {
    const showProgress = (fraction) => {
      findElement("#load i").style.width = fraction * 100 + "%";
      return new Promise((resolve) => setTimeout(resolve));
    };
    await showProgress(0.05);
    await loadSurfaces().catch((error) =>
      console.warn("Playing without surface textures", error),
    );
    const terrain = (this.terrain = new Terrain(this.scene, this.planet));
    await showProgress(0.35);
    this.ores = new Ores(this.scene, terrain);
    if (this.state.edits) terrain.load(this.state.edits);
    this.ores.load(this.state.ore);
    await showProgress(0.45);
    const chunks = terrain.allChunks();
    for (let i = 0; i < chunks.length; i++) {
      terrain.meshChunk(...chunks[i]);
      if (i % 40 === 39) await showProgress(0.45 + (0.45 * i) / chunks.length);
    }
    this.sky = new Sky(this.scene, terrain);
    this.puffs = new Puffs(this.scene);
    this.plants = new Scenery(this.scene, terrain);
    for (let i = 0; i < terrain.edits.length; i += 4)
      this.plants.dug(
        new Vector3(
          terrain.edits[i] / 10,
          terrain.edits[i + 1] / 10,
          terrain.edits[i + 2] / 10,
        ),
        terrain.edits[i + 3] / 10 + 0.4,
      );
    for (const site in SITES)
      SITES[site].y = terrain.height(SITES[site].x, SITES[site].z);
    this.forge = models.forge();
    this.forge.position.copy(SITES.forge);
    this.forge.rotation.y = 0.75;
    this.shop = models.shop();
    this.shop.position.copy(SITES.shop);
    this.shop.rotation.y = -0.7;
    this.scene.add(this.forge, this.shop);
    this.setPad();
    this.setRocket();
    this.setTool();
    if (this.state.pos) this.player.pos.fromArray(this.state.pos);
    else this.player.pos.copy(SITES.spawn);
    this.player.pos.y = Math.max(this.player.pos.y, 0) + 0.05;
    await showProgress(1);
    this.frame(0.016, false);
    await this.picture.warmUp(this.scene, this.camera);
    findElement("#load").hidden = true;
    findElement("#start").hidden = false;
    findElement("#fresh").hidden = !this.read();
    this.ready = true;
    audio.set(this.state.vol);
    let last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (this.paused || this.pacer.skip(now)) return;
      const frameTime = now - last,
        dt = Math.min(0.05, frameTime / 1000);
      last = now;
      if (!document.hidden) this.tune(frameTime);
      this.frame(dt);
    };
    requestAnimationFrame(loop);
    setInterval(() => this.save(), 8000);
  }
  read() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      return saved ? { ...newSave(), ...saved } : null;
    } catch {
      return null;
    }
  }
  save() {
    if (!this.terrain || this.mode === "title") return;
    const state = this.state;
    state.edits = this.terrain.save();
    state.ore = [...this.ores.mined];
    if (this.mode === "walk")
      state.pos = this.player.pos.toArray().map((value) => +value.toFixed(2));
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      /* storage blocked, play on */
    }
  }

  // ---- input ----
  input() {
    const canvas = findElement("#view");
    addEventListener("keydown", (event) => {
      if (event.code === "Tab" || event.code === "Space")
        event.preventDefault();
      if (event.repeat) return;
      this.keys[event.code] = true;
      this.press(event.code);
    });
    addEventListener("keyup", (event) => (this.keys[event.code] = false));
    for (const eventName of ["pointerdown", "keydown"])
      addEventListener(eventName, () => {
        if (this.mode !== "title" && !audio.running()) audio.start();
      });
    addEventListener("blur", () => {
      this.keys = {};
      this.mouse = false;
    });
    canvas.addEventListener("mousedown", (event) => {
      if (event.button) return;
      if (["walk", "flight"].includes(this.mode) && !this.locked()) {
        this.lock();
        if (!this.free) return;
      }
      this.mouse = true;
    });
    addEventListener("mouseup", () => (this.mouse = false));
    addEventListener("mousemove", (event) => {
      if (
        !(this.locked() || this.free) ||
        !["walk", "flight"].includes(this.mode)
      )
        return;
      const sensitivity = 0.0022 * this.state.sens,
        moveX = clamp(event.movementX, -160, 160),
        moveY = clamp(event.movementY, -160, 160);
      if (this.mode === "walk") {
        this.player.yaw -= moveX * sensitivity;
        this.player.pitch = clamp(
          this.player.pitch - moveY * sensitivity,
          -1.55,
          1.55,
        );
      } else {
        this.flightYaw -= moveX * sensitivity;
        this.flightPitch = clamp(
          this.flightPitch + moveY * sensitivity,
          -1.3,
          1.45,
        );
      }
    });
    addEventListener(
      "wheel",
      (event) => {
        if (this.mode === "flight")
          this.flightZoom = clamp(
            this.flightZoom * (1 + event.deltaY * 0.001),
            0.5,
            4,
          );
      },
      { passive: true },
    );
    findElement("#play").onclick = () => this.begin();
    findElement("#fresh").onclick = () => {
      const button = findElement("#fresh");
      if (button.dataset.sure) {
        this.mode = "title";
        try {
          localStorage.removeItem(SAVE_KEY);
        } catch {
          /* nothing saved */
        }
        location.reload();
      } else {
        button.dataset.sure = 1;
        button.textContent = "Erase save and start over?";
      }
    };
  }
  locked() {
    return document.pointerLockElement === findElement("#view");
  }
  lock() {
    if (input.pad) return;
    try {
      const request = findElement("#view").requestPointerLock();
      if (request?.catch)
        request.catch((error) => {
          if (
            error.name !== "SecurityError" &&
            error.name !== "NotSupportedError"
          )
            return;
          this.free = true;
        });
    } catch {
      this.free = true;
    }
  }
  begin() {
    if (!this.ready) return;
    audio.start();
    findElement("#title").hidden = true;
    if (input.pad)
      setTimeout(() => {
        if (!audio.running())
          this.ui.tip(
            "Sound is off",
            "Click once or press any key to turn it on. Browsers do not count controller buttons.",
          );
      }, 900);
    findElement("#hud").hidden = false;
    this.mode = "walk";
    this.lock();
    this.ui.hud();
    this.ui.goal(true);
    if (this.gamepad.read() && !input.pad)
      this.ui.tip("Controller found", "Pick it up and play whenever you like.");
    this.ui.once(
      "hello",
      "Welcome to Pebble",
      "Your goal is always in the top left, and the yellow marker shows where to go. Press {guide} any time for the field guide.",
    );
  }
  press(code) {
    if (this.mode === "panel") {
      if (
        code === "Escape" ||
        code === "KeyE" ||
        (code === "KeyH" && this.ui.kind === "help") ||
        (code === "Enter" && this.ui.kind === "results")
      )
        this.ui.close();
      return;
    }
    if (this.mode === "walk") {
      if (code === "KeyE" && this.at) this.openAt();
      if (code === "KeyH") {
        this.panelMode();
        this.ui.help();
      }
      if (code === "KeyM") {
        this.panelMode();
        this.ui.map();
      }
    }
    if (this.mode === "flight") {
      const flight = this.flight;
      if (code === "Space" && flight.lift && flight.drop()) this.dropBoosters();
      if (code === "KeyX") {
        flight.engine = !flight.engine;
        this.auto = false;
      }
      if (code === "KeyG" && this.state.autopilot) {
        this.auto = !this.auto;
        audio.play("click");
      }
      if (
        code === "Enter" &&
        flight.time > 1.5 &&
        (flight.climbSpeed < 5 || !flight.burning)
      )
        this.endFlight("Rocket recovered", false);
    }
  }
  panelMode() {
    this.mode = "panel";
    this.mouse = false;
    document.exitPointerLock?.();
    findElement("#hud").hidden = true;
    findElement("#tips").innerHTML = "";
    audio.play("pop2", 0.6);
    audio.drill(0);
    audio.engine(0);
  }
  openAt() {
    this.panelMode();
    if (this.at === "forge") {
      audio.play("bell", 0.5);
      this.ui.forge(this.bagCount() ? "sell" : "gear");
    } else {
      this.ui.builder();
      this.viewAngle = 0;
    }
  }
  closed() {
    this.mode = "walk";
    findElement("#hud").hidden = false;
    this.camera.clearViewOffset();
    this.lock();
    this.ui.hud();
    this.save();
  }

  // ---- money and things ----
  bagCount() {
    return Object.values(this.state.bag).reduce(
      (total, count) => total + count,
      0,
    );
  }
  give(type) {
    if (this.bagCount() >= BAGS[this.state.gear.bag].size) {
      this.ui.once(
        "full",
        "Your bag is full",
        "Take it to Rusty at the Forge and sell it. Hold {taxi} for the Mole Taxi if you are stuck in a hole.",
      );
      this.fullWarn();
      return;
    }
    this.state.bag[type] = (this.state.bag[type] || 0) + 1;
    audio.play("pop", 0.5, 0.9 + Math.random() * 0.3);
    this.ui.hud();
  }
  fullWarn() {
    if (this.time - (this.fullWarnedAt || -9) > 2) {
      this.fullWarnedAt = this.time;
      audio.play("nope", 0.4);
      this.ui.big("Bag full", "Sell it at the Forge", 1.2);
    }
  }
  pay(price) {
    if (this.state.money < price) {
      audio.play("nope");
      return false;
    }
    this.state.money -= price;
    audio.play("buy", 0.8);
    return true;
  }
  earn(amount) {
    this.state.money += amount;
  }
  sell(type) {
    const state = this.state;
    let total = 0;
    for (const item of type === "all" ? Object.keys(state.bag) : [type]) {
      total += (state.bag[item] || 0) * ITEMS[item].price;
      delete state.bag[item];
    }
    if (!total) return;
    this.earn(total);
    state.stats.sold += total;
    audio.play("sell");
    this.ui.big("+" + cash(total), "", 1.4);
  }
  buyGear(kind) {
    const next = GEAR[kind][this.state.gear[kind] + 1];
    if (next && this.pay(next.price)) {
      this.state.gear[kind]++;
      audio.play("fit");
      if (kind === "tool") this.setTool();
      if (kind === "jet")
        this.ui.tip(
          "Jetpack ready",
          "Jump, then hold {jump} in the air to fly out of holes.",
        );
      this.ores.update(this.player.pos, this.sniff(), true);
    }
  }
  buyPart(slot, tier) {
    if (
      this.state.owned[slot].includes(tier) ||
      !this.pay(PARTS[slot][tier].price)
    )
      return;
    this.state.owned[slot].push(tier);
    this.fitPart(slot, tier);
  }
  fitPart(slot, tier) {
    this.state.fit[slot] = tier;
    audio.play("fit");
    this.setRocket(true);
  }
  buyAuto() {
    if (!this.state.autopilot && this.pay(AUTOPILOT.price))
      this.state.autopilot = true;
  }
  sniff() {
    return GEAR.scanner[this.state.gear.scanner].range;
  }
  setTool() {
    if (this.tool) this.camera.remove(this.tool);
    this.tool = models.tool(TOOLS[this.state.gear.tool].id);
    this.camera.add(this.tool);
  }
  setPad() {
    if (this.pad) this.scene.remove(this.pad);
    this.pad = models.pad(this.state.pad);
    this.pad.position.copy(SITES.pad);
    this.scene.add(this.pad);
  }
  rocketSpot() {
    if (this.state.pad > 0)
      return SITES.pad
        .clone()
        .add(new Vector3(0, models.PAD_TOP[this.state.pad], 0));
    return this.shop.localToWorld(new Vector3(-6.2, 0.55, 2.6));
  }
  setRocket(pop) {
    if (this.rocket) this.scene.remove(this.rocket);
    const fit = this.state.fit;
    this.rocket = models.rocket(fit);
    this.rocket.visible = Object.values(fit).some((tier) => tier >= 0);
    this.shop.updateMatrixWorld(true);
    this.rocket.position.copy(this.rocketSpot());
    this.rocket.rotation.y = Math.PI;
    this.scene.add(this.rocket);
    if (pop) this.squash = 1;
  }
  taxi() {
    const state = this.state;
    let lost = 0;
    for (const type in state.bag) {
      const fare = Math.ceil(state.bag[type] * 0.15);
      if (this.bagCount() > 3) {
        state.bag[type] -= fare;
        lost += fare;
      }
    }
    this.fade(() => {
      this.player.pos.set(-4, SITES.spawn.y + 0.1, 1);
      this.player.vel.set(0, 0, 0);
      this.player.yaw = 0.8;
      this.ui.hud();
      audio.play("whoosh");
      this.ui.tip(
        "Mole Taxi",
        lost
          ? `Back in town. The mole kept ${lost} of your items as the fare.`
          : "Back in town. This one was free.",
      );
    });
  }
  fade(whenDark) {
    const overlay = findElement("#fade");
    overlay.classList.add("on");
    setTimeout(() => {
      whenDark();
      setTimeout(() => overlay.classList.remove("on"), 120);
    }, 380);
  }

  // ---- walking ----
  walk(dt) {
    const player = this.player,
      keys = this.keys,
      forward =
        (keys.KeyW || keys.ArrowUp ? 1 : 0) -
        (keys.KeyS || keys.ArrowDown ? 1 : 0) +
        this.gamepad.y,
      sideways =
        (keys.KeyD || keys.ArrowRight ? 1 : 0) -
        (keys.KeyA || keys.ArrowLeft ? 1 : 0) +
        this.gamepad.x,
      run = keys.ShiftLeft || keys.ShiftRight || this.gamepad.run,
      maxSpeed = run ? 8.6 : 5.4,
      sinYaw = Math.sin(player.yaw),
      cosYaw = Math.cos(player.yaw),
      inputLength = Math.max(1, Math.hypot(forward, sideways));
    const targetX =
        ((-sinYaw * forward + cosYaw * sideways) / inputLength) * maxSpeed,
      targetZ =
        ((-cosYaw * forward - sinYaw * sideways) / inputLength) * maxSpeed,
      response = 1 - Math.exp(-(player.ground ? 13 : 5) * dt);
    player.vel.x = lerp(player.vel.x, targetX, response);
    player.vel.z = lerp(player.vel.z, targetZ, response);
    const overSea = this.terrain.height(player.pos.x, player.pos.z) < 0.2,
      waterLevel = -0.95,
      swimming = overSea && player.pos.y < waterLevel + 0.25;
    player.vel.y -= (swimming ? 0 : 22) * dt;
    if (swimming) {
      player.vel.y = lerp(
        player.vel.y,
        (waterLevel - player.pos.y) * 5,
        1 - Math.exp(-8 * dt),
      );
      player.vel.x *= 1 - 1.5 * dt;
      player.vel.z *= 1 - 1.5 * dt;
      if (!this.wet) audio.play("splash", 0.6);
    }
    this.wet = swimming;
    if (keys.Space && (player.ground || swimming) && !this.held) {
      player.vel.y = swimming ? 6.5 : 8.2;
      player.ground = false;
      this.held = true;
    }
    if (!keys.Space) this.held = false;
    const jetFuel = GEAR.jet[this.state.gear.jet].fuel;
    if (player.ground || swimming)
      player.fuel = Math.min(jetFuel, player.fuel + dt * jetFuel * 1.4);
    else if (
      keys.Space &&
      jetFuel &&
      player.fuel > 0 &&
      (!this.held || player.vel.y < 3)
    ) {
      player.fuel -= dt;
      player.vel.y = Math.min(player.vel.y + 46 * dt, 8.5);
      if (Math.random() < dt * 40)
        this.puffs.add(
          player.pos
            .clone()
            .add(
              new Vector3(
                Math.random() - 0.5,
                0.3,
                Math.random() - 0.5,
              ).multiplyScalar(0.5),
            ),
          new Vector3(0, -5, 0),
          0.13,
          0.6,
          this.state.gear.jet > 1 ? 0xffd76a : 0xffffff,
        );
      this.jetting = true;
    }
    audio.engine(this.jetting ? 0.25 : 0, 1.5);
    this.jetting = false;
    const steps = Math.max(1, Math.ceil((player.vel.length() * dt) / 0.15));
    player.ground = false;
    for (let i = 0; i < steps; i++) {
      player.pos.addScaledVector(player.vel, dt / steps);
      this.collide();
    }
    if (player.pos.y < -55)
      player.pos.y = this.terrain.height(player.pos.x, player.pos.z) + 1;
    const fromCentre = Math.hypot(player.pos.x, player.pos.z);
    if (fromCentre > 93) {
      player.pos.x *= 93 / fromCentre;
      player.pos.z *= 93 / fromCentre;
      this.ui.once(
        "sea",
        "Too far to swim",
        "You will need a rocket to leave this island.",
      );
    }
    const speed = Math.hypot(player.vel.x, player.vel.z);
    if (player.ground && speed > 1) {
      player.step += speed * dt;
      player.bob += speed * dt;
      if (player.step > 2.3) {
        player.step = 0;
        audio.play("step", 0.25, 0.8);
      }
    }
    this.digging(dt);
    this.sites(dt);
    if (keys.KeyR) {
      this.hold = (this.hold || 0) + dt;
      if (this.hold > 1.4) {
        this.hold = -99;
        this.taxi();
      }
    } else this.hold = 0;
  }
  collide() {
    const player = this.player,
      terrain = this.terrain,
      normal = new Vector3(),
      solids = this.ores.lumpsNear(
        player.pos,
        this.plants.rocksNear(player.pos, []),
      ),
      shapeNormal = new Vector3();
    // how deep a point is inside the ground, a rock or an ore lump, and the way out of it
    let onShape = false;
    const depthAt = (x, y, z, wayOut) => {
      if (wayOut) onShape = false;
      let deepest = terrain.density(x, y, z);
      if (wayOut) terrain.normal(x, y, z, wayOut);
      if (!solids.length) return deepest;
      spot.set(x, y, z);
      for (const shape of solids) {
        const depth = shape.touch(spot, shapeNormal);
        if (depth <= deepest || depth <= 0) continue;
        deepest = depth;
        if (wayOut) {
          wayOut.copy(shapeNormal);
          onShape = true;
        }
      }
      return deepest;
    };
    const spot = new Vector3(),
      probe = new Vector3(); // probe points around three body spheres; only truly solid ground counts, so thin leftovers never snag you
    for (const [sphereHeight, sphereRadius] of [
      [0.38, 0.38],
      [0.85, 0.34],
      [1.3, 0.3],
    ])
      for (let attempt = 0; attempt < 2; attempt++) {
        let deepest = 0,
          deepestDirection = null;
        for (const direction of PROBE_DIRECTIONS) {
          probe.copy(direction).multiplyScalar(sphereRadius).add(player.pos);
          probe.y += sphereHeight;
          const depth = depthAt(probe.x, probe.y, probe.z);
          if (depth > deepest) {
            deepest = depth;
            deepestDirection = direction;
          }
        }
        if (!deepestDirection) break;
        probe
          .copy(deepestDirection)
          .multiplyScalar(sphereRadius)
          .add(player.pos);
        probe.y += sphereHeight;
        depthAt(probe.x, probe.y, probe.z, normal);
        const isFoot = sphereHeight < 0.5;
        // a rock's sides are too steep to stroll up: step over low ones, jump onto tall ones
        if (isFoot && normal.y > (onShape ? 0.7 : 0.45)) {
          player.pos.y += Math.min(deepest / normal.y, onShape ? 0.1 : 0.25);
          player.ground = true;
          if (player.vel.y < 0) player.vel.y = 0;
        } else if (
          isFoot &&
          depthAt(probe.x, probe.y + 0.42, probe.z) <= 0 &&
          (!onShape ||
            depthAt(
              probe.x - normal.x * 0.3,
              probe.y + 0.42,
              probe.z - normal.z * 0.3,
            ) <= 0) &&
          depthAt(player.pos.x, player.pos.y + 1.75, player.pos.z) <= 0
        ) {
          player.pos.y += 0.07;
          player.ground = true;
          if (player.vel.y < 0) player.vel.y = 0;
        } else {
          if (normal.dot(deepestDirection) > 0)
            normal.copy(deepestDirection).negate();
          // straight back, or leaning on a rock would lift the player up it
          if (onShape && Math.abs(normal.y) < 0.7) normal.setY(0).normalize();
          player.pos.addScaledVector(normal, Math.min(deepest, 0.25));
          const intoSurface = player.vel.dot(normal);
          if (intoSurface < 0) player.vel.addScaledVector(normal, -intoSurface);
          if (isFoot && normal.y > 0.3) player.ground = true;
        }
      }
    if (
      !player.ground &&
      player.vel.y <= 0 &&
      player.vel.y > -3 &&
      depthAt(player.pos.x, player.pos.y - 0.12, player.pos.z) > 0
    )
      player.ground = true;
    const push = (x, z, radius) => {
      const dx = player.pos.x - x,
        dz = player.pos.z - z,
        distance = Math.hypot(dx, dz);
      if (distance < radius && distance > 1e-4) {
        player.pos.x = x + (dx / distance) * radius;
        player.pos.z = z + (dz / distance) * radius;
      }
    };
    this.plants.solid(player.pos, 0.3, push);
    for (const [building, halfWidth, halfDepth, centreZ] of [
      [this.forge, 3.9, 3.2, -0.2],
      [this.shop, 4, 3.4, -0.6],
    ]) {
      const angle = building.rotation.y,
        dx = player.pos.x - building.position.x,
        dz = player.pos.z - building.position.z;
      let localX = dx * Math.cos(angle) - dz * Math.sin(angle),
        localZ = dx * Math.sin(angle) + dz * Math.cos(angle) - centreZ;
      if (
        Math.abs(localX) < halfWidth &&
        Math.abs(localZ) < halfDepth &&
        player.pos.y < building.position.y + 7
      ) {
        if (halfWidth - Math.abs(localX) < halfDepth - Math.abs(localZ))
          localX = Math.sign(localX) * halfWidth;
        else localZ = Math.sign(localZ) * halfDepth;
        localZ += centreZ;
        player.pos.x =
          building.position.x +
          localX * Math.cos(angle) +
          localZ * Math.sin(angle);
        player.pos.z =
          building.position.z -
          localX * Math.sin(angle) +
          localZ * Math.cos(angle);
      }
    }
    const padRadius = [0, 2.75, 5.6, 5.6][this.state.pad],
      padDistance = Math.hypot(
        player.pos.x - SITES.pad.x,
        player.pos.z - SITES.pad.z,
      ),
      padTop = SITES.pad.y + models.PAD_TOP[this.state.pad] - 0.02;
    if (padDistance < padRadius && player.pos.y < padTop) {
      player.pos.y = Math.min(padTop, player.pos.y + 0.15);
      player.vel.y = Math.max(0, player.vel.y);
      player.ground = true;
    }
    if (this.rocket.visible)
      push(
        this.rocket.position.x,
        this.rocket.position.z,
        this.rocket.userData.radius + 0.4,
      );
  }
  digging(dt) {
    const tool = TOOLS[this.state.gear.tool],
      eye = this.camera.position,
      aim = this.camera.getWorldDirection(new Vector3());
    this.swing = Math.min(1, this.swing + dt / tool.rate);
    const reach = 4.6,
      groundHit = this.terrain.raycast(eye, aim, reach),
      oreHit = this.ores.raycast(
        eye,
        aim,
        groundHit ? groundHit.distance + 0.7 : reach,
      ),
      hit = oreHit || groundHit;
    const crosshair = findElement("#cross");
    crosshair.className = hit ? "hit" : "";
    const powered = this.state.gear.tool >= 2;
    audio.drill(this.mouse && powered ? 0.16 : 0);
    if (this.tool.userData.spin && this.mouse)
      this.tool.userData.spin.rotateY(dt * 25);
    if (!this.mouse || this.swing < 1) return;
    this.swing = 0;
    this.swingResult = "miss";
    const treeHit = this.plants.chop(
      eye,
      aim,
      Math.min(2.6, hit ? hit.distance : 9),
    );
    if (treeHit) {
      this.swingResult = "clank";
      audio.play(treeHit.down ? "whoosh" : "stone2", 0.5, 0.7);
      this.puffs.burst(
        treeHit.point,
        treeHit.down ? 22 : 5,
        treeHit.down ? [0x3fae3a, 0x5fd24b, 0xb9743c] : 0xb9743c,
        treeHit.down ? 5 : 3,
        treeHit.down ? 0.2 : 0.06,
        0.8,
        { gravity: 6 },
      );
      return;
    }
    if (!hit) {
      if (!powered) audio.play("whoosh", 0.12, 2);
      return;
    }
    if (powered && tool.id === "laser") {
      const muzzle = this.tool.localToWorld(new Vector3(0, 0.18, -0.3));
      for (let i = 1; i < 9; i++)
        this.puffs.add(
          muzzle.clone().lerp(hit.point, i / 9),
          new Vector3(),
          0.035,
          0.14,
          0x6ff5ff,
          { grow: 0 },
        );
    }
    if (oreHit) {
      this.swingResult = "clank";
      const item = ITEMS[oreHit.ore.type],
        ore = oreHit.ore;
      ore.hp -= tool.damage;
      this.gamepad.rumble(0.35, 0.4, 80);
      audio.play(ore.hp > 0 ? "stone2" : "stone1", 0.6, 1.2);
      this.puffs.burst(
        oreHit.point,
        5,
        [item.color, 0xffffff],
        3.5,
        0.055,
        0.5,
        {
          gravity: 9,
        },
      );
      if (ore.hp <= 0) {
        this.ores.mine(ore);
        const lumps = 2 + ((Math.random() * 2.4) | 0);
        this.state.stats.mined += lumps;
        this.state.stats.by[ore.type] =
          (this.state.stats.by[ore.type] || 0) + lumps;
        for (let i = 0; i < lumps; i++)
          this.puffs.add(
            ore.pos,
            new Vector3(
              Math.random() - 0.5,
              0.8,
              Math.random() - 0.5,
            ).multiplyScalar(4),
            0.13,
            9,
            item.color,
            { home: () => this.give(ore.type), drag: 1, grow: 0 },
          );
        this.ui.once(
          "ore_" + ore.type,
          item.name,
          `Sells for ${cash(item.price)} each at the Forge.`,
        );
      }
      this.ores.update(this.player.pos, this.sniff(), true);
      this.terrain.carve(ore.pos.x, ore.pos.y, ore.pos.z, 0.75);
      this.terrain.flush();
      return;
    }
    const digPoint = groundHit.point
      .clone()
      .addScaledVector(aim, tool.radius * 0.35);
    if (!this.terrain.canDig(digPoint)) {
      this.swingResult = "clank";
      audio.play("clank", 0.4);
      crosshair.className = "no";
      if (this.terrain.isProtected(digPoint.x, digPoint.z))
        this.ui.once(
          "town",
          "No digging in town",
          "Rusty just swept. Head out past the paths to dig.",
        );
      else
        this.warn = [
          this.terrain.height(digPoint.x, digPoint.z) < 0.7
            ? "Too soggy to dig by the sea"
            : "Solid bedrock, nothing below here",
          this.time + 1.2,
        ];
      return;
    }
    this.gamepad.rumble(0.1, 0.25, 60);
    const layer = this.terrain.layerAt(groundHit.point),
      digRadius =
        tool.radius * (layer.power === tool.power && tool.power < 4 ? 0.85 : 1);
    if (layer.power > tool.power) {
      this.swingResult = "clank";
      audio.play("clank", 0.6);
      crosshair.className = "no";
      this.puffs.burst(groundHit.point, 3, 0xffe36b, 4, 0.03, 0.25);
      const need = TOOLS.find((tool) => tool.power >= layer.power);
      this.ui.once(
        "hard" + layer.power,
        `${layer.name} is too hard`,
        `You need the ${need.name}. Rusty sells it for ${cash(need.price)}.`,
      );
      if (this.state.hints["hard" + layer.power])
        this.warn = [`Too hard. Needs the ${need.name}`, this.time + 1.2];
      return;
    }
    this.swingResult = "dig";
    this.tool.userData.load?.material.color.set(layer.color);
    const removed = this.terrain.carve(
      digPoint.x,
      digPoint.y,
      digPoint.z,
      digRadius,
    );
    if (
      Math.abs(this.player.pitch) < 1.05 &&
      digPoint.y < this.player.pos.y + 0.7
    ) {
      const headRoom = digPoint.clone();
      headRoom.y += 0.95;
      if (
        this.terrain.canDig(headRoom) &&
        this.terrain.density(headRoom.x, headRoom.y + 0.5, headRoom.z) >
          -digRadius
      )
        this.terrain.carve(
          headRoom.x,
          headRoom.y,
          headRoom.z,
          digRadius * 0.95,
        );
    }
    this.terrain.flush(); // clear head room too
    audio.play(
      layer.power === 1
        ? Math.random() < 0.5
          ? "dig1"
          : "dig2"
        : Math.random() < 0.5
          ? "stone1"
          : "stone2",
      powered ? 0.2 : 0.5,
      layer.power === 1 ? 1.1 : 0.9,
    );
    this.puffs.burst(
      groundHit.point,
      4,
      [layer.color, new THREE.Color(layer.color).multiplyScalar(0.75).getHex()],
      3,
      0.09,
      0.55,
      { gravity: 10 },
    );
    this.plants.dug(digPoint, tool.radius + 0.5);
    if (
      layer.power > 1 &&
      removed > 1 &&
      Math.random() < 0.22 &&
      this.bagCount() < BAGS[this.state.gear.bag].size * 0.6
    )
      this.puffs.add(
        groundHit.point,
        new Vector3(0, 3, 0),
        0.1,
        9,
        ITEMS.stone.color,
        {
          home: () => this.give("stone"),
          grow: 0,
        },
      );
    this.ores.update(this.player.pos, this.sniff(), true);
  }
  sites(dt) {
    const position = this.player.pos,
      isNear = (site, range) =>
        Math.hypot(position.x - site.x, position.z - site.z) < range &&
        Math.abs(position.y - site.y) < 4;
    this.at = isNear(SITES.forge, 8.6)
      ? "forge"
      : isNear(SITES.shop, 9)
        ? "shop"
        : isNear(SITES.pad, 7.6)
          ? "pad"
          : null;
    if (this.at === "pad" && !this.state.pad) this.at = null;
    const lines = [],
      nextPad = PADS[this.state.pad + 1];
    if (this.at)
      lines.push(
        `<span>{use} ${{ forge: this.bagCount() ? "Sell your ore to Rusty" : "Talk to Rusty", shop: "Open the Rocket Shop", pad: "Check rocket and launch" }[this.at]}</span>`,
      );
    if (nextPad && isNear(SITES.pad, 7.6)) {
      const canPay = this.state.money >= nextPad.price;
      lines.push(
        canPay
          ? `<span>{build} Hold to build the ${nextPad.name}, ${cash(nextPad.price)}</span>`
          : `<span>${nextPad.name} costs ${cash(nextPad.price)}. You have ${cash(this.state.money)}</span>`,
      );
      if (canPay && this.keys.KeyB) {
        this.build = (this.build || 0) + dt;
        if ((this.hammerTimer = (this.hammerTimer || 0) + dt) > 0.3) {
          this.hammerTimer = 0;
          audio.play("hammer", 0.7);
          this.puffs.burst(
            SITES.pad
              .clone()
              .add(
                new Vector3(
                  (Math.random() - 0.5) * 6,
                  0.8,
                  (Math.random() - 0.5) * 6,
                ),
              ),
            7,
            [0xffffff, 0xe8dcc8],
            3,
            0.35,
            0.7,
          );
        }
        lines.push(
          `<div class="bar"><i style="width:${(this.build / 2.2) * 100}%"></i></div>`,
        );
        if (this.build > 2.2) {
          this.build = 0;
          this.keys.KeyB = false;
          if (this.pay(nextPad.price)) {
            this.state.pad++;
            this.setPad();
            this.setRocket(true);
            this.puffs.burst(
              SITES.pad.clone().add(new Vector3(0, 1, 0)),
              30,
              [0xffffff, 0xffe9a8],
              7,
              0.3,
              0.9,
            );
            audio.play("goal");
            this.ui.big(nextPad.name + " built", nextPad.desc);
            this.player.pos.z = SITES.pad.z - 6.8;
            this.player.pos.x = SITES.pad.x;
            this.player.pos.y = SITES.pad.y + 0.2;
            this.player.yaw = Math.PI;
          }
        }
      } else this.build = 0;
    }
    if (this.hold > 0.15)
      lines.push(
        `<span>Calling the Mole Taxi</span><div class="bar"><i style="width:${(this.hold / 1.4) * 100}%"></i></div>`,
      );
    if (this.warn && this.warn[1] > this.time)
      lines.push(`<span>${this.warn[0]}</span>`);
    if (!this.locked() && !this.free && !input.pad)
      lines.unshift("<span>Click to look around</span>");
    const html = lines.join("");
    if (html !== this.promptHtml) {
      this.promptHtml = html;
      findElement("#prompt").innerHTML = input.text(html);
    }
    const depth = this.terrain.height(position.x, position.z) - position.y;
    findElement("#depth").textContent =
      depth > 1.5
        ? `${depth.toFixed(0)} m down in ${this.terrain.layerAt(position).name.toLowerCase()}`
        : "";
    if (depth > 6)
      this.ui.once(
        "deep",
        "Getting back up",
        "Dig a sloping tunnel to walk out, buy a jetpack, or hold {taxi} for the Mole Taxi.",
      );
    if (depth > 4 && !this.state.gear.lamp)
      this.ui.once(
        "dark",
        "Dark down here",
        "Rusty sells a Miner Headlamp for $70.",
      );
    const jetFuel = GEAR.jet[this.state.gear.jet].fuel;
    findElement("#jet").hidden = !jetFuel || this.player.fuel >= jetFuel;
    if (jetFuel)
      findElement("#jet i").style.width =
        (this.player.fuel / jetFuel) * 100 + "%";
    this.marks();
  }
  marks() {
    // floating labels for places, clamped to the screen edge when off screen
    const goal = GOALS[this.state.goal],
      markers = [
        ["Forge", SITES.forge, 6.6, "forge"],
        ["Rocket Shop", SITES.shop, 8, "shop"],
        [this.state.pad ? "Launch pad" : "Launch site", SITES.pad, 5, "pad"],
      ];
    let target = goal?.at;
    if (goal?.cash > this.state.money)
      target =
        this.bagCount() >= BAGS[this.state.gear.bag].size ? "forge" : "ore";
    if (goal?.id === "sell" && !this.bagCount()) target = "ore";
    if (this.bagCount() >= BAGS[this.state.gear.bag].size) target = "forge";
    if (target === "ore" || target === "iron") {
      if (
        !this.markedOre ||
        this.markedOre.hp <= 0 ||
        this.time > this.markAgainAt
      ) {
        this.markAgainAt = this.time + 2;
        this.markedOre = null;
        let nearest = 1e9;
        const toolPower = TOOLS[this.state.gear.tool].power;
        for (const ore of this.ores.list) {
          if (
            ore.hp <= 0 ||
            (target === "iron" && ore.type !== "iron") ||
            (target === "ore" && !ore.onSurface)
          )
            continue;
          if (this.terrain.layerAt(ore.pos).power > toolPower) continue;
          const distance =
            ore.pos.distanceTo(this.player.pos) +
            (target === "iron"
              ? (this.terrain.height(ore.pos.x, ore.pos.z) - ore.pos.y) * 2
              : ore.type === "copper"
                ? -8
                : 0);
          if (distance < nearest) {
            nearest = distance;
            this.markedOre = ore;
          }
        }
      }
      if (this.markedOre)
        markers.push([
          ITEMS[this.markedOre.type].name,
          this.markedOre.pos,
          0.9,
          target,
        ]);
    }
    const box = findElement("#marks");
    while (box.children.length < markers.length)
      box.append(document.createElement("div"));
    const point = new Vector3(),
      screenWidth = innerWidth,
      screenHeight = innerHeight;
    [...box.children].forEach((element, i) => {
      const marker = markers[i];
      if (!marker) {
        element.style.display = "none";
        return;
      }
      const isGoal = marker[3] === target,
        distance = this.player.pos.distanceTo(marker[1]);
      if (!isGoal && (distance > 90 || distance < 9)) {
        element.style.display = "none";
        return;
      }
      element.style.display = "";
      element.className = isGoal ? "goal" : "";
      point.copy(marker[1]);
      point.y += marker[2];
      point.project(this.camera);
      let x = point.x,
        y = point.y;
      if (point.z > 1) {
        x = -x;
        y = -y;
        const largest = Math.max(Math.abs(x), 0.01);
        x = (x / largest) * 2;
        y = clamp(y, -0.4, 0.4);
        if (!isGoal) {
          element.style.display = "none";
          return;
        }
      }
      if (!isGoal && (Math.abs(x) > 1 || Math.abs(y) > 1)) {
        element.style.display = "none";
        return;
      }
      x = clamp(x, -0.92, 0.92);
      y = clamp(y, -0.75, 0.72);
      element.textContent = `${marker[0]} ${distance.toFixed(0)} m`;
      element.style.transform = `translate(${((x + 1) / 2) * screenWidth}px,${((1 - y) / 2) * screenHeight}px) translate(-50%,-100%)`;
      element.style.opacity = isGoal ? 1 : 0.75;
    });
  }
  goals() {
    const goal = GOALS[this.state.goal];
    if (!goal || !goal.done(this.state)) return;
    this.state.goal++;
    if (this.ready) {
      audio.play("goal", 0.8);
      this.ui.tip("Goal done", goal.title);
    }
    this.ui.goal(true);
  }

  // ---- flying ----
  launch() {
    this.mode = "flight";
    this.lock();
    this.state.stats.launches++;
    this.camera.clearViewOffset();
    this.setRocket();
    this.flight = new Flight(this.planet, this.state.fit, this.rocket.position);
    this.rocket.rotation.y = 0;
    this.flight.engine = true;
    this.count = 3.2;
    this.auto = false;
    this.flightYaw = 0.6;
    this.flightPitch = 0.02;
    this.flightZoom = 1;
    this.shake = 0;
    this.done = 0;
    this.newMiles = [];
    this.orbited = false;
    this.loose = null;
    findElement("#flight").hidden = false;
    const ladderTop = (this.ladderTop = Math.max(
      150,
      Math.min(9000, estimate(this.planet, this.state.fit) * 1.15),
      Math.min(9000, this.state.best * 1.1),
    ));
    findElement("#ladder")
      .querySelectorAll("span")
      .forEach((element) => element.remove());
    MILESTONES.filter(
      (milestone) => milestone[0] < ladderTop && milestone[0] > ladderTop / 40,
    ).forEach(([height]) => {
      const label = document.createElement("span");
      label.textContent = height === 5000 ? "Space" : metres(height);
      label.dataset.m = height;
      label.className = height <= this.state.best ? "got" : "";
      label.style.bottom = this.ladderPercent(height) + "%";
      findElement("#ladder").append(label);
    });
    findElement("#rec").style.bottom =
      this.ladderPercent(this.state.best) + "%";
    findElement("#rec").hidden = !this.state.best;
    findElement("#bf").hidden = !this.flight.boosters;
    this.ui.once(
      "fly",
      "Steering",
      "{tilt} tilts the rocket. Keep the red dot near the middle of the dial, or on the star if there is one.",
    );
  }
  ladderPercent(height) {
    return Math.sqrt(clamp(height / this.ladderTop, 0, 1)) * 97;
  }
  dropBoosters() {
    audio.play("clank");
    audio.play("whoosh", 0.5);
    this.loose = this.rocket.userData.boosters.map((booster) => {
      const model = booster.model;
      this.scene.attach(model);
      return {
        model,
        vel: this.flight.vel
          .clone()
          .add(
            new Vector3(booster.side, 0, 0)
              .applyQuaternion(this.flight.rotation)
              .multiplyScalar(6),
          ),
        side: booster.side,
      };
    });
  }
  flying(dt) {
    const flight = this.flight,
      keys = this.keys,
      rocket = this.rocket,
      rocketInfo = rocket.userData;
    if (this.count > 0) {
      const before = Math.ceil(this.count);
      this.count -= dt;
      const after = Math.ceil(this.count);
      if (before !== after && after > 0 && after < 4) {
        this.ui.big(after, "", 0.9);
        audio.play("pop2", 1, 0.8);
      }
      if (this.count <= 0) {
        this.ui.big("Lift-off", "", 1.2);
        audio.play("ignite", 0.9);
        this.shake = 0.6;
        this.gamepad.rumble(0.9, 0.6, 900);
      }
      this.flightCam(dt);
      this.flightHud();
      return;
    }
    const timeSpeed = keys.KeyT ? 4 : 1;
    for (let i = 0; i < 2 * timeSpeed; i++) {
      const stepTime = dt / 2,
        up = flight.up,
        guide = flight.guide();
      let steer;
      if (this.auto) {
        flight.engine = guide.engine;
        steer = flight.autosteer(guide.dir);
      } else {
        const forward = this.cameraForward
            .clone()
            .addScaledVector(up, -this.cameraForward.dot(up))
            .normalize(),
          right = forward.clone().cross(up);
        steer = new Vector3()
          .addScaledVector(
            right,
            -(
              (keys.KeyW || keys.ArrowUp ? 1 : 0) -
              (keys.KeyS || keys.ArrowDown ? 1 : 0) +
              this.gamepad.y
            ),
          )
          .addScaledVector(
            forward,
            (keys.KeyD || keys.ArrowRight ? 1 : 0) -
              (keys.KeyA || keys.ArrowLeft ? 1 : 0) +
              this.gamepad.x,
          );
      }
      flight.step(stepTime, steer);
      if (this.auto && flight.boosters && flight.boosterFuel <= 0) {
        flight.drop();
        this.dropBoosters();
      }
      const groundHeight =
        Math.abs(flight.pos.x) < HALF_WORLD &&
        Math.abs(flight.pos.z) < HALF_WORLD &&
        flight.altitude < 200
          ? Math.max(
              this.terrain.height(flight.pos.x, flight.pos.z),
              -this.waterDrop(flight.pos),
            )
          : null;
      const aboveGround =
        groundHeight === null
          ? flight.altitude + flight.startAltitude
          : flight.pos.y - groundHeight;
      if (
        flight.lift &&
        flight.time > 1 &&
        flight.climbSpeed < 0 &&
        aboveGround < 0.15
      ) {
        const speed = flight.vel.length();
        this.land(speed, groundHeight === null || groundHeight < 0.3);
        return;
      }
      if (
        !flight.chute &&
        flight.climbSpeed < -4 &&
        !flight.burning &&
        aboveGround < clamp(-flight.climbSpeed * 5, 45, 600) &&
        flight.time > 1
      ) {
        flight.chute = true;
        audio.play("chute");
        this.chute = models.parachute();
        this.scene.add(this.chute);
        this.chuteOpen = 0;
      }
      if (flight.orbit && !this.orbited) {
        this.orbited = true;
        this.state.orbits++;
        if (this.state.orbits === 1) {
          this.newMiles.push(["First orbit", ORBIT_REWARD]);
          this.earn(ORBIT_REWARD);
        }
        audio.play("cheer");
        audio.play("confetti");
        this.ui.big(
          "You are in orbit",
          input.text("Press {recover} to fly home"),
          6,
        );
        this.state.best = Math.max(this.state.best, flight.highest);
        this.save();
      }
    }
    for (
      ;
      this.state.miles < MILESTONES.length &&
      flight.highest >= MILESTONES[this.state.miles][0];
      this.state.miles++
    ) {
      const [height, prize] = MILESTONES[this.state.miles];
      this.earn(prize);
      this.newMiles.push([metres(height), prize]);
      audio.play(height === 5000 ? "space" : "milestone");
      this.ui.big(
        height === 5000 ? "You reached space" : metres(height),
        "+" + cash(prize),
        height === 5000 ? 3.5 : 1.6,
      );
    }
    rocket.position.copy(flight.pos);
    rocket.quaternion.copy(flight.rotation);
    const flameLength = [0.5, 0.8, 1, 1.25, 1.5][this.state.fit.engine],
      flicker = () => 0.85 + Math.random() * 0.3;
    rocketInfo.flames.forEach((flame) => {
      flame.visible = flight.burning;
      const baseScale = (flame.userData.baseScale ??= flame.scale.x);
      flame.scale.set(
        baseScale * flicker(),
        baseScale * flicker() * flameLength,
        baseScale * flicker(),
      );
    });
    rocketInfo.boosters.forEach((booster) => {
      booster.flame.visible = flight.boosting;
      const baseScale = (booster.flame.userData.baseScale ??=
        booster.flame.scale.x);
      booster.flame.scale.set(
        baseScale * flicker(),
        baseScale * flicker() * 1.2,
        baseScale * flicker(),
      );
    });
    const thrusting = flight.burning || flight.boosting,
      airDensity = Math.exp(-Math.max(0, flight.altitude) / 1800);
    audio.engine(
      thrusting ? 0.35 + 0.12 * this.state.fit.engine : 0,
      0.4 + this.state.fit.engine * 0.12,
    );
    this.shake = lerp(
      this.shake,
      thrusting ? 0.12 * airDensity + 0.03 : 0,
      dt * 3,
    );
    if (thrusting && airDensity > 0.05) {
      this.smokeToEmit = (this.smokeToEmit || 0) + dt * 46;
      while (this.smokeToEmit > 1) {
        this.smokeToEmit--;
        const usesWater = this.state.fit.engine === 0;
        const backwards = flight.nose.multiplyScalar(-1),
          puffSize = rocketInfo.radius * (usesWater ? 0.35 : 0.75);
        this.puffs.add(
          flight.pos
            .clone()
            .addScaledVector(backwards, rocketInfo.radius * 1.5)
            .add(
              new Vector3(
                Math.random() - 0.5,
                Math.random() - 0.5,
                Math.random() - 0.5,
              ).multiplyScalar(rocketInfo.radius),
            ),
          backwards
            .multiplyScalar(usesWater ? 14 : 9 + rocketInfo.radius * 8)
            .add(flight.vel.clone().multiplyScalar(0.25))
            .add(
              new Vector3(
                Math.random() - 0.5,
                0,
                Math.random() - 0.5,
              ).multiplyScalar(
                flight.altitude < 12 ? 12 * rocketInfo.radius : 2.5,
              ),
            ),
          puffSize,
          usesWater ? 0.8 : 1.9,
          usesWater ? 0x9fe2ff : Math.random() < 0.2 ? 0xffc36b : 0xffffff,
          { grow: usesWater ? 0 : 2.4, drag: 1.4, gravity: usesWater ? 9 : 0 },
        );
      }
    }
    if (this.loose)
      for (const booster of this.loose) {
        booster.vel.addScaledVector(flight.up, -9 * dt);
        booster.model.position.addScaledVector(booster.vel, dt);
        booster.model.rotateZ(booster.side * dt * 1.5);
        booster.model.rotateX(dt);
      }
    if (this.chute) {
      this.chuteOpen = Math.min(1, this.chuteOpen + dt * 2.5);
      const size = rocketInfo.radius * 4.2 * (0.3 + 0.7 * this.chuteOpen);
      this.chute.scale.set(size, size * (0.8 + 0.2 * this.chuteOpen), size);
      this.chute.position
        .copy(flight.pos)
        .addScaledVector(flight.nose, rocketInfo.height * 0.92);
      this.chute.quaternion.setFromUnitVectors(UP, flight.up);
    }
    this.flightCam(dt);
    this.flightHud();
  }
  waterDrop(position) {
    return (
      (position.x * position.x + position.z * position.z) /
      (2 * this.planet.radius)
    );
  }
  flightCam(dt) {
    const flight = this.flight,
      up = flight.up,
      pitch = Math.min(
        1.5,
        this.flightPitch + 0.72 * smoothstep(900, 5000, flight.altitude),
      ),
      rocketInfo = this.rocket.userData,
      planetTilt = new THREE.Quaternion().setFromUnitVectors(UP, up),
      distance =
        (3.4 + rocketInfo.height * 2) *
        this.flightZoom *
        (1 + 0.35 * smoothstep(0, 400, flight.altitude)),
      middle = flight.pos
        .clone()
        .addScaledVector(flight.nose, rocketInfo.height * 0.45),
      offset = new Vector3(
        Math.sin(this.flightYaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(this.flightYaw) * Math.cos(pitch),
      ).applyQuaternion(planetTilt),
      camera = this.camera;
    camera.position.copy(middle).addScaledVector(offset, distance);
    if (
      Math.abs(camera.position.x) < HALF_WORLD &&
      Math.abs(camera.position.z) < HALF_WORLD
    )
      camera.position.y = Math.max(
        camera.position.y,
        Math.max(0, this.terrain.height(camera.position.x, camera.position.z)) +
          0.5,
      );
    const shakeSize = this.shake * (0.4 + rocketInfo.radius) * 0.35;
    camera.position.add(
      new Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5,
      ).multiplyScalar(shakeSize),
    );
    camera.up.copy(up);
    camera.lookAt(middle);
    camera.up.copy(UP);
    this.cameraForward = middle.sub(camera.position).normalize();
  }
  flightHud() {
    const flight = this.flight,
      guide = flight.guide(),
      guided = flight.specs.guide || this.auto;
    findElement("#alt b").textContent = Math.max(
      0,
      Math.floor(flight.altitude),
    ).toLocaleString("en-GB");
    findElement("#alt em").textContent = flight.lift
      ? `${Math.abs(flight.climbSpeed).toFixed(0)} m/s ${flight.climbSpeed >= 0 ? "up" : "down"}`
      : "";
    findElement("#me").style.bottom = this.ladderPercent(flight.altitude) + "%";
    findElement("#fuel .bar i").style.width =
      (flight.fuel / flight.specs.fuel) * 100 + "%";
    if (flight.specs.boost)
      findElement("#bf .bar i").style.width =
        (flight.boosters
          ? (flight.boosterFuel / flight.specs.boost.fuel) * 100
          : 0) + "%";
    const context = findElement("#dial canvas").getContext("2d"),
      dialCentre = 150,
      up = flight.up,
      forward = this.cameraForward
        .clone()
        .addScaledVector(up, -this.cameraForward.dot(up))
        .normalize(),
      right = forward.clone().cross(up),
      dialPosition = (direction) => {
        const angle =
            Math.acos(clamp(direction.dot(up), -1, 1)) / (Math.PI / 2),
          flat = new Vector3()
            .copy(direction)
            .addScaledVector(up, -direction.dot(up)),
          length = flat.length() || 1;
        return [
          dialCentre + (flat.dot(right) / length) * Math.min(angle, 1.12) * 112,
          dialCentre -
            (flat.dot(forward) / length) * Math.min(angle, 1.12) * 112,
        ];
      };
    context.clearRect(0, 0, 300, 300);
    context.lineWidth = 9;
    context.strokeStyle = "#2a1f3d";
    context.fillStyle = "#ffffffdd";
    context.beginPath();
    context.arc(dialCentre, dialCentre, 138, 0, 7);
    context.fill();
    context.stroke();
    context.lineWidth = 4;
    context.strokeStyle = "#b9c9e2";
    for (const radius of [37, 75, 112]) {
      context.beginPath();
      context.arc(dialCentre, dialCentre, radius, 0, 7);
      context.stroke();
    }
    if (guided) {
      const [starX, starY] = dialPosition(guide.dir);
      context.fillStyle = "#ffc933";
      context.strokeStyle = "#2a1f3d";
      context.lineWidth = 7;
      context.beginPath();
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 ? 13 : 29,
          angle = i * 0.6283 - 1.57;
        context.lineTo(
          starX + Math.cos(angle) * radius,
          starY + Math.sin(angle) * radius,
        );
      }
      context.closePath();
      context.stroke();
      context.fill();
    }
    const [noseX, noseY] = dialPosition(flight.nose);
    context.fillStyle = "#ff5a4d";
    context.strokeStyle = "#2a1f3d";
    context.lineWidth = 7;
    context.beginPath();
    context.arc(noseX, noseY, 15, 0, 7);
    context.fill();
    context.stroke();
    let message = "";
    if (this.count > 0) message = "";
    else if (this.orbited) message = "In orbit. Press {recover} to fly home";
    else if (flight.boosters && flight.boosterFuel <= 0)
      message = "Boosters empty. Press {drop} to drop them";
    else if (this.auto) message = guide.text;
    else if (
      guided &&
      flight.altitude > 40 &&
      flight.phase !== "climb" &&
      flight.fuel > 0 &&
      flight.engine !== guide.engine
    )
      message = `Press {engine} to turn the engine ${guide.engine ? "on" : "off"}`;
    else if (flight.chute) message = "Parachute out";
    else if (flight.fuel <= 0 && flight.climbSpeed < 0)
      message = "Coming down. Press {recover} to recover it now";
    else if (flight.fuel <= 0) message = "Out of fuel, coasting up";
    if (this.flightMessage !== message) {
      this.flightMessage = message;
      findElement("#fmsg").innerHTML = input.text(message);
    }
    const dialText =
      guided && flight.highest > 1500
        ? `Peak ${flight.orbitHigh === Infinity ? "escape" : metres(flight.orbitHigh)}, low point ${flight.orbitLow < 0 ? "ground" : metres(flight.orbitLow)}`
        : guided
          ? guide.text
          : "Red dot in the middle is straight up";
    findElement("#dial p").textContent = dialText;
    const keysHtml = `<span>Tilt {tilt}</span><span>Engine {engine}</span>${flight.boosters ? "<span>Drop boosters {drop}</span>" : ""}${this.state.autopilot ? `<span>Autopilot ${this.auto ? "on" : "off"} {auto}</span>` : ""}<span>Speed up time {time}</span><span>Recover rocket {recover}</span>`;
    if (this.flightKeysHtml !== keysHtml) {
      this.flightKeysHtml = keysHtml;
      findElement("#fkeys").innerHTML = input.text(keysHtml);
    }
  }
  land(speed, water) {
    const flight = this.flight,
      crash = speed > 16;
    if (crash) {
      audio.play("boom");
      this.puffs.burst(
        flight.pos,
        50,
        [0xff8a1f, 0xffe25a, 0xffffff, 0x6b6580],
        13,
        0.8,
        1.3,
      );
      this.rocket.visible = false;
    } else audio.play(water ? "splash" : "dig2");
    this.shake = crash ? 1.2 : 0;
    this.gamepad.rumble(crash ? 1 : 0.4, 0.3, crash ? 600 : 150);
    audio.engine(0);
    this.mode = "landed";
    setTimeout(
      () =>
        this.endFlight(
          crash ? "Kaboom" : water ? "Splashdown" : "Safe landing",
          crash,
        ),
      crash ? 1300 : 700,
    );
  }
  endFlight(title, crash) {
    if (this.mode === "panel") return;
    const flight = this.flight,
      isRecord = flight.highest > this.state.best + 0.5;
    this.state.best = Math.max(this.state.best, flight.highest);
    audio.engine(0);
    if (this.chute) {
      this.scene.remove(this.chute);
      this.chute = null;
    }
    if (this.loose) {
      this.loose.forEach((booster) => this.scene.remove(booster.model));
      this.loose = null;
    }
    findElement("#flight").hidden = true;
    findElement("#big").innerHTML = "";
    this.panelMode();
    this.setRocket();
    this.player.pos.set(SITES.pad.x, SITES.pad.y + 0.1, SITES.pad.z - 8);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = Math.PI;
    this.player.pitch = 0.05;
    if (isRecord) audio.play("confetti");
    const nextMilestone = MILESTONES[this.state.miles];
    this.ui.results({
      title: this.orbited ? "Home from orbit" : title,
      highest: flight.highest,
      best: this.state.best,
      record: isRecord,
      rewards: this.newMiles,
      crash,
      note: crash
        ? "Rusty glued it back together. It is on the pad again."
        : nextMilestone
          ? `Next prize is ${cash(nextMilestone[1])} for reaching ${nextMilestone[0] === 5000 ? "space" : metres(nextMilestone[0])}. Better parts get you there.`
          : "Every height prize is yours.",
    });
    this.save();
  }

  // ---- frame ----
  frame(dt, draw = true) {
    if (draw) this.gamepad.poll(dt);
    this.time += dt;
    sharedUniforms.time.value = this.time;
    const camera = this.camera,
      player = this.player;
    if (this.mode === "walk") {
      camera.rotation.set(player.pitch, player.yaw, 0);
      this.eyeY = lerp(
        this.eyeY ?? player.pos.y,
        player.pos.y,
        1 - Math.exp(-18 * dt),
      );
      if (Math.abs(this.eyeY - player.pos.y) > 1) this.eyeY = player.pos.y;
      camera.position.set(
        player.pos.x,
        this.eyeY + 1.48 + Math.sin(player.bob * 2.7) * 0.035,
        player.pos.z,
      );
      camera.updateMatrixWorld();
      this.walk(dt);
      this.goals();
      if ((this.goalTimer = (this.goalTimer || 0) + dt) > 0.4) {
        this.goalTimer = 0;
        this.ui.goal();
      }
    } else if (this.mode === "flight") this.flying(dt);
    else if (this.mode === "landed") this.flightCam(dt);
    else if (this.mode === "title") {
      const angle = this.time * 0.035 + 2.45;
      camera.position.set(Math.sin(angle) * 44, 20, Math.cos(angle) * 44 + 4);
      camera.lookAt(0, 9, 4);
      const width = innerWidth;
      camera.setViewOffset(
        width,
        innerHeight,
        -width * 0.14,
        0,
        width,
        innerHeight,
      );
    } else if (this.mode === "panel") {
      if (this.ui.kind === "builder") {
        const rocket = this.rocket,
          height = rocket.visible ? rocket.userData.height : 2.5,
          angle =
            (this.state.pad ? Math.PI : -0.5) +
            Math.sin((this.viewAngle += dt * 0.3)) * 0.85,
          distance = 2.6 + height * 1.35;
        camera.position
          .copy(this.rocketSpot())
          .add(
            new Vector3(
              Math.sin(angle) * distance,
              height * 0.62 + 0.4,
              Math.cos(angle) * distance,
            ),
          );
        camera.lookAt(this.rocketSpot().add(new Vector3(0, height * 0.46, 0)));
        const width = innerWidth;
        camera.setViewOffset(
          width,
          innerHeight,
          -Math.min(250, width * 0.17),
          0,
          width,
          innerHeight,
        );
      } else if (this.ui.kind === "results") {
        camera.position.set(SITES.pad.x - 9, SITES.pad.y + 4, SITES.pad.z - 14);
        camera.lookAt(SITES.pad.x, SITES.pad.y + 4, SITES.pad.z);
      }
    }
    if (this.mode === "title" && !this.ready) this.viewAngle = 0;
    if (this.mode === "walk" && camera.view) camera.clearViewOffset();
    if (this.squash > 0) {
      this.squash = Math.max(0, this.squash - dt * 2.2);
      const wobble = Math.sin(this.squash * 14) * this.squash * 0.16;
      this.rocket.scale.set(1 + wobble, 1 - wobble, 1 + wobble);
    }
    const flying = this.mode === "flight" || this.mode === "landed",
      altitude = Math.max(
        0,
        camera.position.length() > 300
          ? camera.position.distanceTo(new Vector3(0, -this.planet.radius, 0)) -
              this.planet.radius
          : camera.position.y,
      );
    const nearLimit = flying ? clamp(altitude * 0.004, 0.3, 3) : 0.06;
    if (Math.abs(nearLimit - camera.near) > 0.02) {
      camera.near = nearLimit;
      camera.updateProjectionMatrix();
    }
    const depth = flying
      ? 0
      : this.terrain.height(camera.position.x, camera.position.z) -
        camera.position.y;
    let covered = 0;
    if (depth > 0.5)
      for (let i = 1; i < 8; i++)
        if (
          this.terrain.density(
            camera.position.x + SUN.x * i,
            camera.position.y + i * 1.3,
            camera.position.z + SUN.z * i,
          ) > 0
        )
          covered = 1;
    this.caveAmount = lerp(
      this.caveAmount || 0,
      covered * smoothstep(0.5, 5, depth),
      1 - Math.exp(-3 * dt),
    );
    sharedUniforms.cave.value = this.caveAmount;
    const lamp = GEAR.lamp[this.state.gear.lamp];
    this.lamp.intensity = lamp.power * this.caveAmount;
    this.lamp.distance = lamp.range;
    this.scene.fog.color
      .set(DAY_FOG)
      .lerp(new THREE.Color(0x1a130f), this.caveAmount);
    this.scene.fog.near = lerp(90 + altitude * 6, 8, this.caveAmount);
    this.scene.fog.far = lerp(420 + altitude * 16, 46, this.caveAmount);
    this.hemi.intensity = lerp(1.7, 0.9, smoothstep(2500, 6000, altitude));
    if (this.tool) {
      const tool = this.tool,
        toolId = TOOLS[this.state.gear.tool].id,
        sway = Math.sin(player.bob * 1.35) * 0.012,
        bob =
          Math.sin(player.bob * 2.7) * 0.012 +
          Math.sin(this.time * 1.6) * 0.004;
      tool.visible = this.mode === "walk";
      tool.scale.setScalar(0.82);
      this.readiness = lerp(
        this.readiness || 0,
        this.mouse ? 1 : 0,
        1 - Math.exp(-9 * dt),
      );
      if (canSwing(toolId)) {
        const [right, up, forward, tipUp, turnLeft, roll] = swingPose(
          toolId,
          this.swing,
          this.swingResult,
          this.readiness,
        );
        tool.position.set(right + sway, up + bob, -forward);
        tool.rotation.set(tipUp, turnLeft, roll, "YXZ");
        const { load } = tool.userData;
        if (load) load.visible = isCarrying(this.swing, this.swingResult);
      } else {
        const shake = this.mouse ? Math.random() * 0.018 : 0;
        tool.position.set(0.36 + sway, -0.4 + bob, -0.52 + shake);
        tool.rotation.set(0.08, 0.12, 0);
      }
    }
    for (const building of [this.forge, this.shop])
      if (building) {
        const shopkeeper = building.userData.npc;
        shopkeeper.scale.y =
          1 + Math.sin(this.time * 2.4 + building.position.x) * 0.018;
        const viewer = building.worldToLocal(camera.position.clone());
        if (!flying)
          shopkeeper.rotation.y = lerp(
            shopkeeper.rotation.y,
            clamp(
              Math.atan2(
                viewer.x - shopkeeper.position.x,
                viewer.z - shopkeeper.position.z,
              ),
              -1.1,
              1.1,
            ),
            Math.min(1, dt * 4),
          );
      }
    if (this.forge) {
      const forgeInfo = this.forge.userData,
        flicker =
          0.9 +
          0.12 * Math.sin(this.time * 13) +
          0.06 * Math.sin(this.time * 31);
      forgeInfo.fire[0].scale.setScalar(flicker);
      forgeInfo.fire[1].scale.setScalar(2 - flicker);
      forgeInfo.light.intensity = 15 * flicker;
      if (
        !flying &&
        (this.chimneyTimer = (this.chimneyTimer || 0) + dt) > 0.42
      ) {
        this.chimneyTimer = 0;
        this.puffs.add(
          this.forge.localToWorld(forgeInfo.chimney.clone()),
          new Vector3(0.4, 1.7, 0.2),
          0.34,
          3.4,
          0xf2ecff,
          { grow: 2.4, drag: 0.2 },
        );
      }
    }
    this.puffs?.update(
      dt * (flying && this.keys.KeyT ? 2 : 1),
      new Vector3(
        camera.position.x,
        camera.position.y - 0.5,
        camera.position.z,
      ),
    );
    if (altitude < 3000) this.plants?.update(dt, altitude);
    this.plants?.place(camera.position);
    this.sky?.update(camera);
    this.ores?.update(
      this.mode === "title" ? SITES.spawn : player.pos,
      this.sniff(),
    );
    if (this.terrain && (this.cullTimer = (this.cullTimer || 0) + dt) > 0.25) {
      this.cullTimer = 0;
      this.terrain.cull(camera.position, flying);
    }
    if (this.ores) this.ores.glint.visible = this.mode === "walk";
    const wantedSize = flying || this.mode === "title" ? 60 : 46;
    if (wantedSize !== this.shadowSize) this.shadowBox(wantedSize);
    const focus = flying
      ? this.rocket.position
      : this.mode === "title"
        ? new Vector3(0, 6, 4)
        : camera.position;
    this.updateShadows(focus, flying, altitude);
    if (draw) this.picture.draw(this.scene, camera);
  }
}

const game = new Game();
game.keyHelp();
if (import.meta.env.DEV) window.game = game;
game.load();
