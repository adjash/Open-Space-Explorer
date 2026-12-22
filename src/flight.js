// Rocket physics on a small round planet, plus the steering guide and autopilot that can reach orbit.
import * as THREE from "three";
import { PARTS, SLOTS } from "./data.js";
import { V3, clamp } from "./toon.js";

const RAD = [0.3, 0.42, 0.62, 0.95, 1.15];

export function specs(fit) {
  const P = {};
  for (const s of SLOTS)
    P[s.id] = fit[s.id] >= 0 ? PARTS[s.id][fit[s.id]] : null;
  const { nose, body, engine, fins, boost } = P,
    ready = !!(nose && body && engine && fins);
  const dry =
      (nose?.mass || 0) +
      (body?.mass || 0) +
      (engine?.mass || 0) +
      (fins?.mass || 0),
    fuel = body?.fuel || 0,
    r = RAD[Math.max(0, fit.body)];
  const mass = dry + fuel + (boost ? boost.mass + boost.fuel : 0),
    thrust = (engine?.thrust || 0) + (boost?.thrust || 0);
  return {
    P,
    ready,
    dry,
    fuel,
    mass,
    thrust,
    drag: (nose?.drag || 0.002) * r * r * 12,
    stab: fins?.stab || 0,
    guide: !!nose?.guide,
    boost,
  };
}

export class Flight {
  constructor(planet, fit, start) {
    this.planet = planet;
    this.s = specs(fit);
    this.R = planet.radius;
    this.c = new V3(0, -this.R, 0);
    this.pos = start.clone();
    this.vel = new V3();
    this.q = new THREE.Quaternion();
    this.w = new V3();
    this.fuel = this.s.fuel;
    this.bfuel = this.s.boost?.fuel || 0;
    this.bmass = this.s.boost?.mass || 0;
    this.boosters = !!this.s.boost;
    this.engine = true;
    this.t = 0;
    this.alt0 = this.pos.distanceTo(this.c) - this.R;
    this.alt = 0;
    this.max = 0;
    this.chute = false;
    this.lift = false;
    this.phase = "climb";
    this.tmp = new V3();
    this.seed = Math.random() * 99;
    this.calm = false;
    this.info();
  }
  get mass() {
    return (
      this.s.dry + this.fuel + (this.boosters ? this.bmass + this.bfuel : 0)
    );
  }
  get up() {
    return this.tmp.copy(this.pos).sub(this.c).normalize().clone();
  }
  get nose() {
    return new V3(0, 1, 0).applyQuaternion(this.q);
  }
  get burning() {
    return this.engine && this.fuel > 0;
  }
  get boosting() {
    return this.boosters && this.bfuel > 0;
  }
  drop() {
    if (!this.boosters) return false;
    this.boosters = false;
    return true;
  }

  // steer: world-space rotation axis scaled by input strength
  step(dt, steer) {
    this.t += dt;
    const { s, planet } = this,
      up = this.up,
      r = this.pos.distanceTo(this.c),
      above = r - this.R;
    const g = planet.gravity * (this.R / r) ** 2,
      air =
        above > planet.spaceAt
          ? 0
          : Math.exp(-Math.max(0, above) / planet.airScale);
    let F = 0;
    if (this.burning) {
      F += s.P.engine.thrust;
      this.fuel = Math.max(
        0,
        this.fuel - (s.P.engine.thrust / s.P.engine.ve) * dt,
      );
    }
    if (this.boosting) {
      F += s.boost.thrust;
      this.bfuel = Math.max(0, this.bfuel - (s.boost.thrust / s.boost.ve) * dt);
    }
    const m = this.mass,
      a = this.nose.multiplyScalar(F / m);
    a.addScaledVector(up, -g);
    if (!this.lift) {
      if (a.dot(up) <= 0) {
        this.info();
        return;
      }
      this.lift = true;
    }
    const v = this.vel.length();
    if (v > 0.01) {
      let k = (s.drag * air * v) / m;
      if (this.chute) k += v > 9 ? 0.35 * air + 0.6 : 0.6;
      a.addScaledVector(this.vel, -Math.min(k, 0.8 / dt));
      if (this.chute) a.addScaledVector(up, g * 0.55);
    }
    this.vel.addScaledVector(a, dt);
    this.pos.addScaledVector(this.vel, dt);
    // turning: weak fins wander, good fins hold their line
    const wob = this.calm
        ? 0
        : (1 - s.stab) *
          (this.burning || this.boosting ? 1 : 0.4) *
          Math.min(1, this.t * 0.6),
      t = this.t * 1.3 + this.seed;
    const tq = new V3(
      Math.sin(t * 1.7) + Math.sin(t * 0.63 + 2),
      0,
      Math.sin(t * 1.31 + 1) + Math.sin(t * 0.47),
    ).multiplyScalar(wob * 0.75);
    if (!this.calm && !this.chute)
      tq.addScaledVector(up.clone().cross(this.nose), wob * 1.1);
    if (steer) tq.addScaledVector(steer, 2.4);
    if (this.chute) tq.addScaledVector(this.nose.cross(up), 4);
    this.w
      .addScaledVector(tq, dt)
      .multiplyScalar(Math.exp(-(2 + s.stab * 1.2) * dt));
    const wl = this.w.length();
    if (wl > 1e-5)
      this.q
        .premultiply(
          new THREE.Quaternion().setFromAxisAngle(
            this.w.clone().divideScalar(wl),
            wl * dt,
          ),
        )
        .normalize();
    this.info();
  }
  info() {
    // altitude and orbit shape
    const rel = this.tmp.copy(this.pos).sub(this.c),
      r = rel.length(),
      mu = this.planet.gravity * this.R * this.R,
      v2 = this.vel.lengthSq();
    this.alt = r - this.R - this.alt0;
    this.max = Math.max(this.max, this.alt);
    this.vup = rel.dot(this.vel) / r;
    const E = v2 / 2 - mu / r,
      h2 = rel.clone().cross(this.vel).lengthSq(),
      a = -mu / (2 * E),
      e = Math.sqrt(Math.max(0, 1 + (2 * E * h2) / (mu * mu)));
    this.ap = E < 0 ? a * (1 + e) - this.R : Infinity;
    this.pe = E < 0 ? a * (1 - e) - this.R : a * (1 - e) - this.R;
    this.orbit =
      this.pe > this.planet.spaceAt * 0.94 &&
      this.alt > this.planet.spaceAt * 0.94;
  }
  // Where to point and whether to burn, for an efficient climb to orbit heading east.
  guide() {
    const up = this.up,
      east = new V3(1, 0, 0).addScaledVector(up, -up.x).normalize(),
      goal = this.planet.spaceAt * 1.3;
    let ang = 0,
      engine = true,
      text = "Climb and follow the star";
    if (this.phase === "climb" && this.ap > goal) this.phase = "coast";
    if (this.phase === "coast" && (this.alt > goal * 0.93 || this.vup < 4))
      this.phase = "circle";
    if (this.phase === "circle" && this.pe > this.planet.spaceAt * 1.05)
      this.phase = "done";
    if (this.phase === "climb") {
      ang = 1.31 * clamp((this.alt - 120) / 3600, 0, 1) ** 0.62;
      if (this.alt < 120) text = "Straight up";
    } else if (this.phase === "coast") {
      ang = Math.PI / 2;
      engine = false;
      text = "Coast up to space, engine off";
    } else if (this.phase === "circle") {
      ang = Math.PI / 2 - clamp(-this.vup * 0.012, -0.5, 0.6);
      text = "Burn sideways to stay up here";
    } else {
      ang = Math.PI / 2;
      engine = false;
      text = "You are in orbit";
    }
    return {
      dir: up
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(east, Math.sin(ang)),
      engine,
      text,
    };
  }
  autosteer(dir) {
    const n = this.nose,
      ax = n.clone().cross(dir),
      l = ax.length();
    if (l < 1e-4) return new V3();
    return ax
      .multiplyScalar(clamp(Math.atan2(l, n.dot(dir)) * 4, 0, 1.6) / l)
      .addScaledVector(this.w, -1.2);
  }
}

// Straight-up test flight with no wobble, used for the "should reach" number in the shop.
export function estimate(planet, fit) {
  const s = specs(fit);
  if (!s.ready || s.thrust < s.mass * planet.gravity * 1.05) return 0;
  const f = new Flight(planet, fit, new V3(0, 6, 0));
  f.calm = true;
  for (let i = 0; i < 9000; i++) {
    f.step(0.05);
    if (f.boosters && f.bfuel <= 0) f.drop();
    if (f.vup < 0 && f.t > 0.5) break;
    if (f.ap === Infinity || f.alt > 60000) return Infinity;
  }
  return f.max;
}
