// The ores hidden in the ground.
import * as THREE from "three";
import { Vector3 } from "three";
import { ITEMS } from "../data.js";
import {
  sharedUniforms,
  toonMaterial,
  inkMaterial,
} from "../graphics/materials.js";
import { boulder, shard, Kit } from "../graphics/shapes.js";
import { seededRandom } from "../maths.js";
import { SolidBall } from "./solid-shapes.js";
import { BEDROCK } from "./terrain.js";
import sparkleVertex from "../graphics/shaders/sparkle.vert.glsl?raw";
import sparkleFragment from "../graphics/shaders/sparkle.frag.glsl?raw";

// Rough lumps in veins. Only the ones near the player are drawn.
// Ore is found by the 8 m block it is in. Number keys are much quicker to look up than text.
const gridKey = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;
const NOTHING = [];

export class Ores {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.list = [];
    this.mined = new Set();
    this.last = new Vector3(1e9, 0, 0);
    this.grid = new Map();
    const random = seededRandom(terrain.planet.seed * 91 + 3);
    for (const type of terrain.planet.ores) {
      const item = ITEMS[type];
      const surfaceVeins = terrain.planet.empty
        ? 0
        : item.veins * (item.surface || 0);
      let veinsMade = 0;
      for (
        let tries = 0;
        veinsMade < item.veins && tries < item.veins * 60;
        tries++
      ) {
        const onSurface = veinsMade < surfaceVeins,
          x = (random() * 2 - 1) * 82,
          z = (random() * 2 - 1) * 82,
          surface = terrain.height(x, z);
        if (surface < 1.8 || terrain.isProtected(x, z)) continue;
        const depth = onSurface
          ? -0.05
          : item.depth[0] +
            (0.15 + random() * 0.85) * (item.depth[1] - item.depth[0]);
        if (surface - depth < BEDROCK + 2.5) continue;
        const lumps = onSurface
          ? 1 + (random() < 0.5)
          : 2 + Math.floor(random() * 2.4);
        for (let lump = 0; lump < lumps; lump++) {
          const lumpX = x + (lump ? (random() - 0.5) * 2.6 : 0),
            lumpZ = z + (lump ? (random() - 0.5) * 2.6 : 0),
            lumpY = onSurface
              ? terrain.height(lumpX, lumpZ) + 0.12
              : surface - depth + (lump ? (random() - 0.5) * 1.8 : 0);
          this.add({
            type,
            pos: new Vector3(lumpX, lumpY, lumpZ),
            size: 0.8 + random() * 0.45,
            rotation: random() * 6.28,
            onSurface,
          });
        }
        veinsMade++;
      }
    }
    this.meshes = {};
    const ink = inkMaterial(2);
    for (const type of terrain.planet.ores) {
      const geometry = oreGeometry(type),
        material = toonMaterial({
          vertexColors: true,
          emissive: ITEMS[type].color,
          emissiveIntensity:
            type === "crystal" ? 0.45 : type === "titanium" ? 0.22 : 0.07,
        });
      const mesh = new THREE.InstancedMesh(geometry, material, 400),
        outline = new THREE.InstancedMesh(geometry, ink, 400);
      outline.instanceMatrix = mesh.instanceMatrix;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = outline.frustumCulled = false;
      mesh.count = outline.count = 0;
      scene.add(mesh, outline);
      this.meshes[type] = [mesh, outline];
    }
    // sparkles that show through the ground when ore is close
    this.glintPositions = new Float32Array(200 * 3);
    this.glintColors = new Float32Array(200 * 3);
    const glintGeometry = new THREE.BufferGeometry();
    glintGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.glintPositions, 3),
    );
    glintGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(this.glintColors, 3),
    );
    this.glint = new THREE.Points(
      glintGeometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uTime: sharedUniforms.time },
        vertexShader: sparkleVertex,
        fragmentShader: sparkleFragment,
      }),
    );
    this.glint.frustumCulled = false;
    this.glint.renderOrder = 5;
    scene.add(this.glint);
  }
  /** ore: { type, pos, size, rotation, onSurface } */
  add(ore) {
    ore.id = this.list.length;
    ore.hp = ITEMS[ore.type].hp;
    this.list.push(ore);
    const key = this.key(ore.pos);
    if (!this.grid.has(key)) this.grid.set(key, []);
    this.grid.get(key).push(ore);
    return ore;
  }
  key(point) {
    return gridKey(point.x >> 3, point.y >> 3, point.z >> 3);
  }
  /** Adds the lumps close to a point to a list of solid shapes. */
  lumpsNear(point, found) {
    for (const ore of this.near(point, 3))
      found.push((ore.solid ??= new SolidBall(ore.pos, 0.55 * ore.size)));
    return found;
  }
  near(point, radius) {
    const found = [],
      reach = (radius >> 3) + 1,
      cellX = point.x >> 3,
      cellY = point.y >> 3,
      cellZ = point.z >> 3;
    for (let i = -reach; i <= reach; i++)
      for (let j = -reach; j <= reach; j++)
        for (let k = -reach; k <= reach; k++)
          for (const ore of this.grid.get(
            gridKey(cellX + i, cellY + j, cellZ + k),
          ) || NOTHING)
            if (ore.hp > 0 && ore.pos.distanceTo(point) < radius)
              found.push(ore);
    return found;
  }
  update(viewer, range, force) {
    if (!force && this.last.distanceTo(viewer) < 3) return;
    this.last.copy(viewer);
    const matrix = new THREE.Matrix4(),
      rotation = new THREE.Quaternion(),
      euler = new THREE.Euler(),
      scale = new Vector3(),
      counts = {};
    for (const type in this.meshes) counts[type] = 0;
    const near = this.near(viewer, 48),
      terrain = this.terrain;
    for (const ore of near) {
      const position = ore.pos;
      if (
        terrain.density(position.x, position.y + 0.7, position.z) > 0 &&
        terrain.density(position.x + 0.7, position.y, position.z) > 0 &&
        terrain.density(position.x - 0.7, position.y, position.z) > 0 &&
        terrain.density(position.x, position.y, position.z + 0.7) > 0 &&
        terrain.density(position.x, position.y, position.z - 0.7) > 0 &&
        terrain.density(position.x, position.y - 0.7, position.z) > 0
      )
        continue;
      /* fully buried */ const [mesh] = this.meshes[ore.type];
      if (counts[ore.type] >= 400) continue;
      const shrink = 1 - 0.12 * (1 - ore.hp / ITEMS[ore.type].hp);
      matrix.compose(
        ore.pos,
        rotation.setFromEuler(
          euler.set(ore.rotation * 0.3, ore.rotation, ore.rotation * 0.2),
        ),
        scale.setScalar(ore.size * shrink),
      );
      mesh.setMatrixAt(counts[ore.type]++, matrix);
    }
    for (const type in this.meshes) {
      const [mesh, outline] = this.meshes[type];
      mesh.count = outline.count = counts[type];
      mesh.instanceMatrix.needsUpdate = true;
    }
    let glints = 0;
    const color = new THREE.Color();
    const sniffed = near
      .filter((ore) => ore.pos.distanceTo(viewer) <= range + 3)
      .sort(
        (oreA, oreB) =>
          oreA.pos.distanceToSquared(viewer) -
          oreB.pos.distanceToSquared(viewer),
      );
    for (const ore of sniffed) {
      if (glints >= 200) break;
      ore.pos.toArray(this.glintPositions, glints * 3);
      color.set(ITEMS[ore.type].color).toArray(this.glintColors, glints * 3);
      glints++;
    }
    this.glint.geometry.setDrawRange(0, glints);
    this.glint.geometry.attributes.position.needsUpdate =
      this.glint.geometry.attributes.color.needsUpdate = true;
  }
  raycast(origin, direction, maxDistance) {
    let best = null;
    const toOre = new Vector3();
    for (const ore of this.near(origin, maxDistance + 1.5)) {
      toOre.copy(ore.pos).sub(origin);
      const along = toOre.dot(direction),
        radius = 0.62 * ore.size,
        offCentreSquared = toOre.lengthSq() - along * along;
      if (along < 0 || offCentreSquared > radius * radius) continue;
      const distance = along - Math.sqrt(radius * radius - offCentreSquared);
      if (distance < maxDistance && (!best || distance < best.distance))
        best = {
          distance,
          ore: ore,
          point: origin.clone().addScaledVector(direction, distance),
        };
    }
    return best;
  }
  mine(ore) {
    ore.hp = 0;
    this.mined.add(ore.id);
  }
  load(ids) {
    for (const id of ids) if (this.list[id]) this.mine(this.list[id]);
  }
}
export function oreGeometry(type) {
  const kit = new Kit("crystal"),
    color = new THREE.Color(ITEMS[type].color),
    random = seededRandom(type.length * 77 + type.charCodeAt(0)),
    shade = () => color.clone().multiplyScalar(0.7 + random() * 0.6),
    gem = type === "crystal" || type === "titanium",
    shards = gem ? 9 : 12;
  // the lump of rock it grew in
  kit.madeOf("stone");
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.57 + random();
    kit.add(
      boulder(0.2 + random() * 0.09, random),
      0x8a8078,
      Math.cos(angle) * 0.24,
      -0.14,
      Math.sin(angle) * 0.24,
    );
  }
  kit.madeOf("crystal");
  if (gem) {
    for (let i = 0; i < shards; i++) {
      const angle = i * 2.4,
        tilt = i === 0 ? 0 : 0.3 + random() * 0.6;
      kit.add(
        shard(0.07 + random() * 0.05, i ? 0.4 + random() * 0.35 : 0.85),
        shade(),
        Math.sin(angle) * 0.1,
        -0.08,
        Math.cos(angle) * 0.1,
        Math.cos(angle) * tilt,
        0,
        -Math.sin(angle) * tilt,
      );
    }
  } else
    // metal and coal come as rough chunks
    for (let i = 0; i < shards; i++) {
      const angle = i * 2.4,
        distance = i ? 0.12 + random() * 0.22 : 0;
      kit.add(
        boulder(i ? 0.09 + random() * 0.09 : 0.27, random),
        shade(),
        Math.cos(angle) * distance,
        0.1 + random() * 0.12 - distance * 0.3,
        Math.sin(angle) * distance,
      );
    }
  return kit.geometry();
}
