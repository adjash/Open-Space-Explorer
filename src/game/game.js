// The whole game: what is in it, what mode it is in, money, saving and the loop that runs every frame.
import * as THREE from "three";
import { Vector3 } from "three";
import {
  AUTOPILOT,
  BAGS,
  GEAR,
  GOALS,
  ITEMS,
  PARTS,
  PLANETS,
  TOOLS,
} from "../data.js";
import { Pacer } from "../graphics/frame-pacing.js";
import { sharedUniforms } from "../graphics/materials.js";
import { Picture } from "../graphics/picture.js";
import { loadSurfaces } from "../graphics/surfaces.js";
import { Gamepad, input } from "../interface/controller.js";
import { UI, cash, findElement } from "../interface/menus.js";
import { audio } from "../interface/sound.js";
import { lerp } from "../maths.js";
import * as models from "../models/index.js";
import { Ores } from "../world/ores.js";
import { Puffs } from "../world/particles.js";
import { Scenery } from "../world/scenery.js";
import { Sky } from "../world/sky.js";
import { SITES, Terrain } from "../world/terrain.js";
import { updateDigging } from "./digging.js";
import {
  dropBoosters,
  endFlight,
  fly,
  launch,
  moveFlightCamera,
} from "./flying.js";
import { listenForInput } from "./keyboard-and-mouse.js";
import { updateMarkers } from "./markers.js";
import { updatePlaces } from "./places.js";
import {
  movePanelCamera,
  moveTitleCamera,
  moveWalkingCamera,
  setShadowArea,
  updateView,
} from "./view.js";
import { walk } from "./walking.js";

const SAVE_KEY = "open-space-explorer-1";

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
  uiScale: 1,
  pos: null,
  edits: "",
  ore: [],
});

export class Game {
  constructor({ planet = PLANETS.home, saveKey = SAVE_KEY, Menus = UI } = {}) {
    this.planet = planet;
    this.saveKey = saveKey;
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
    this.scene.fog = new THREE.Fog();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.06, 40000);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);
    this.sun = new THREE.DirectionalLight(0xffd6a0, 3.9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.1;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun, this.sun.target);
    setShadowArea(this, 48);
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
    this.viewAngle = 0;
    this.ui = new Menus(this);
    this.setUiScale(this.state.uiScale);
    this.gamepad = new Gamepad(this);
    this.pacer = new Pacer();
    this.setGfx(this.state.gfx);
    addEventListener("resize", () => this.resize());
    this.resize();
    listenForInput(this);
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
  setUiScale(scale) {
    this.state.uiScale = scale;
    document.documentElement.style.setProperty("--ui-scale", scale);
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
    this.buildings = [
      { model: this.forge, halfWidth: 3.9, halfDepth: 3.2, centreZ: -0.2 },
      { model: this.shop, halfWidth: 4, halfDepth: 3.4, centreZ: -0.6 },
    ];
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
      const saved = JSON.parse(localStorage.getItem(this.saveKey));
      return saved ? { ...newSave(), ...saved } : null;
    } catch {
      return null;
    }
  }
  eraseSave() {
    this.mode = "title"; // so it isn't saved again
    try {
      localStorage.removeItem(this.saveKey);
    } catch {
      /* nothing saved */
    }
    location.reload();
  }
  save() {
    if (!this.terrain || this.mode === "title") return;
    const state = this.state;
    state.edits = this.terrain.save();
    state.ore = [...this.ores.mined];
    if (this.mode === "walk")
      state.pos = this.player.pos.toArray().map((value) => +value.toFixed(2));
    try {
      localStorage.setItem(this.saveKey, JSON.stringify(state));
    } catch {
      /* storage blocked, play on */
    }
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
      if (code === "Space" && flight.lift && flight.drop()) dropBoosters(this);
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
  bagSize() {
    return BAGS[this.state.gear.bag].size;
  }
  give(type) {
    if (this.bagCount() >= this.bagSize()) {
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
    const { id, draw } = TOOLS[this.state.gear.tool];
    this.tool = models.tool(id, draw);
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
  makeRocket(fit) {
    return models.rocket(fit);
  }
  setRocket(pop) {
    if (this.rocket) this.scene.remove(this.rocket);
    const fit = this.state.fit;
    this.rocket = this.makeRocket(fit);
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

  checkGoal() {
    const goal = GOALS[this.state.goal];
    if (!goal || !goal.done(this.state)) return;
    this.state.goal++;
    if (this.ready) {
      audio.play("goal", 0.8);
      this.ui.tip("Goal done", goal.title);
    }
    this.ui.goal(true);
  }
  launch() {
    launch(this);
  }
  endFlight(title, crash) {
    endFlight(this, title, crash);
  }

  /** Moves everything on by dt seconds, then draws the picture. */
  frame(dt, draw = true) {
    if (draw) this.gamepad.poll(dt);
    this.time += dt;
    sharedUniforms.time.value = this.time;
    if (this.mode === "walk") this.playOnFoot(dt);
    else if (this.mode === "flight") fly(this, dt);
    else if (this.mode === "landed") moveFlightCamera(this);
    else if (this.mode === "title") moveTitleCamera(this);
    else if (this.mode === "panel") movePanelCamera(this, dt);
    updateView(this, dt);
    if (draw) this.picture.draw(this.scene, this.camera);
  }
  playOnFoot(dt) {
    moveWalkingCamera(this, dt);
    walk(this, dt);
    updateDigging(this, dt);
    updatePlaces(this, dt);
    updateMarkers(this);
    this.checkGoal();
    this.goalTimer = (this.goalTimer || 0) + dt;
    if (this.goalTimer < 0.4) return;
    this.goalTimer = 0;
    this.ui.goal();
  }
}
