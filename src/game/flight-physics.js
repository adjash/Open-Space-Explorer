// Rocket physics on a small round planet, plus the steering guide and autopilot that can reach orbit.
import * as THREE from "three";
import { Vector3 } from "three";
import { PARTS, SLOTS } from "../data.js";
import { clamp } from "../maths.js";

const TANK_RADIUS = [0.3, 0.42, 0.62, 0.95, 1.15];

export function specs(fit) {
  const parts = {};
  for (const slot of SLOTS)
    parts[slot.id] = fit[slot.id] >= 0 ? PARTS[slot.id][fit[slot.id]] : null;
  const { nose, body, engine, fins, boost } = parts,
    ready = !!(nose && body && engine && fins);
  const dry =
      (nose?.mass || 0) +
      (body?.mass || 0) +
      (engine?.mass || 0) +
      (fins?.mass || 0),
    fuel = body?.fuel || 0,
    radius = TANK_RADIUS[Math.max(0, fit.body)];
  const mass = dry + fuel + (boost ? boost.mass + boost.fuel : 0),
    thrust = (engine?.thrust || 0) + (boost?.thrust || 0);
  return {
    parts,
    ready,
    dry,
    fuel,
    mass,
    thrust,
    drag: (nose?.drag || 0.002) * radius * radius * 12,
    stability: fins?.stability || 0,
    guide: !!nose?.guide,
    boost,
  };
}

export class Flight {
  constructor(planet, fit, start) {
    this.planet = planet;
    this.specs = specs(fit);
    this.planetRadius = planet.radius;
    this.planetCentre = new Vector3(0, -this.planetRadius, 0);
    this.pos = start.clone();
    this.vel = new Vector3();
    this.rotation = new THREE.Quaternion();
    this.spin = new Vector3();
    this.fuel = this.specs.fuel;
    this.boosterFuel = this.specs.boost?.fuel || 0;
    this.boosterMass = this.specs.boost?.mass || 0;
    this.boosters = !!this.specs.boost;
    this.engine = true;
    this.time = 0;
    this.startAltitude =
      this.pos.distanceTo(this.planetCentre) - this.planetRadius;
    this.altitude = 0;
    this.highest = 0;
    this.chute = false;
    this.lift = false;
    this.phase = "climb";
    this.scratch = new Vector3();
    this.seed = Math.random() * 99;
    this.calm = false;
    this.info();
  }
  get mass() {
    return (
      this.specs.dry +
      this.fuel +
      (this.boosters ? this.boosterMass + this.boosterFuel : 0)
    );
  }
  get up() {
    return this.scratch
      .copy(this.pos)
      .sub(this.planetCentre)
      .normalize()
      .clone();
  }
  get nose() {
    return new Vector3(0, 1, 0).applyQuaternion(this.rotation);
  }
  get burning() {
    return this.engine && this.fuel > 0;
  }
  get boosting() {
    return this.boosters && this.boosterFuel > 0;
  }
  drop() {
    if (!this.boosters) return false;
    this.boosters = false;
    return true;
  }

  // steer: world-space rotation axis scaled by input strength
  step(dt, steer) {
    this.time += dt;
    const { specs, planet } = this,
      up = this.up,
      fromCentre = this.pos.distanceTo(this.planetCentre),
      above = fromCentre - this.planetRadius;
    const gravity = planet.gravity * (this.planetRadius / fromCentre) ** 2,
      airDensity =
        above > planet.spaceAt
          ? 0
          : Math.exp(-Math.max(0, above) / planet.airScale);
    let thrust = 0;
    if (this.burning) {
      thrust += specs.parts.engine.thrust;
      this.fuel = Math.max(
        0,
        this.fuel -
          (specs.parts.engine.thrust / specs.parts.engine.exhaustSpeed) * dt,
      );
    }
    if (this.boosting) {
      thrust += specs.boost.thrust;
      this.boosterFuel = Math.max(
        0,
        this.boosterFuel - (specs.boost.thrust / specs.boost.exhaustSpeed) * dt,
      );
    }
    const mass = this.mass,
      acceleration = this.nose.multiplyScalar(thrust / mass);
    acceleration.addScaledVector(up, -gravity);
    if (!this.lift) {
      if (acceleration.dot(up) <= 0) {
        this.info();
        return;
      }
      this.lift = true;
    }
    const speed = this.vel.length();
    if (speed > 0.01) {
      let slowdown = (specs.drag * airDensity * speed) / mass;
      if (this.chute) slowdown += speed > 9 ? 0.35 * airDensity + 0.6 : 0.6;
      acceleration.addScaledVector(this.vel, -Math.min(slowdown, 0.8 / dt));
      if (this.chute) acceleration.addScaledVector(up, gravity * 0.55);
    }
    this.vel.addScaledVector(acceleration, dt);
    this.pos.addScaledVector(this.vel, dt);
    // turning: weak fins wander, good fins hold their line
    const wobble = this.calm
        ? 0
        : (1 - specs.stability) *
          (this.burning || this.boosting ? 1 : 0.4) *
          Math.min(1, this.time * 0.6),
      wobbleTime = this.time * 1.3 + this.seed;
    const torque = new Vector3(
      Math.sin(wobbleTime * 1.7) + Math.sin(wobbleTime * 0.63 + 2),
      0,
      Math.sin(wobbleTime * 1.31 + 1) + Math.sin(wobbleTime * 0.47),
    ).multiplyScalar(wobble * 0.75);
    if (!this.calm && !this.chute)
      torque.addScaledVector(up.clone().cross(this.nose), wobble * 1.1);
    if (steer) torque.addScaledVector(steer, 2.4);
    if (this.chute) torque.addScaledVector(this.nose.cross(up), 4);
    this.spin
      .addScaledVector(torque, dt)
      .multiplyScalar(Math.exp(-(2 + specs.stability * 1.2) * dt));
    const spinSpeed = this.spin.length();
    if (spinSpeed > 1e-5)
      this.rotation
        .premultiply(
          new THREE.Quaternion().setFromAxisAngle(
            this.spin.clone().divideScalar(spinSpeed),
            spinSpeed * dt,
          ),
        )
        .normalize();
    this.info();
  }
  info() {
    // altitude and orbit shape
    const fromCentre = this.scratch.copy(this.pos).sub(this.planetCentre),
      distance = fromCentre.length(),
      gravityStrength =
        this.planet.gravity * this.planetRadius * this.planetRadius,
      speedSquared = this.vel.lengthSq();
    this.altitude = distance - this.planetRadius - this.startAltitude;
    this.highest = Math.max(this.highest, this.altitude);
    this.climbSpeed = fromCentre.dot(this.vel) / distance;
    const energy = speedSquared / 2 - gravityStrength / distance,
      momentumSquared = fromCentre.clone().cross(this.vel).lengthSq(),
      orbitRadius = -gravityStrength / (2 * energy),
      eccentricity = Math.sqrt(
        Math.max(
          0,
          1 +
            (2 * energy * momentumSquared) /
              (gravityStrength * gravityStrength),
        ),
      );
    this.orbitHigh =
      energy < 0
        ? orbitRadius * (1 + eccentricity) - this.planetRadius
        : Infinity;
    this.orbitLow =
      energy < 0
        ? orbitRadius * (1 - eccentricity) - this.planetRadius
        : orbitRadius * (1 - eccentricity) - this.planetRadius;
    this.orbit =
      this.orbitLow > this.planet.spaceAt * 0.94 &&
      this.altitude > this.planet.spaceAt * 0.94;
  }
  // Where to point and whether to burn, for an efficient climb to orbit heading east.
  guide() {
    const up = this.up,
      east = new Vector3(1, 0, 0).addScaledVector(up, -up.x).normalize(),
      targetAltitude = this.planet.spaceAt * 1.3;
    let angle = 0,
      engine = true,
      text = "Climb and follow the star";
    if (this.phase === "climb" && this.orbitHigh > targetAltitude)
      this.phase = "coast";
    if (
      this.phase === "coast" &&
      (this.altitude > targetAltitude * 0.93 || this.climbSpeed < 4)
    )
      this.phase = "circle";
    if (this.phase === "circle" && this.orbitLow > this.planet.spaceAt * 1.05)
      this.phase = "done";
    if (this.phase === "climb") {
      angle = 1.31 * clamp((this.altitude - 120) / 3600, 0, 1) ** 0.62;
      if (this.altitude < 120) text = "Straight up";
    } else if (this.phase === "coast") {
      angle = Math.PI / 2;
      engine = false;
      text = "Coast up to space, engine off";
    } else if (this.phase === "circle") {
      angle = Math.PI / 2 - clamp(-this.climbSpeed * 0.012, -0.5, 0.6);
      text = "Burn sideways to stay up here";
    } else {
      angle = Math.PI / 2;
      engine = false;
      text = "You are in orbit";
    }
    return {
      dir: up
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(east, Math.sin(angle)),
      engine,
      text,
    };
  }
  autosteer(dir) {
    const nose = this.nose,
      axis = nose.clone().cross(dir),
      length = axis.length();
    if (length < 1e-4) return new Vector3();
    return axis
      .multiplyScalar(
        clamp(Math.atan2(length, nose.dot(dir)) * 4, 0, 1.6) / length,
      )
      .addScaledVector(this.spin, -1.2);
  }
}

// Straight-up test flight with no wobble, used for the "should reach" number in the shop.
export function estimate(planet, fit) {
  const rocketSpecs = specs(fit);
  if (
    !rocketSpecs.ready ||
    rocketSpecs.thrust < rocketSpecs.mass * planet.gravity * 1.05
  )
    return 0;
  const flight = new Flight(planet, fit, new Vector3(0, 6, 0));
  flight.calm = true;
  for (let i = 0; i < 9000; i++) {
    flight.step(0.05);
    if (flight.boosters && flight.boosterFuel <= 0) flight.drop();
    if (flight.climbSpeed < 0 && flight.time > 0.5) break;
    if (flight.orbitHigh === Infinity || flight.altitude > 60000)
      return Infinity;
  }
  return flight.highest;
}
