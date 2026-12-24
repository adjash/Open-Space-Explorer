// The sky, the sea around the planet, and the glow around it in space.
import * as THREE from "three";
import { Vector3 } from "three";
import { sharedUniforms } from "../graphics/materials.js";
import { addNoiseUniforms } from "../graphics/noise-textures.js";
import { glslNumber } from "../graphics/shaders.js";
import { WORLD_SIZE, HALF_WORLD } from "./terrain.js";
import skyVertex from "../graphics/shaders/sky.vert.glsl?raw";
import skyFragment from "../graphics/shaders/sky.frag.glsl?raw";
import seaVertex from "../graphics/shaders/sea.vert.glsl?raw";
import seaFragment from "../graphics/shaders/sea.frag.glsl?raw";
import haloVertex from "../graphics/shaders/halo.vert.glsl?raw";
import haloFragment from "../graphics/shaders/halo.frag.glsl?raw";

// Sky, ocean planet, clouds, plants and the smoke/debris particles.

export const SUN = new Vector3(-0.62, 0.5, 0.6).normalize();

export class Sky {
  constructor(scene, terrain) {
    const radius = (this.radius = terrain.planet.radius);
    this.scene = scene;
    this.uniforms = {
      uAltitude: { value: 0 },
      uUp: { value: new Vector3(0, 1, 0) },
      uSun: { value: SUN },
      uTime: sharedUniforms.time,
      uIslandMap: { value: terrain.map },
      uPlanetCentre: { value: new Vector3(0, -radius, 0) },
      uCave: sharedUniforms.cave,
    };
    addNoiseUniforms(this.uniforms);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: this.uniforms,
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
      }),
    );
    this.dome.frustumCulled = false;
    // last, so no time is spent on sky that is hidden behind the ground
    this.dome.renderOrder = 10;
    scene.add(this.dome);

    this.sea = new THREE.Mesh(
      seaGeometry(radius),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        defines: {
          HALF_WORLD: glslNumber(HALF_WORLD),
          MAP_SIZE: glslNumber(WORLD_SIZE + 1),
        },
        vertexShader: seaVertex,
        fragmentShader: seaFragment,
      }),
    );
    this.sea.frustumCulled = false;
    scene.add(this.sea);

    this.halo = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.06, 96, 64),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: this.uniforms,
        defines: {
          PLANET_RADIUS: glslNumber(radius),
          HALO_HEIGHT: glslNumber(radius * 0.058),
        },
        vertexShader: haloVertex,
        fragmentShader: haloFragment,
      }),
    );
    this.halo.position.y = -radius;
    scene.add(this.halo);
  }
  update(camera) {
    const uniforms = this.uniforms,
      position = camera.position;
    uniforms.uUp.value.set(position.x, position.y + this.radius, position.z);
    const fromCentre = uniforms.uUp.value.length();
    uniforms.uUp.value.divideScalar(fromCentre);
    uniforms.uAltitude.value = Math.max(0, fromCentre - this.radius);
    this.halo.visible = uniforms.uAltitude.value > 1500;
  }
}

/** One mesh for the sea on the whole planet: tight rings near the island, wide ones far away. */
function seaGeometry(radius) {
  const RINGS = 110,
    NEAR_RINGS = 30,
    SEGMENTS = 128,
    furthest = Math.PI * radius, // the other side of the planet
    positions = [],
    indices = [];
  const distanceOf = (ring) =>
    ring < NEAR_RINGS
      ? ring * 5
      : 150 * (furthest / 150) ** ((ring - 29) / (RINGS - 29));
  for (let ring = 0; ring <= RINGS; ring++) {
    const down = Math.min(Math.PI, distanceOf(ring) / radius);
    for (let segment = 0; segment <= SEGMENTS; segment++) {
      const around = (segment / SEGMENTS) * Math.PI * 2;
      positions.push(
        Math.sin(down) * Math.cos(around) * radius,
        -2 * radius * Math.sin(down / 2) ** 2,
        Math.sin(down) * Math.sin(around) * radius,
      );
    }
  }
  for (let ring = 0; ring < RINGS; ring++)
    for (let segment = 0; segment < SEGMENTS; segment++) {
      const inner = ring * (SEGMENTS + 1) + segment,
        outer = inner + SEGMENTS + 1;
      indices.push(inner, inner + 1, outer, outer, inner + 1, outer + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex(indices);
  return geometry;
}
