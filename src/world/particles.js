// Smoke, dust and sparks.
import * as THREE from "three";
import { Vector3 } from "three";
import { toonMaterial, inkMaterial } from "../graphics/materials.js";
import { addSmoothNormals, boulder } from "../graphics/shapes.js";
import { seededRandom } from "../maths.js";

// Round puffs of smoke and dust, and jagged chips that fall.
export class Puffs {
  constructor(scene, limit = 420) {
    this.limit = limit;
    this.particles = [];
    this.free = 0;
    const material = toonMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.05,
      }),
      outlineMaterial = inkMaterial(1.8);
    const layer = (geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, limit),
        outline = new THREE.InstancedMesh(geometry, outlineMaterial, limit);
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      outline.instanceMatrix = mesh.instanceMatrix;
      mesh.frustumCulled = outline.frustumCulled = false;
      scene.add(mesh, outline);
      return { mesh, outline, count: 0 };
    };
    this.puffs = layer(addSmoothNormals(new THREE.SphereGeometry(1, 12, 8)));
    this.chips = layer(addSmoothNormals(boulder(1.2, seededRandom(3))));
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }
  add(position, velocity, size, life, color, options = {}) {
    if (this.particles.length >= this.limit) this.particles.shift();
    this.particles.push({
      pos: position.clone(),
      vel: velocity.clone(),
      size,
      life,
      age: 0,
      color,
      gravity: 0,
      drag: 1.5,
      grow: 1,
      ...options,
    });
  }
  burst(position, count, color, speed, size, life, options = {}) {
    for (let i = 0; i < count; i++) {
      const velocity = new Vector3(
        Math.random() - 0.5,
        Math.random() - 0.3,
        Math.random() - 0.5,
      )
        .normalize()
        .multiplyScalar(speed * (0.5 + Math.random()));
      this.add(
        position,
        velocity,
        size * (0.6 + Math.random() * 0.8),
        life * (0.7 + Math.random() * 0.6),
        Array.isArray(color) ? color[i % color.length] : color,
        options,
      );
    }
  }
  update(dt, home) {
    let alive = 0;
    const particles = this.particles;
    for (let i = 0; i < particles.length; i++) {
      const particle = particles[i];
      particle.age += dt;
      let dead = particle.age >= particle.life;
      if (particle.home && particle.age > 0.25) {
        const toHome = home.clone().sub(particle.pos),
          distance = toHome.length();
        particle.vel.lerp(
          toHome.multiplyScalar(16 / Math.max(distance, 0.3)),
          Math.min(1, dt * 9),
        );
        dead = distance < 0.7 || particle.age > 2.5;
        if (dead) particle.home();
      }
      particle.vel.y -= particle.gravity * dt;
      particle.vel.multiplyScalar(Math.exp(-particle.drag * dt));
      particle.pos.addScaledVector(particle.vel, dt);
      if (!dead) particles[alive++] = particle;
    }
    particles.length = alive;
    this.puffs.count = this.chips.count = 0;
    for (let i = 0; i < alive; i++) {
      const particle = particles[i],
        progress = particle.age / particle.life,
        size =
          particle.size *
          (particle.home
            ? 1
            : Math.min(1, progress * 6 + 0.3) *
              (1 + particle.grow * progress) *
              Math.sqrt(Math.max(0, 1 - progress ** 3)));
      this.matrix.makeScale(size, size, size).setPosition(particle.pos);
      const layer = particle.gravity || particle.home ? this.chips : this.puffs;
      layer.mesh.setMatrixAt(layer.count, this.matrix);
      layer.mesh.setColorAt(layer.count++, this.color.set(particle.color));
    }
    for (const { mesh, outline, count } of [this.puffs, this.chips]) {
      mesh.count = outline.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
}
