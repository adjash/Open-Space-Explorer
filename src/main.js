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
import { V3, G, INK, clamp, lerp, sstep } from "./toon.js";
import { Terrain, Ores, SITES, HALF } from "./terrain.js";
import * as M from "./models.js";
import { Sky, Scenery, Puffs, SUN } from "./world.js";
import { Flight, estimate } from "./flight.js";
import { audio } from "./audio.js";
import { Gamepad, input } from "./gamepad.js";
import { UI, $, cash, metres } from "./ui.js";

const KEY = "open-space-explorer-1",
  UP = new V3(0, 1, 0);
const PROBE = [
  [0, -1, 0],
  [0, 1, 0],
];
for (const y of [-0.7, 0, 0.7])
  for (let i = 0; i < 8; i++) {
    const r = Math.sqrt(1 - y * y),
      a = (i * Math.PI) / 4;
    PROBE.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
PROBE.forEach((p, i) => (PROBE[i] = new V3(...p)));
const blank = () => ({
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

class Game {
  constructor() {
    this.planet = PLANETS.home;
    this.s = this.read() || blank();
    this.keys = {};
    this.mouse = false;
    this.mode = "title";
    this.time = 0;
    this.r = new THREE.WebGLRenderer({
      canvas: $("#view"),
      antialias: true,
      powerPreference: "high-performance",
    });
    this.r.info.autoReset = true;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xaee6ff, 90, 420);
    this.cam = new THREE.PerspectiveCamera(72, 1, 0.06, 40000);
    this.cam.rotation.order = "YXZ";
    this.scene.add(this.cam);
    this.sun = new THREE.DirectionalLight(0xfff0cf, 2.75);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.1;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun, this.sun.target);
    this.shadowBox(48);
    this.hemi = new THREE.HemisphereLight(0xcfeaff, 0xa89ad0, 1.75);
    this.scene.add(this.hemi);
    this.lamp = new THREE.PointLight(0xffe2ae, 3, 14, 0.55);
    this.cam.add(this.lamp);
    this.lamp.position.set(0.2, 0.25, 0);
    this.p = {
      pos: SITES.spawn.clone(),
      vel: new V3(),
      yaw: 0,
      pitch: -0.05,
      ground: false,
      fuel: 0,
      step: 0,
      bob: 0,
    };
    this.swing = 1;
    this.dig = 0;
    this.flyers = [];
    this.ui = new UI(this);
    this.gp = new Gamepad(this);
    this.setGfx(this.s.gfx);
    addEventListener("resize", () => this.resize());
    this.resize();
    this.input();
  }
  shadowBox(r) {
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 1;
    c.far = 320;
    c.updateProjectionMatrix();
    this.sbox = r;
  }
  // Automatic graphics: lower the resolution if frames run slow, and try sharper again once after things settle.
  setGfx(m) {
    this.s.gfx = m;
    const d = devicePixelRatio || 1;
    this.pr =
      m === "sharp" ? Math.min(d, 2) : m === "fast" ? 0.8 : Math.min(d, 1.5);
    this.slow = this.good = 0;
    this.r.setPixelRatio(this.pr);
  }
  tune(ms) {
    if (this.s.gfx !== "auto" || ms > 200) return;
    this.ema = lerp(this.ema ?? 16, ms, 0.05);
    this.slow = this.ema > 19.5 ? this.slow + ms : 0;
    this.good = this.ema < 17.5 ? this.good + ms : 0;
    if (this.slow > 900 && this.pr > 0.7) {
      this.pr = Math.max(0.7, this.pr * 0.82);
      this.dropped = true;
    } else if (
      this.good > 6000 &&
      !this.dropped &&
      this.pr < Math.min(devicePixelRatio || 1, 2)
    )
      this.pr = Math.min(this.pr * 1.2, devicePixelRatio, 2);
    else return;
    this.slow = this.good = 0;
    this.ema = 16;
    this.r.setPixelRatio(this.pr);
  }
  sound(k, v) {
    audio.play(k, v);
  }
  deviceChanged() {
    this.keyHelp();
    this.gh = this.fk = this.fm = this.ph = null;
    if (this.t && this.ready && this.mode !== "title") this.ui.goal();
    if (this.ui.kind && this.ui.kind !== "results") {
      const k = this.ui.kind;
      this.ui[k]();
    }
    this.gp.refocus(true);
    if (this.mode === "walk" && !input.pad) this.lock();
  }
  keyHelp() {
    $("#keys").innerHTML = input.text(
      "<span>Field guide {guide}</span><span>Mole Taxi home {taxi}</span>",
    );
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    G.inkRes.value = h;
  }

  async load() {
    const bar = (f) => {
      $("#load i").style.width = f * 100 + "%";
      return new Promise((r) => setTimeout(r));
    };
    await bar(0.05);
    const T = (this.t = new Terrain(this.scene, this.planet));
    await bar(0.35);
    this.ores = new Ores(this.scene, T);
    if (this.s.edits) T.load(this.s.edits);
    this.ores.load(this.s.ore);
    await bar(0.45);
    const all = T.allChunks();
    for (let i = 0; i < all.length; i++) {
      T.meshChunk(...all[i]);
      if (i % 40 === 39) await bar(0.45 + (0.45 * i) / all.length);
    }
    this.sky = new Sky(this.scene, T);
    this.puffs = new Puffs(this.scene);
    this.plants = new Scenery(this.scene, T);
    for (let i = 0; i < T.edits.length; i += 4)
      this.plants.dug(
        new V3(T.edits[i] / 10, T.edits[i + 1] / 10, T.edits[i + 2] / 10),
        T.edits[i + 3] / 10 + 0.4,
      );
    for (const k in SITES) SITES[k].y = T.height(SITES[k].x, SITES[k].z);
    this.forge = M.forge();
    this.forge.position.copy(SITES.forge);
    this.forge.rotation.y = 0.75;
    this.shop = M.shop();
    this.shop.position.copy(SITES.shop);
    this.shop.rotation.y = -0.7;
    this.scene.add(this.forge, this.shop);
    this.setPad();
    this.setRocket();
    this.setTool();
    if (this.s.pos) this.p.pos.fromArray(this.s.pos);
    else this.p.pos.copy(SITES.spawn);
    this.p.pos.y = Math.max(this.p.pos.y, 0) + 0.05;
    await bar(1);
    this.frame(0.016);
    this.r.compile(this.scene, this.cam);
    $("#load").hidden = true;
    $("#start").hidden = false;
    $("#fresh").hidden = !this.read();
    this.ready = true;
    audio.set(this.s.vol);
    let last = performance.now();
    const loop = (n) => {
      requestAnimationFrame(loop);
      if (this.paused) return;
      const ms = n - last,
        dt = Math.min(0.05, ms / 1000);
      last = n;
      if (!document.hidden) this.tune(ms);
      this.frame(dt);
    };
    requestAnimationFrame(loop);
    setInterval(() => this.save(), 8000);
  }
  read() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      return s ? { ...blank(), ...s } : null;
    } catch {
      return null;
    }
  }
  save() {
    if (!this.t || this.mode === "title") return;
    const s = this.s;
    s.edits = this.t.save();
    s.ore = [...this.ores.mined];
    if (this.mode === "walk")
      s.pos = this.p.pos.toArray().map((v) => +v.toFixed(2));
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* storage blocked, play on */
    }
  }

  // ---- input ----
  input() {
    const cv = $("#view");
    addEventListener("keydown", (e) => {
      if (e.code === "Tab" || e.code === "Space") e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      this.press(e.code);
    });
    addEventListener("keyup", (e) => (this.keys[e.code] = false));
    for (const e of ["pointerdown", "keydown"])
      addEventListener(e, () => {
        if (this.mode !== "title" && !audio.running()) audio.start();
      });
    addEventListener("blur", () => {
      this.keys = {};
      this.mouse = false;
    });
    cv.addEventListener("mousedown", (e) => {
      if (e.button) return;
      if (["walk", "flight"].includes(this.mode) && !this.locked()) {
        this.lock();
        if (!this.free) return;
      }
      this.mouse = true;
    });
    addEventListener("mouseup", () => (this.mouse = false));
    addEventListener("mousemove", (e) => {
      if (
        !(this.locked() || this.free) ||
        !["walk", "flight"].includes(this.mode)
      )
        return;
      const k = 0.0022 * this.s.sens,
        x = clamp(e.movementX, -160, 160),
        y = clamp(e.movementY, -160, 160);
      if (this.mode === "walk") {
        this.p.yaw -= x * k;
        this.p.pitch = clamp(this.p.pitch - y * k, -1.55, 1.55);
      } else {
        this.fy -= x * k;
        this.fp = clamp(this.fp + y * k, -1.3, 1.45);
      }
    });
    addEventListener(
      "wheel",
      (e) => {
        if (this.mode === "flight")
          this.fz = clamp(this.fz * (1 + e.deltaY * 0.001), 0.5, 4);
      },
      { passive: true },
    );
    $("#play").onclick = () => this.begin();
    $("#fresh").onclick = () => {
      const b = $("#fresh");
      if (b.dataset.sure) {
        this.mode = "title";
        try {
          localStorage.removeItem(KEY);
        } catch {
          /* nothing saved */
        }
        location.reload();
      } else {
        b.dataset.sure = 1;
        b.textContent = "Erase save and start over?";
      }
    };
  }
  locked() {
    return document.pointerLockElement === $("#view");
  }
  lock() {
    if (input.pad) return;
    try {
      const p = $("#view").requestPointerLock();
      if (p?.catch)
        p.catch((e) => {
          if (e.name !== "SecurityError" && e.name !== "NotSupportedError")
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
    $("#title").hidden = true;
    if (input.pad)
      setTimeout(() => {
        if (!audio.running())
          this.ui.tip(
            "Sound is off",
            "Click once or press any key to turn it on. Browsers do not count controller buttons.",
          );
      }, 900);
    $("#hud").hidden = false;
    this.mode = "walk";
    this.lock();
    this.ui.hud();
    this.ui.goal(true);
    if (this.gp.read() && !input.pad)
      this.ui.tip("Controller found", "Pick it up and play whenever you like.");
    this.ui.once(
      "hello",
      "Welcome to Pebble",
      "Your goal is always in the top left, and the yellow marker shows where to go. Press {guide} any time for the field guide.",
    );
  }
  press(c) {
    if (this.mode === "panel") {
      if (
        c === "Escape" ||
        c === "KeyE" ||
        (c === "KeyH" && this.ui.kind === "help") ||
        (c === "Enter" && this.ui.kind === "results")
      )
        this.ui.close();
      return;
    }
    if (this.mode === "walk") {
      if (c === "KeyE" && this.at) this.openAt();
      if (c === "KeyH") {
        this.panelMode();
        this.ui.help();
      }
      if (c === "KeyM") {
        this.panelMode();
        this.ui.map();
      }
    }
    if (this.mode === "flight") {
      const f = this.f;
      if (c === "Space" && f.lift && f.drop()) this.dropBoosters();
      if (c === "KeyX") {
        f.engine = !f.engine;
        this.auto = false;
      }
      if (c === "KeyG" && this.s.autopilot) {
        this.auto = !this.auto;
        audio.play("click");
      }
      if (c === "Enter" && f.t > 1.5 && (f.vup < 5 || !f.burning))
        this.endFlight("Rocket recovered", false);
    }
  }
  panelMode() {
    this.mode = "panel";
    this.mouse = false;
    document.exitPointerLock?.();
    $("#hud").hidden = true;
    $("#tips").innerHTML = "";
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
      this.view = 0;
    }
  }
  closed() {
    this.mode = "walk";
    $("#hud").hidden = false;
    this.cam.clearViewOffset();
    this.lock();
    this.ui.hud();
    this.save();
  }

  // ---- money and things ----
  bagCount() {
    return Object.values(this.s.bag).reduce((a, b) => a + b, 0);
  }
  give(k) {
    if (this.bagCount() >= BAGS[this.s.gear.bag].size) {
      this.ui.once(
        "full",
        "Your bag is full",
        "Take it to Rusty at the Forge and sell it. Hold {taxi} for the Mole Taxi if you are stuck in a hole.",
      );
      this.fullWarn();
      return;
    }
    this.s.bag[k] = (this.s.bag[k] || 0) + 1;
    audio.play("pop", 0.5, 0.9 + Math.random() * 0.3);
    this.ui.hud();
  }
  fullWarn() {
    if (this.time - (this.fw || -9) > 2) {
      this.fw = this.time;
      audio.play("nope", 0.4);
      this.ui.big("Bag full", "Sell it at the Forge", 1.2);
    }
  }
  pay(n) {
    if (this.s.money < n) {
      audio.play("nope");
      return false;
    }
    this.s.money -= n;
    audio.play("buy", 0.8);
    return true;
  }
  earn(n) {
    this.s.money += n;
  }
  sell(k) {
    const s = this.s;
    let t = 0;
    for (const i of k === "all" ? Object.keys(s.bag) : [k]) {
      t += (s.bag[i] || 0) * ITEMS[i].price;
      delete s.bag[i];
    }
    if (!t) return;
    this.earn(t);
    s.stats.sold += t;
    audio.play("sell");
    this.ui.big("+" + cash(t), "", 1.4);
  }
  buyGear(k) {
    const n = GEAR[k][this.s.gear[k] + 1];
    if (n && this.pay(n.price)) {
      this.s.gear[k]++;
      audio.play("fit");
      if (k === "tool") this.setTool();
      if (k === "jet")
        this.ui.tip(
          "Jetpack ready",
          "Jump, then hold {jump} in the air to fly out of holes.",
        );
      this.ores.update(this.p.pos, this.sniff(), true);
    }
  }
  buyPart(slot, i) {
    if (this.s.owned[slot].includes(i) || !this.pay(PARTS[slot][i].price))
      return;
    this.s.owned[slot].push(i);
    this.fitPart(slot, i);
  }
  fitPart(slot, i) {
    this.s.fit[slot] = i;
    audio.play("fit");
    this.setRocket(true);
  }
  buyAuto() {
    if (!this.s.autopilot && this.pay(AUTOPILOT.price)) this.s.autopilot = true;
  }
  sniff() {
    return GEAR.scanner[this.s.gear.scanner].range;
  }
  setTool() {
    if (this.tool) this.cam.remove(this.tool);
    this.tool = M.tool(TOOLS[this.s.gear.tool].id);
    this.cam.add(this.tool);
  }
  setPad() {
    if (this.pad) this.scene.remove(this.pad);
    this.pad = M.pad(this.s.pad);
    this.pad.position.copy(SITES.pad);
    this.scene.add(this.pad);
  }
  rocketSpot() {
    if (this.s.pad > 0)
      return SITES.pad.clone().add(new V3(0, M.PAD_TOP[this.s.pad], 0));
    return this.shop.localToWorld(new V3(-6.2, 0.55, 2.6));
  }
  setRocket(pop) {
    if (this.rocket) this.scene.remove(this.rocket);
    const f = this.s.fit;
    this.rocket = M.rocket(f);
    this.rocket.visible = Object.values(f).some((v) => v >= 0);
    this.shop.updateMatrixWorld(true);
    this.rocket.position.copy(this.rocketSpot());
    this.rocket.rotation.y = Math.PI;
    this.scene.add(this.rocket);
    if (pop) this.squash = 1;
  }
  taxi() {
    const s = this.s;
    let lost = 0;
    for (const k in s.bag) {
      const n = Math.ceil(s.bag[k] * 0.15);
      if (this.bagCount() > 3) {
        s.bag[k] -= n;
        lost += n;
      }
    }
    this.fade(() => {
      this.p.pos.set(-4, SITES.spawn.y + 0.1, 1);
      this.p.vel.set(0, 0, 0);
      this.p.yaw = 0.8;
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
  fade(f) {
    const e = $("#fade");
    e.classList.add("on");
    setTimeout(() => {
      f();
      setTimeout(() => e.classList.remove("on"), 120);
    }, 380);
  }

  // ---- walking ----
  walk(dt) {
    const p = this.p,
      k = this.keys,
      f =
        (k.KeyW || k.ArrowUp ? 1 : 0) -
        (k.KeyS || k.ArrowDown ? 1 : 0) +
        this.gp.y,
      r =
        (k.KeyD || k.ArrowRight ? 1 : 0) -
        (k.KeyA || k.ArrowLeft ? 1 : 0) +
        this.gp.x,
      run = k.ShiftLeft || k.ShiftRight || this.gp.run,
      sp = run ? 8.6 : 5.4,
      sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw),
      l = Math.max(1, Math.hypot(f, r));
    const wx = ((-sn * f + cs * r) / l) * sp,
      wz = ((-cs * f - sn * r) / l) * sp,
      acc = 1 - Math.exp(-(p.ground ? 13 : 5) * dt);
    p.vel.x = lerp(p.vel.x, wx, acc);
    p.vel.z = lerp(p.vel.z, wz, acc);
    const sea = this.t.height(p.pos.x, p.pos.z) < 0.2,
      wl = -0.95,
      swim = sea && p.pos.y < wl + 0.25;
    p.vel.y -= (swim ? 0 : 22) * dt;
    if (swim) {
      p.vel.y = lerp(p.vel.y, (wl - p.pos.y) * 5, 1 - Math.exp(-8 * dt));
      p.vel.x *= 1 - 1.5 * dt;
      p.vel.z *= 1 - 1.5 * dt;
      if (!this.wet) audio.play("splash", 0.6);
    }
    this.wet = swim;
    if (k.Space && (p.ground || swim) && !this.held) {
      p.vel.y = swim ? 6.5 : 8.2;
      p.ground = false;
      this.held = true;
    }
    if (!k.Space) this.held = false;
    const jet = GEAR.jet[this.s.gear.jet].fuel;
    if (p.ground || swim) p.fuel = Math.min(jet, p.fuel + dt * jet * 1.4);
    else if (k.Space && jet && p.fuel > 0 && (!this.held || p.vel.y < 3)) {
      p.fuel -= dt;
      p.vel.y = Math.min(p.vel.y + 46 * dt, 8.5);
      if (Math.random() < dt * 40)
        this.puffs.add(
          p.pos
            .clone()
            .add(
              new V3(
                Math.random() - 0.5,
                0.3,
                Math.random() - 0.5,
              ).multiplyScalar(0.5),
            ),
          new V3(0, -5, 0),
          0.13,
          0.6,
          this.s.gear.jet > 1 ? 0xffd76a : 0xffffff,
        );
      this.jetting = true;
    }
    audio.engine(this.jetting ? 0.25 : 0, 1.5);
    this.jetting = false;
    const n = Math.max(1, Math.ceil((p.vel.length() * dt) / 0.15));
    p.ground = false;
    for (let i = 0; i < n; i++) {
      p.pos.addScaledVector(p.vel, dt / n);
      this.collide();
    }
    if (p.pos.y < -55) p.pos.y = this.t.height(p.pos.x, p.pos.z) + 1;
    const rr = Math.hypot(p.pos.x, p.pos.z);
    if (rr > 93) {
      p.pos.x *= 93 / rr;
      p.pos.z *= 93 / rr;
      this.ui.once(
        "sea",
        "Too far to swim",
        "You will need a rocket to leave this island.",
      );
    }
    const v = Math.hypot(p.vel.x, p.vel.z);
    if (p.ground && v > 1) {
      p.step += v * dt;
      p.bob += v * dt;
      if (p.step > 2.3) {
        p.step = 0;
        audio.play("step", 0.25, 0.8);
      }
    }
    this.digging(dt);
    this.sites(dt);
    if (k.KeyR) {
      this.hold = (this.hold || 0) + dt;
      if (this.hold > 1.4) {
        this.hold = -99;
        this.taxi();
      }
    } else this.hold = 0;
  }
  collide() {
    const p = this.p,
      T = this.t,
      n = new V3();
    const q = new V3(); // probe points around three body spheres; only truly solid ground counts, so thin leftovers never snag you
    for (const [h, r] of [
      [0.38, 0.38],
      [0.85, 0.34],
      [1.3, 0.3],
    ])
      for (let it = 0; it < 2; it++) {
        let best = 0,
          bs = null;
        for (const s of PROBE) {
          q.copy(s).multiplyScalar(r).add(p.pos);
          q.y += h;
          const d = T.density(q.x, q.y, q.z);
          if (d > best) {
            best = d;
            bs = s;
          }
        }
        if (!bs) break;
        q.copy(bs).multiplyScalar(r).add(p.pos);
        q.y += h;
        T.normal(q.x, q.y, q.z, n);
        const foot = h < 0.5;
        if (foot && n.y > 0.45) {
          p.pos.y += Math.min(best / n.y, 0.25);
          p.ground = true;
          if (p.vel.y < 0) p.vel.y = 0;
        } else if (
          foot &&
          T.density(q.x, q.y + 0.42, q.z) <= 0 &&
          T.density(p.pos.x, p.pos.y + 1.75, p.pos.z) <= 0
        ) {
          p.pos.y += 0.07;
          p.ground = true;
          if (p.vel.y < 0) p.vel.y = 0;
        } else {
          if (n.dot(bs) > 0) n.copy(bs).negate();
          p.pos.addScaledVector(n, Math.min(best, 0.25));
          const v = p.vel.dot(n);
          if (v < 0) p.vel.addScaledVector(n, -v);
          if (foot && n.y > 0.3) p.ground = true;
        }
      }
    if (
      !p.ground &&
      p.vel.y <= 0 &&
      p.vel.y > -3 &&
      T.density(p.pos.x, p.pos.y - 0.12, p.pos.z) > 0
    )
      p.ground = true;
    const push = (x, z, r) => {
      const dx = p.pos.x - x,
        dz = p.pos.z - z,
        d = Math.hypot(dx, dz);
      if (d < r && d > 1e-4) {
        p.pos.x = x + (dx / d) * r;
        p.pos.z = z + (dz / d) * r;
      }
    };
    this.plants.solid(p.pos, 0.3, push);
    for (const [g, w, d, cz] of [
      [this.forge, 3.9, 3.2, -0.2],
      [this.shop, 4, 3.4, -0.6],
    ]) {
      const a = g.rotation.y,
        dx = p.pos.x - g.position.x,
        dz = p.pos.z - g.position.z;
      let lx = dx * Math.cos(a) - dz * Math.sin(a),
        lz = dx * Math.sin(a) + dz * Math.cos(a) - cz;
      if (Math.abs(lx) < w && Math.abs(lz) < d && p.pos.y < g.position.y + 7) {
        if (w - Math.abs(lx) < d - Math.abs(lz)) lx = Math.sign(lx) * w;
        else lz = Math.sign(lz) * d;
        lz += cz;
        p.pos.x = g.position.x + lx * Math.cos(a) + lz * Math.sin(a);
        p.pos.z = g.position.z - lx * Math.sin(a) + lz * Math.cos(a);
      }
    }
    const pr = [0, 2.75, 5.6, 5.6][this.s.pad],
      pd = Math.hypot(p.pos.x - SITES.pad.x, p.pos.z - SITES.pad.z),
      top = SITES.pad.y + M.PAD_TOP[this.s.pad] - 0.02;
    if (pd < pr && p.pos.y < top) {
      p.pos.y = Math.min(top, p.pos.y + 0.15);
      p.vel.y = Math.max(0, p.vel.y);
      p.ground = true;
    }
    if (this.rocket.visible)
      push(
        this.rocket.position.x,
        this.rocket.position.z,
        this.rocket.userData.r + 0.4,
      );
  }
  digging(dt) {
    const t = TOOLS[this.s.gear.tool],
      o = this.cam.position,
      d = this.cam.getWorldDirection(new V3());
    this.swing = Math.min(1, this.swing + dt / t.rate);
    const reach = 4.6,
      g = this.t.raycast(o, d, reach),
      ore = this.ores.raycast(o, d, g ? g.t + 0.7 : reach),
      hit = ore || g;
    const cr = $("#cross");
    cr.className = hit ? "hit" : "";
    const fast = this.s.gear.tool >= 2;
    audio.drill(this.mouse && fast ? 0.16 : 0);
    if (this.tool.userData.spin && this.mouse)
      this.tool.userData.spin.rotateY(dt * 25);
    if (!this.mouse || this.swing < 1) return;
    this.swing = 0;
    const tr = this.plants.chop(o, d, Math.min(2.6, hit ? hit.t : 9));
    if (tr) {
      audio.play(tr.down ? "whoosh" : "stone2", 0.5, 0.7);
      this.puffs.burst(
        tr.p,
        tr.down ? 22 : 5,
        tr.down ? [0x3fae3a, 0x5fd24b, 0xb9743c] : 0xb9743c,
        tr.down ? 5 : 3,
        tr.down ? 0.2 : 0.06,
        0.8,
        { g: 6 },
      );
      return;
    }
    if (!hit) {
      if (!fast) audio.play("whoosh", 0.12, 2);
      return;
    }
    if (fast && t.id === "laser") {
      const a = this.tool.localToWorld(new V3(0, 0.18, -0.3));
      for (let i = 1; i < 9; i++)
        this.puffs.add(
          a.clone().lerp(hit.p, i / 9),
          new V3(),
          0.035,
          0.14,
          0x6ff5ff,
          { grow: 0 },
        );
    }
    if (ore) {
      const I = ITEMS[ore.ore.type],
        n = ore.ore;
      n.hp -= t.dmg;
      this.gp.rumble(0.35, 0.4, 80);
      audio.play(n.hp > 0 ? "stone2" : "stone1", 0.6, 1.2);
      this.puffs.burst(ore.p, 5, [I.color, 0xffffff], 3.5, 0.055, 0.5, {
        g: 9,
      });
      if (n.hp <= 0) {
        this.ores.mine(n);
        const c = 2 + ((Math.random() * 2.4) | 0);
        this.s.stats.mined += c;
        this.s.stats.by[n.type] = (this.s.stats.by[n.type] || 0) + c;
        for (let i = 0; i < c; i++)
          this.puffs.add(
            n.p,
            new V3(
              Math.random() - 0.5,
              0.8,
              Math.random() - 0.5,
            ).multiplyScalar(4),
            0.13,
            9,
            I.color,
            { home: () => this.give(n.type), drag: 1, grow: 0 },
          );
        this.ui.once(
          "ore_" + n.type,
          I.name,
          `Sells for ${cash(I.price)} each at the Forge.`,
        );
      }
      this.ores.update(this.p.pos, this.sniff(), true);
      this.t.carve(n.p.x, n.p.y, n.p.z, 0.75);
      this.t.flush();
      return;
    }
    const c = g.p.clone().addScaledVector(d, t.radius * 0.35);
    if (!this.t.canDig(c)) {
      audio.play("clank", 0.4);
      cr.className = "no";
      if (this.t.isProtected(c.x, c.z))
        this.ui.once(
          "town",
          "No digging in town",
          "Rusty just swept. Head out past the paths to dig.",
        );
      else
        this.warn = [
          this.t.height(c.x, c.z) < 0.7
            ? "Too soggy to dig by the sea"
            : "Solid bedrock, nothing below here",
          this.time + 1.2,
        ];
      return;
    }
    this.gp.rumble(0.1, 0.25, 60);
    const L = this.t.layerAt(g.p),
      R = t.radius * (L.power === t.power && t.power < 4 ? 0.85 : 1);
    if (L.power > t.power) {
      audio.play("clank", 0.6);
      cr.className = "no";
      this.puffs.burst(g.p, 3, 0xffe36b, 4, 0.03, 0.25);
      const need = TOOLS.find((x) => x.power >= L.power);
      this.ui.once(
        "hard" + L.power,
        `${L.name} is too hard`,
        `You need the ${need.name}. Rusty sells it for ${cash(need.price)}.`,
      );
      if (this.s.hints["hard" + L.power])
        this.warn = [`Too hard. Needs the ${need.name}`, this.time + 1.2];
      return;
    }
    const n = this.t.carve(c.x, c.y, c.z, R);
    if (Math.abs(this.p.pitch) < 1.05 && c.y < this.p.pos.y + 0.7) {
      const u = c.clone();
      u.y += 0.95;
      if (this.t.canDig(u) && this.t.density(u.x, u.y + 0.5, u.z) > -R)
        this.t.carve(u.x, u.y, u.z, R * 0.95);
    }
    this.t.flush(); // clear head room too
    audio.play(
      L.power === 1
        ? Math.random() < 0.5
          ? "dig1"
          : "dig2"
        : Math.random() < 0.5
          ? "stone1"
          : "stone2",
      fast ? 0.2 : 0.5,
      L.power === 1 ? 1.1 : 0.9,
    );
    this.puffs.burst(
      g.p,
      4,
      [L.color, new THREE.Color(L.color).multiplyScalar(0.75).getHex()],
      3,
      0.09,
      0.55,
      { g: 10 },
    );
    this.plants.dug(c, t.radius + 0.5);
    if (
      L.power > 1 &&
      n > 1 &&
      Math.random() < 0.22 &&
      this.bagCount() < BAGS[this.s.gear.bag].size * 0.6
    )
      this.puffs.add(g.p, new V3(0, 3, 0), 0.1, 9, ITEMS.stone.color, {
        home: () => this.give("stone"),
        grow: 0,
      });
    this.ores.update(this.p.pos, this.sniff(), true);
  }
  sites(dt) {
    const p = this.p.pos,
      near = (s, r) =>
        Math.hypot(p.x - s.x, p.z - s.z) < r && Math.abs(p.y - s.y) < 4;
    this.at = near(SITES.forge, 8.6)
      ? "forge"
      : near(SITES.shop, 9)
        ? "shop"
        : near(SITES.pad, 7.6)
          ? "pad"
          : null;
    if (this.at === "pad" && !this.s.pad) this.at = null;
    const lines = [],
      nx = PADS[this.s.pad + 1];
    if (this.at)
      lines.push(
        `<span>{use} ${{ forge: this.bagCount() ? "Sell your ore to Rusty" : "Talk to Rusty", shop: "Open the Rocket Shop", pad: "Check rocket and launch" }[this.at]}</span>`,
      );
    if (nx && near(SITES.pad, 7.6)) {
      const ok = this.s.money >= nx.price;
      lines.push(
        ok
          ? `<span>{build} Hold to build the ${nx.name}, ${cash(nx.price)}</span>`
          : `<span>${nx.name} costs ${cash(nx.price)}. You have ${cash(this.s.money)}</span>`,
      );
      if (ok && this.keys.KeyB) {
        this.build = (this.build || 0) + dt;
        if ((this.hm = (this.hm || 0) + dt) > 0.3) {
          this.hm = 0;
          audio.play("hammer", 0.7);
          this.puffs.burst(
            SITES.pad
              .clone()
              .add(
                new V3(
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
          if (this.pay(nx.price)) {
            this.s.pad++;
            this.setPad();
            this.setRocket(true);
            this.puffs.burst(
              SITES.pad.clone().add(new V3(0, 1, 0)),
              30,
              [0xffffff, 0xffe9a8],
              7,
              0.3,
              0.9,
            );
            audio.play("goal");
            this.ui.big(nx.name + " built", nx.desc);
            this.p.pos.z = SITES.pad.z - 6.8;
            this.p.pos.x = SITES.pad.x;
            this.p.pos.y = SITES.pad.y + 0.2;
            this.p.yaw = Math.PI;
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
    const h = lines.join("");
    if (h !== this.ph) {
      this.ph = h;
      $("#prompt").innerHTML = input.text(h);
    }
    const dep = this.t.height(p.x, p.z) - p.y;
    $("#depth").textContent =
      dep > 1.5
        ? `${dep.toFixed(0)} m down in ${this.t.layerAt(p).name.toLowerCase()}`
        : "";
    if (dep > 6)
      this.ui.once(
        "deep",
        "Getting back up",
        "Dig a sloping tunnel to walk out, buy a jetpack, or hold {taxi} for the Mole Taxi.",
      );
    if (dep > 4 && !this.s.gear.lamp)
      this.ui.once(
        "dark",
        "Dark down here",
        "Rusty sells a Miner Headlamp for $70.",
      );
    const jet = GEAR.jet[this.s.gear.jet].fuel;
    $("#jet").hidden = !jet || this.p.fuel >= jet;
    if (jet) $("#jet i").style.width = (this.p.fuel / jet) * 100 + "%";
    this.marks();
  }
  marks() {
    // floating labels for places, clamped to the screen edge when off screen
    const g = GOALS[this.s.goal],
      list = [
        ["Forge", SITES.forge, 6.6, "forge"],
        ["Rocket Shop", SITES.shop, 8, "shop"],
        [this.s.pad ? "Launch pad" : "Launch site", SITES.pad, 5, "pad"],
      ];
    let at = g?.at;
    if (g?.cash > this.s.money)
      at = this.bagCount() >= BAGS[this.s.gear.bag].size ? "forge" : "ore";
    if (g?.id === "sell" && !this.bagCount()) at = "ore";
    if (this.bagCount() >= BAGS[this.s.gear.bag].size) at = "forge";
    if (at === "ore" || at === "iron") {
      if (!this.mk || this.mk.hp <= 0 || this.time > this.mt) {
        this.mt = this.time + 2;
        this.mk = null;
        let b = 1e9;
        const pw = TOOLS[this.s.gear.tool].power;
        for (const o of this.ores.list) {
          if (
            o.hp <= 0 ||
            (at === "iron" && o.type !== "iron") ||
            (at === "ore" && !o.out)
          )
            continue;
          if (this.t.layerAt(o.p).power > pw) continue;
          const d =
            o.p.distanceTo(this.p.pos) +
            (at === "iron"
              ? (this.t.height(o.p.x, o.p.z) - o.p.y) * 2
              : o.type === "copper"
                ? -8
                : 0);
          if (d < b) {
            b = d;
            this.mk = o;
          }
        }
      }
      if (this.mk) list.push([ITEMS[this.mk.type].name, this.mk.p, 0.9, at]);
    }
    const box = $("#marks");
    while (box.children.length < list.length)
      box.append(document.createElement("div"));
    const v = new V3(),
      W = innerWidth,
      H = innerHeight;
    [...box.children].forEach((el, i) => {
      const m = list[i];
      if (!m) {
        el.style.display = "none";
        return;
      }
      const goal = m[3] === at,
        d = this.p.pos.distanceTo(m[1]);
      if (!goal && (d > 90 || d < 9)) {
        el.style.display = "none";
        return;
      }
      el.style.display = "";
      el.className = goal ? "goal" : "";
      v.copy(m[1]);
      v.y += m[2];
      v.project(this.cam);
      let x = v.x,
        y = v.y;
      if (v.z > 1) {
        x = -x;
        y = -y;
        const k = Math.max(Math.abs(x), 0.01);
        x = (x / k) * 2;
        y = clamp(y, -0.4, 0.4);
        if (!goal) {
          el.style.display = "none";
          return;
        }
      }
      if (!goal && (Math.abs(x) > 1 || Math.abs(y) > 1)) {
        el.style.display = "none";
        return;
      }
      x = clamp(x, -0.92, 0.92);
      y = clamp(y, -0.75, 0.72);
      el.textContent = `${m[0]} ${d.toFixed(0)} m`;
      el.style.transform = `translate(${((x + 1) / 2) * W}px,${((1 - y) / 2) * H}px) translate(-50%,-100%)`;
      el.style.opacity = goal ? 1 : 0.75;
    });
  }
  goals() {
    const g = GOALS[this.s.goal];
    if (!g || !g.done(this.s)) return;
    this.s.goal++;
    if (this.ready) {
      audio.play("goal", 0.8);
      this.ui.tip("Goal done", g.title);
    }
    this.ui.goal(true);
  }

  // ---- flying ----
  launch() {
    this.mode = "flight";
    this.lock();
    this.s.stats.launches++;
    this.cam.clearViewOffset();
    this.setRocket();
    this.f = new Flight(this.planet, this.s.fit, this.rocket.position);
    this.rocket.rotation.y = 0;
    this.f.engine = true;
    this.count = 3.2;
    this.auto = false;
    this.fy = 0.6;
    this.fp = 0.02;
    this.fz = 1;
    this.shake = 0;
    this.done = 0;
    this.newMiles = [];
    this.orbited = false;
    this.loose = null;
    $("#flight").hidden = false;
    this.cp = null;
    const top = (this.ladderTop = Math.max(
      150,
      Math.min(9000, estimate(this.planet, this.s.fit) * 1.15),
      Math.min(9000, this.s.best * 1.1),
    ));
    $("#ladder")
      .querySelectorAll("span")
      .forEach((e) => e.remove());
    MILESTONES.filter((m) => m[0] < top && m[0] > top / 40).forEach(([m]) => {
      const e = document.createElement("span");
      e.textContent = m === 5000 ? "Space" : metres(m);
      e.dataset.m = m;
      e.className = m <= this.s.best ? "got" : "";
      e.style.bottom = this.lad(m) + "%";
      $("#ladder").append(e);
    });
    $("#rec").style.bottom = this.lad(this.s.best) + "%";
    $("#rec").hidden = !this.s.best;
    $("#bf").hidden = !this.f.boosters;
    this.ui.once(
      "fly",
      "Steering",
      "{tilt} tilts the rocket. Keep the red dot near the middle of the dial, or on the star if there is one.",
    );
  }
  lad(m) {
    return Math.sqrt(clamp(m / this.ladderTop, 0, 1)) * 97;
  }
  dropBoosters() {
    audio.play("clank");
    audio.play("whoosh", 0.5);
    this.loose = this.rocket.userData.boosters.map((b) => {
      const g = b.g;
      this.scene.attach(g);
      return {
        g,
        v: this.f.vel
          .clone()
          .add(new V3(b.s, 0, 0).applyQuaternion(this.f.q).multiplyScalar(6)),
        s: b.s,
      };
    });
  }
  flying(dt) {
    const f = this.f,
      k = this.keys,
      R = this.rocket,
      U = R.userData;
    if (this.count > 0) {
      const a = Math.ceil(this.count);
      this.count -= dt;
      const b = Math.ceil(this.count);
      if (a !== b && b > 0 && b < 4) {
        this.ui.big(b, "", 0.9);
        audio.play("pop2", 1, 0.8);
      }
      if (this.count <= 0) {
        this.ui.big("Lift-off", "", 1.2);
        audio.play("ignite", 0.9);
        this.shake = 0.6;
        this.gp.rumble(0.9, 0.6, 900);
      }
      this.flightCam(dt);
      this.flightHud();
      return;
    }
    const warp = k.KeyT ? 4 : 1;
    for (let i = 0; i < 2 * warp; i++) {
      const h = dt / 2,
        up = f.up,
        gd = f.guide();
      let steer;
      if (this.auto) {
        f.engine = gd.engine;
        steer = f.autosteer(gd.dir);
      } else {
        const cf = this.camF
            .clone()
            .addScaledVector(up, -this.camF.dot(up))
            .normalize(),
          cr = cf.clone().cross(up);
        steer = new V3()
          .addScaledVector(
            cr,
            -(
              (k.KeyW || k.ArrowUp ? 1 : 0) -
              (k.KeyS || k.ArrowDown ? 1 : 0) +
              this.gp.y
            ),
          )
          .addScaledVector(
            cf,
            (k.KeyD || k.ArrowRight ? 1 : 0) -
              (k.KeyA || k.ArrowLeft ? 1 : 0) +
              this.gp.x,
          );
      }
      f.step(h, steer);
      if (this.auto && f.boosters && f.bfuel <= 0) {
        f.drop();
        this.dropBoosters();
      }
      const gh =
        Math.abs(f.pos.x) < HALF && Math.abs(f.pos.z) < HALF && f.alt < 200
          ? Math.max(this.t.height(f.pos.x, f.pos.z), -this.waterDrop(f.pos))
          : null;
      const ag = gh === null ? f.alt + f.alt0 : f.pos.y - gh;
      if (f.lift && f.t > 1 && f.vup < 0 && ag < 0.15) {
        const v = f.vel.length();
        this.land(v, gh === null || gh < 0.3);
        return;
      }
      if (
        !f.chute &&
        f.vup < -4 &&
        !f.burning &&
        ag < clamp(-f.vup * 5, 45, 600) &&
        f.t > 1
      ) {
        f.chute = true;
        audio.play("chute");
        this.chute = M.parachute();
        this.scene.add(this.chute);
        this.chs = 0;
      }
      if (f.orbit && !this.orbited) {
        this.orbited = true;
        this.s.orbits++;
        if (this.s.orbits === 1) {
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
        this.s.best = Math.max(this.s.best, f.max);
        this.save();
      }
    }
    for (
      ;
      this.s.miles < MILESTONES.length && f.max >= MILESTONES[this.s.miles][0];
      this.s.miles++
    ) {
      const [m, c] = MILESTONES[this.s.miles];
      this.earn(c);
      this.newMiles.push([metres(m), c]);
      audio.play(m === 5000 ? "space" : "milestone");
      this.ui.big(
        m === 5000 ? "You reached space" : metres(m),
        "+" + cash(c),
        m === 5000 ? 3.5 : 1.6,
      );
    }
    R.position.copy(f.pos);
    R.quaternion.copy(f.q);
    const pow = [0.5, 0.8, 1, 1.25, 1.5][this.s.fit.engine],
      j = () => 0.85 + Math.random() * 0.3;
    U.flames.forEach((m) => {
      m.visible = f.burning;
      const s = (m.userData.s ??= m.scale.x);
      m.scale.set(s * j(), s * j() * pow, s * j());
    });
    U.boosters.forEach((b) => {
      b.f.visible = f.boosting;
      const s = (b.f.userData.s ??= b.f.scale.x);
      b.f.scale.set(s * j(), s * j() * 1.2, s * j());
    });
    const on = f.burning || f.boosting,
      air = Math.exp(-Math.max(0, f.alt) / 1800);
    audio.engine(
      on ? 0.35 + 0.12 * this.s.fit.engine : 0,
      0.4 + this.s.fit.engine * 0.12,
    );
    this.shake = lerp(this.shake, on ? 0.12 * air + 0.03 : 0, dt * 3);
    if (on && air > 0.05) {
      this.em = (this.em || 0) + dt * 46;
      while (this.em > 1) {
        this.em--;
        const wet = this.s.fit.engine === 0;
        const back = f.nose.multiplyScalar(-1),
          sz = U.r * (wet ? 0.35 : 0.75);
        this.puffs.add(
          f.pos
            .clone()
            .addScaledVector(back, U.r * 1.5)
            .add(
              new V3(
                Math.random() - 0.5,
                Math.random() - 0.5,
                Math.random() - 0.5,
              ).multiplyScalar(U.r),
            ),
          back
            .multiplyScalar(wet ? 14 : 9 + U.r * 8)
            .add(f.vel.clone().multiplyScalar(0.25))
            .add(
              new V3(
                Math.random() - 0.5,
                0,
                Math.random() - 0.5,
              ).multiplyScalar(f.alt < 12 ? 12 * U.r : 2.5),
            ),
          sz,
          wet ? 0.8 : 1.9,
          wet ? 0x9fe2ff : Math.random() < 0.2 ? 0xffc36b : 0xffffff,
          { grow: wet ? 0 : 2.4, drag: 1.4, g: wet ? 9 : 0 },
        );
      }
    }
    if (this.loose)
      for (const b of this.loose) {
        b.v.addScaledVector(f.up, -9 * dt);
        b.g.position.addScaledVector(b.v, dt);
        b.g.rotateZ(b.s * dt * 1.5);
        b.g.rotateX(dt);
      }
    if (this.chute) {
      this.chs = Math.min(1, this.chs + dt * 2.5);
      const s = U.r * 4.2 * (0.3 + 0.7 * this.chs);
      this.chute.scale.set(s, s * (0.8 + 0.2 * this.chs), s);
      this.chute.position.copy(f.pos).addScaledVector(f.nose, U.height * 0.92);
      this.chute.quaternion.setFromUnitVectors(UP, f.up);
    }
    this.flightCam(dt);
    this.flightHud();
  }
  waterDrop(p) {
    return (p.x * p.x + p.z * p.z) / (2 * this.planet.radius);
  }
  flightCam(dt) {
    const f = this.f,
      up = f.up,
      fp = Math.min(1.5, this.fp + 0.72 * sstep(900, 5000, f.alt)),
      U = this.rocket.userData,
      q = new THREE.Quaternion().setFromUnitVectors(UP, up),
      d = (3.4 + U.height * 2) * this.fz * (1 + 0.35 * sstep(0, 400, f.alt)),
      mid = f.pos.clone().addScaledVector(f.nose, U.height * 0.45),
      o = new V3(
        Math.sin(this.fy) * Math.cos(fp),
        Math.sin(fp),
        Math.cos(this.fy) * Math.cos(fp),
      ).applyQuaternion(q),
      c = this.cam;
    c.position.copy(mid).addScaledVector(o, d);
    if (Math.abs(c.position.x) < HALF && Math.abs(c.position.z) < HALF)
      c.position.y = Math.max(
        c.position.y,
        Math.max(0, this.t.height(c.position.x, c.position.z)) + 0.5,
      );
    const sh = this.shake * (0.4 + U.r) * 0.35;
    c.position.add(
      new V3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5,
      ).multiplyScalar(sh),
    );
    c.up.copy(up);
    c.lookAt(mid);
    c.up.copy(UP);
    this.camF = mid.sub(c.position).normalize();
  }
  flightHud() {
    const f = this.f,
      gd = f.guide(),
      guided = f.s.guide || this.auto;
    $("#alt b").textContent = Math.max(0, Math.floor(f.alt)).toLocaleString(
      "en-GB",
    );
    $("#alt em").textContent = f.lift
      ? `${Math.abs(f.vup).toFixed(0)} m/s ${f.vup >= 0 ? "up" : "down"}`
      : "";
    $("#me").style.bottom = this.lad(f.alt) + "%";
    $("#fuel .bar i").style.width = (f.fuel / f.s.fuel) * 100 + "%";
    if (f.s.boost)
      $("#bf .bar i").style.width =
        (f.boosters ? (f.bfuel / f.s.boost.fuel) * 100 : 0) + "%";
    const x = $("#dial canvas").getContext("2d"),
      C = 150,
      up = f.up,
      cf = this.camF
        .clone()
        .addScaledVector(up, -this.camF.dot(up))
        .normalize(),
      cr = cf.clone().cross(up),
      at = (v) => {
        const a = Math.acos(clamp(v.dot(up), -1, 1)) / (Math.PI / 2),
          h = new V3().copy(v).addScaledVector(up, -v.dot(up)),
          l = h.length() || 1;
        return [
          C + (h.dot(cr) / l) * Math.min(a, 1.12) * 112,
          C - (h.dot(cf) / l) * Math.min(a, 1.12) * 112,
        ];
      };
    x.clearRect(0, 0, 300, 300);
    x.lineWidth = 9;
    x.strokeStyle = "#2a1f3d";
    x.fillStyle = "#ffffffdd";
    x.beginPath();
    x.arc(C, C, 138, 0, 7);
    x.fill();
    x.stroke();
    x.lineWidth = 4;
    x.strokeStyle = "#b9c9e2";
    for (const r of [37, 75, 112]) {
      x.beginPath();
      x.arc(C, C, r, 0, 7);
      x.stroke();
    }
    if (guided) {
      const [a, b] = at(gd.dir);
      x.fillStyle = "#ffc933";
      x.strokeStyle = "#2a1f3d";
      x.lineWidth = 7;
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 13 : 29,
          t = i * 0.6283 - 1.57;
        x.lineTo(a + Math.cos(t) * r, b + Math.sin(t) * r);
      }
      x.closePath();
      x.stroke();
      x.fill();
    }
    const [a, b] = at(f.nose);
    x.fillStyle = "#ff5a4d";
    x.strokeStyle = "#2a1f3d";
    x.lineWidth = 7;
    x.beginPath();
    x.arc(a, b, 15, 0, 7);
    x.fill();
    x.stroke();
    let m = "";
    if (this.count > 0) m = "";
    else if (this.orbited) m = "In orbit. Press {recover} to fly home";
    else if (f.boosters && f.bfuel <= 0)
      m = "Boosters empty. Press {drop} to drop them";
    else if (this.auto) m = gd.text;
    else if (
      guided &&
      f.alt > 40 &&
      f.phase !== "climb" &&
      f.fuel > 0 &&
      f.engine !== gd.engine
    )
      m = `Press {engine} to turn the engine ${gd.engine ? "on" : "off"}`;
    else if (f.chute) m = "Parachute out";
    else if (f.fuel <= 0 && f.vup < 0)
      m = "Coming down. Press {recover} to recover it now";
    else if (f.fuel <= 0) m = "Out of fuel, coasting up";
    if (this.fm !== m) {
      this.fm = m;
      $("#fmsg").innerHTML = input.text(m);
    }
    const orb =
      guided && f.max > 1500
        ? `Peak ${f.ap === Infinity ? "escape" : metres(f.ap)}, low point ${f.pe < 0 ? "ground" : metres(f.pe)}`
        : guided
          ? gd.text
          : "Red dot in the middle is straight up";
    $("#dial p").textContent = orb;
    const ks = `<span>Tilt {tilt}</span><span>Engine {engine}</span>${f.boosters ? "<span>Drop boosters {drop}</span>" : ""}${this.s.autopilot ? `<span>Autopilot ${this.auto ? "on" : "off"} {auto}</span>` : ""}<span>Speed up time {time}</span><span>Recover rocket {recover}</span>`;
    if (this.fk !== ks) {
      this.fk = ks;
      $("#fkeys").innerHTML = input.text(ks);
    }
  }
  land(v, water) {
    const f = this.f,
      crash = v > 16;
    if (crash) {
      audio.play("boom");
      this.puffs.burst(
        f.pos,
        50,
        [0xff8a1f, 0xffe25a, 0xffffff, 0x6b6580],
        13,
        0.8,
        1.3,
      );
      this.rocket.visible = false;
    } else audio.play(water ? "splash" : "dig2");
    this.shake = crash ? 1.2 : 0;
    this.gp.rumble(crash ? 1 : 0.4, 0.3, crash ? 600 : 150);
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
    const f = this.f,
      rec = f.max > this.s.best + 0.5;
    this.s.best = Math.max(this.s.best, f.max);
    audio.engine(0);
    if (this.chute) {
      this.scene.remove(this.chute);
      this.chute = null;
    }
    if (this.loose) {
      this.loose.forEach((b) => this.scene.remove(b.g));
      this.loose = null;
    }
    $("#flight").hidden = true;
    $("#big").innerHTML = "";
    this.panelMode();
    this.setRocket();
    this.p.pos.set(SITES.pad.x, SITES.pad.y + 0.1, SITES.pad.z - 8);
    this.p.vel.set(0, 0, 0);
    this.p.yaw = Math.PI;
    this.p.pitch = 0.05;
    if (rec) audio.play("confetti");
    const low = MILESTONES[this.s.miles];
    this.ui.results({
      title: this.orbited ? "Home from orbit" : title,
      max: f.max,
      best: this.s.best,
      record: rec,
      rewards: this.newMiles,
      crash,
      note: crash
        ? "Rusty glued it back together. It is on the pad again."
        : low
          ? `Next prize is ${cash(low[1])} for reaching ${low[0] === 5000 ? "space" : metres(low[0])}. Better parts get you there.`
          : "Every height prize is yours.",
    });
    this.save();
  }

  // ---- frame ----
  frame(dt, draw = true) {
    if (draw) this.gp.poll(dt);
    this.time += dt;
    G.time.value = this.time;
    const c = this.cam,
      p = this.p;
    if (this.mode === "walk") {
      c.rotation.set(p.pitch, p.yaw, 0);
      this.eye = lerp(this.eye ?? p.pos.y, p.pos.y, 1 - Math.exp(-18 * dt));
      if (Math.abs(this.eye - p.pos.y) > 1) this.eye = p.pos.y;
      c.position.set(
        p.pos.x,
        this.eye + 1.48 + Math.sin(p.bob * 2.7) * 0.035,
        p.pos.z,
      );
      c.updateMatrixWorld();
      this.walk(dt);
      this.goals();
      if ((this.ht = (this.ht || 0) + dt) > 0.4) {
        this.ht = 0;
        this.ui.goal();
      }
    } else if (this.mode === "flight") this.flying(dt);
    else if (this.mode === "landed") this.flightCam(dt);
    else if (this.mode === "title") {
      const a = this.time * 0.035 + 2.45;
      c.position.set(Math.sin(a) * 44, 20, Math.cos(a) * 44 + 4);
      c.lookAt(0, 9, 4);
      const w = innerWidth;
      c.setViewOffset(w, innerHeight, -w * 0.14, 0, w, innerHeight);
    } else if (this.mode === "panel") {
      if (this.ui.kind === "builder") {
        const R = this.rocket,
          h = R.visible ? R.userData.height : 2.5,
          a =
            (this.s.pad ? Math.PI : -0.5) +
            Math.sin((this.view += dt * 0.3)) * 0.85,
          d = 2.6 + h * 1.35;
        c.position
          .copy(this.rocketSpot())
          .add(new V3(Math.sin(a) * d, h * 0.62 + 0.4, Math.cos(a) * d));
        c.lookAt(this.rocketSpot().add(new V3(0, h * 0.46, 0)));
        const w = innerWidth;
        c.setViewOffset(
          w,
          innerHeight,
          -Math.min(250, w * 0.17),
          0,
          w,
          innerHeight,
        );
      } else if (this.ui.kind === "results") {
        c.position.set(SITES.pad.x - 9, SITES.pad.y + 4, SITES.pad.z - 14);
        c.lookAt(SITES.pad.x, SITES.pad.y + 4, SITES.pad.z);
      }
    }
    if (this.mode === "title" && !this.ready) this.view = 0;
    if (this.mode === "walk" && c.view) c.clearViewOffset();
    if (this.squash > 0) {
      this.squash = Math.max(0, this.squash - dt * 2.2);
      const w = Math.sin(this.squash * 14) * this.squash * 0.16;
      this.rocket.scale.set(1 + w, 1 - w, 1 + w);
    }
    const fl = this.mode === "flight" || this.mode === "landed",
      alt = Math.max(
        0,
        c.position.length() > 300
          ? c.position.distanceTo(new V3(0, -this.planet.radius, 0)) -
              this.planet.radius
          : c.position.y,
      );
    const near = fl ? clamp(alt * 0.004, 0.3, 3) : 0.06;
    if (Math.abs(near - c.near) > 0.02) {
      c.near = near;
      c.updateProjectionMatrix();
    }
    const dep = fl
      ? 0
      : this.t.height(c.position.x, c.position.z) - c.position.y;
    let cov = 0;
    if (dep > 0.5)
      for (let i = 1; i < 8; i++)
        if (
          this.t.density(
            c.position.x + SUN.x * i,
            c.position.y + i * 1.3,
            c.position.z + SUN.z * i,
          ) > 0
        )
          cov = 1;
    this.cv = lerp(
      this.cv || 0,
      cov * sstep(0.5, 5, dep),
      1 - Math.exp(-3 * dt),
    );
    G.cave.value = this.cv;
    const L = GEAR.lamp[this.s.gear.lamp];
    this.lamp.intensity = L.power * this.cv;
    this.lamp.distance = L.range;
    this.scene.fog.color.set(0xaee6ff).lerp(new THREE.Color(0x120a22), this.cv);
    this.scene.fog.near = lerp(90 + alt * 6, 8, this.cv);
    this.scene.fog.far = lerp(420 + alt * 16, 46, this.cv);
    this.hemi.intensity = lerp(1.75, 0.9, sstep(2500, 6000, alt));
    if (this.tool) {
      const T = this.tool,
        a = 1 - this.swing,
        s = Math.sin(a * Math.PI),
        fast = this.s.gear.tool >= 2,
        b = Math.sin(p.bob * 2.7) * 0.012;
      T.visible = this.mode === "walk";
      T.scale.setScalar(0.82);
      T.position.set(
        0.44 + Math.sin(p.bob * 1.35) * 0.012,
        -0.46 + b + (fast ? 0 : s * 0.06),
        -0.52 -
          (fast ? 0 : s * 0.2) +
          (fast && this.mouse ? Math.random() * 0.018 : 0),
      );
      T.rotation.set(
        fast ? 0.08 : 0.1 - s * 0.85,
        fast ? 0.12 : 0.22,
        fast ? 0 : 0.12,
      );
    }
    for (const g of [this.forge, this.shop])
      if (g) {
        const n = g.userData.npc;
        n.scale.y = 1 + Math.sin(this.time * 2.4 + g.position.x) * 0.018;
        const v = g.worldToLocal(c.position.clone());
        if (!fl)
          n.rotation.y = lerp(
            n.rotation.y,
            clamp(
              Math.atan2(v.x - n.position.x, v.z - n.position.z),
              -1.1,
              1.1,
            ),
            Math.min(1, dt * 4),
          );
      }
    if (this.forge) {
      const u = this.forge.userData,
        j =
          0.9 +
          0.12 * Math.sin(this.time * 13) +
          0.06 * Math.sin(this.time * 31);
      u.fire[0].scale.setScalar(j);
      u.fire[1].scale.setScalar(2 - j);
      u.light.intensity = 26 * j;
      if (!fl && (this.sm = (this.sm || 0) + dt) > 0.42) {
        this.sm = 0;
        this.puffs.add(
          this.forge.localToWorld(u.chimney.clone()),
          new V3(0.4, 1.7, 0.2),
          0.34,
          3.4,
          0xf2ecff,
          { grow: 2.4, drag: 0.2 },
        );
      }
    }
    this.puffs?.update(
      dt * (fl && this.keys.KeyT ? 2 : 1),
      new V3(c.position.x, c.position.y - 0.5, c.position.z),
    );
    if (alt < 3000) this.plants?.update(dt);
    this.plants?.place(c.position);
    this.sky?.update(c);
    this.ores?.update(
      this.mode === "title" ? SITES.spawn : p.pos,
      this.sniff(),
    );
    if (this.t && (this.ct = (this.ct || 0) + dt) > 0.25) {
      this.ct = 0;
      this.t.cull(c.position, fl);
    }
    if (this.ores) this.ores.glint.visible = this.mode === "walk";
    const want = fl || this.mode === "title" ? 60 : 44;
    if (want !== this.sbox) this.shadowBox(want);
    const foc = fl
        ? this.rocket.position
        : this.mode === "title"
          ? new V3(0, 6, 4)
          : c.position,
      st = ((this.sbox * 2) / 2048) * 8;
    this.sun.target.position.set(
      Math.round(foc.x / st) * st,
      Math.round(foc.y / st) * st,
      Math.round(foc.z / st) * st,
    );
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 150);
    // the shadow map only needs redrawing when something under it changed
    const sk = this.sun.target.position,
      sm = this.r.shadowMap;
    sm.autoUpdate = false;
    this.fc = (this.fc || 0) + 1;
    if (!this.sk || !this.sk.equals(sk) || this.fc % (fl ? 2 : 4) === 0) {
      sm.needsUpdate = true;
      (this.sk ??= new V3()).copy(sk);
    }
    if (draw) this.r.render(this.scene, c);
  }
}

const game = new Game();
game.keyHelp();
if (import.meta.env.DEV) window.game = game;
game.load();
