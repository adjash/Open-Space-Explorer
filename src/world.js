// Sky, ocean planet, clouds, plants and the smoke/debris particles.
import * as THREE from "three";
import {
  Vector3,
  sharedUniforms,
  INK,
  toonMaterial,
  inkMaterial,
  INK_MATERIAL,
  TOON_MATERIAL,
  boulder,
  addSmoothNormals,
  seededRandom,
  addNoiseUniforms,
} from "./toon.js";
import { LEAF_TEXTURE } from "./surfaces.js";
import { WORLD_SIZE, HALF_WORLD, SITES } from "./terrain.js";
import { scenery, rockLumps } from "./models.js";
import { Lump, SolidModel } from "./solid.js";
import { glslNumber } from "./shaders.js";
import skyVertex from "./shaders/sky.vert?raw";
import skyFragment from "./shaders/sky.frag?raw";
import seaVertex from "./shaders/sea.vert?raw";
import seaFragment from "./shaders/sea.frag?raw";
import haloVertex from "./shaders/halo.vert?raw";
import haloFragment from "./shaders/halo.frag?raw";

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

    // One ocean mesh for the whole planet: tight rings near the island, wide ones far away.
    const positions = [],
      indices = [],
      ringCount = 110,
      segmentCount = 128;
    for (let ring = 0; ring <= ringCount; ring++) {
      const distance =
          ring < 30
            ? ring * 5
            : 150 *
              Math.pow(
                (Math.PI * radius) / 150,
                (ring - 29) / (ringCount - 29),
              ),
        angleDown = Math.min(Math.PI, distance / radius);
      for (let segment = 0; segment <= segmentCount; segment++) {
        const angleAround = (segment / segmentCount) * 6.28318;
        positions.push(
          Math.sin(angleDown) * Math.cos(angleAround) * radius,
          -2 * radius * Math.sin(angleDown / 2) ** 2,
          Math.sin(angleDown) * Math.sin(angleAround) * radius,
        );
      }
    }
    for (let ring = 0; ring < ringCount; ring++)
      for (let segment = 0; segment < segmentCount; segment++) {
        const inner = ring * (segmentCount + 1) + segment,
          outer = inner + segmentCount + 1;
        indices.push(inner, inner + 1, outer, outer, inner + 1, outer + 1);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setIndex(indices);
    this.sea = new THREE.Mesh(
      geometry,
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

// Leaves are pictures on flat cards, cut out where the picture is transparent.
const LEAFY_MATERIAL = toonMaterial({
  vertexColors: true,
  map: LEAF_TEXTURE,
  alphaTest: 0.45,
  side: THREE.DoubleSide,
});
LEAFY_MATERIAL.defines = { ...LEAFY_MATERIAL.defines, LEAFY: "" };
const LEAFY_SHADOW = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking,
  map: LEAF_TEXTURE,
  alphaTest: 0.45,
  side: THREE.DoubleSide,
});
const DRY = new THREE.Color(1.5, 1.02, 0.72);

// Plants are grouped into square patches, so only the ground nearby has to be searched.
const PATCH_SIZE = 8;
const patchKey = (column, row) => column * 1000 + row;

function packPlants(items) {
  const patches = new Map();
  items.forEach(([x, , z], index) => {
    const column = Math.floor(x / PATCH_SIZE),
      row = Math.floor(z / PATCH_SIZE),
      key = patchKey(column, row);
    if (!patches.has(key))
      patches.set(key, {
        x: (column + 0.5) * PATCH_SIZE,
        z: (row + 0.5) * PATCH_SIZE,
        members: [],
      });
    patches.get(key).members.push(index);
  });
  // positions and colours of a patch sit next to each other in memory, which is quick to copy
  const matrices = new Float32Array(items.length * 16),
    tints = new Float32Array(items.length * 3);
  let next = 0;
  for (const patch of patches.values()) {
    patch.first = next;
    for (const index of patch.members) {
      items[index].matrix.toArray(matrices, next * 16);
      items[index].slot = next;
      items[index].tint.toArray(tints, next * 3);
      delete items[index].matrix;
      delete items[index].tint;
      next++;
    }
  }
  return { patches, matrices, tints };
}
function* plantsNear(patches, point, radius) {
  const nearest = (value) => Math.floor((value - radius) / PATCH_SIZE),
    furthest = (value) => Math.floor((value + radius) / PATCH_SIZE);
  for (let column = nearest(point.x); column <= furthest(point.x); column++)
    for (let row = nearest(point.z); row <= furthest(point.z); row++)
      yield* patches.get(patchKey(column, row))?.members ?? [];
}
function copyNumbers(from, fromSlot, to, toSlot, size) {
  for (let i = 0; i < size; i++)
    to[toSlot * size + i] = from[fromSlot * size + i];
}

export class Scenery {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.kinds = {};
    this.version = 0; // goes up whenever a plant is removed
    const random = seededRandom(99),
      heightAt = (x, z) => terrain.height(x, z),
      up = new Vector3(0, 1, 0),
      matrix = new THREE.Matrix4(),
      tilt = new THREE.Quaternion(),
      turn = new THREE.Quaternion(),
      scale = new Vector3(),
      normal = new Vector3();
    // near plants use the detailed model, distant ones a lighter model, and small ones stop being drawn
    const plant = (
      name,
      count,
      canGrow,
      minScale,
      maxScale,
      outlined,
      lean,
      detailRange,
      drawRange,
    ) => {
      const items = [];
      for (let i = 0; items.length < count && i < count * 40; i++) {
        const x = (random() * 2 - 1) * 88,
          z = (random() * 2 - 1) * 88,
          height = heightAt(x, z);
        if (
          height <= 0.9 ||
          Math.hypot(x - SITES.forge.x, z - SITES.forge.z) < 5.6 ||
          Math.hypot(x - SITES.shop.x, z - SITES.shop.z) < 6.2 ||
          Math.hypot(x - SITES.pad.x, z - SITES.pad.z) < 6.2 ||
          !canGrow(x, z, height) ||
          terrain.path[terrain.heightIndex(Math.round(x), Math.round(z))] > 0.15
        )
          continue;
        const item = [x, height, z];
        terrain.normal(x, height, z, normal);
        tilt.setFromUnitVectors(up, normal.lerp(up, 1 - lean).normalize());
        turn.setFromAxisAngle(up, random() * 6.28);
        item.matrix = new THREE.Matrix4().compose(
          new Vector3(x, height - 0.06, z),
          tilt.multiply(turn),
          scale.setScalar(minScale + random() * (maxScale - minScale)),
        );
        // every plant is a slightly different shade, and some grass has dried out
        const dry = random();
        item.tint = new THREE.Color().setScalar(0.8 + random() * 0.4);
        if (dry > 0.72) item.tint.multiply(DRY);
        items.push(item);
      }
      const packed = packPlants(items);
      const lods = [1, 0.5].slice(0, detailRange ? 2 : 1).map((detail) => {
        const geometry = scenery[name](detail),
          mesh = new THREE.InstancedMesh(
            geometry,
            geometry.attributes.uv ? LEAFY_MATERIAL : TOON_MATERIAL,
            items.length,
          );
        if (geometry.attributes.uv) mesh.customDepthMaterial = LEAFY_SHADOW;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(
          new Float32Array(items.length * 3),
          3,
        ).setUsage(THREE.DynamicDrawUsage);
        mesh.castShadow = drawRange > 100;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        scene.add(mesh);
        let outline = null;
        if (outlined) {
          outline = new THREE.InstancedMesh(
            geometry,
            INK_MATERIAL,
            items.length,
          );
          outline.instanceMatrix = mesh.instanceMatrix;
          outline.frustumCulled = false;
          scene.add(outline);
        }
        return [mesh, outline];
      });
      this.kinds[name] = { lods, items, detailRange, drawRange, ...packed };
    };
    const awayFromTown = (x, z, townDistance, padDistance) =>
        Math.hypot(x, z + 3) > townDistance &&
        Math.hypot(x - 3, z - 32) > padDistance,
      forest = (x, z) => terrain.noise.layeredNoise(x / 24 + 50, z / 24, 2);
    const slope = (x, z) => terrain.normal(x, heightAt(x, z), z, normal).y;
    plant(
      "tree",
      150,
      (x, z, height) =>
        height > 2.6 &&
        height < 13 &&
        awayFromTown(x, z, 22, 20) &&
        forest(x, z) > 0.02 &&
        slope(x, z) > 0.8,
      0.85,
      1.5,
      false,
      0,
      26,
      999,
    );
    plant(
      "pine",
      90,
      (x, z, height) =>
        height > 8 &&
        height < 17 &&
        awayFromTown(x, z, 24, 21) &&
        slope(x, z) > 0.7,
      0.9,
      1.7,
      false,
      0,
      26,
      999,
    );
    plant(
      "palm",
      46,
      (x, z, height) =>
        height > 1.1 && height < 2.1 && awayFromTown(x, z, 24, 13),
      0.9,
      1.35,
      true,
      0,
      26,
      999,
    );
    plant(
      "bush",
      110,
      (x, z, height) =>
        height > 2.4 && height < 13 && awayFromTown(x, z, 18, 11),
      0.7,
      1.3,
      false,
      0.6,
      20,
      999,
    );
    plant(
      "rock",
      80,
      (x, z, height) => awayFromTown(x, z, 20, 12),
      0.5,
      1.5,
      true,
      0.7,
      22,
      999,
    );
    plant(
      "flower",
      420,
      (x, z, height) => height > 2.4 && height < 12,
      0.8,
      1.4,
      false,
      0.8,
      0,
      36,
    );
    plant(
      "tuft",
      5200,
      (x, z, height) => height > 2.3 && height < 13.5,
      0.8,
      1.7,
      false,
      0.9,
      0,
      42,
    );
    plant(
      "grass",
      24000,
      (x, z, height) => height > 2.3 && height < 13.5,
      0.4,
      1,
      false,
      0.9,
      0,
      30,
    );

    const { items: rocks, matrices } = this.kinds.rock,
      lumps = rockLumps().map(
        ({ geometry, centre }) => new Lump(geometry, centre),
      );
    for (const rock of rocks)
      rock.solid = new SolidModel(
        lumps,
        new THREE.Matrix4().fromArray(matrices, rock.slot * 16),
      );

    const cloudGeometry = scenery.cloud(0.65),
      cloudMaterial = toonMaterial({
        vertexColors: true,
        emissive: 0xc9bda6,
        emissiveIntensity: 0.26,
        fog: false,
      }),
      cloudCount = 100;
    this.cloud = new THREE.InstancedMesh(
      cloudGeometry,
      cloudMaterial,
      cloudCount,
    );
    const cloudOutline = new THREE.InstancedMesh(
      cloudGeometry,
      inkMaterial(1.6, 0x54606c),
      cloudCount,
    );
    cloudOutline.instanceMatrix = this.cloud.instanceMatrix;
    this.cloud.frustumCulled = cloudOutline.frustumCulled = false;
    this.clouds = [];
    for (let i = 0; i < cloudCount; i++) {
      const isHigh = i > 34,
        angle = random() * 6.28,
        distance = isHigh ? 60 + random() * 900 : 70 + random() * 260;
      this.clouds.push({
        angle,
        distance,
        y: isHigh ? 260 + random() * 900 : 62 + random() * 90,
        size: isHigh ? 16 + random() * 34 : 7 + random() * 10,
        speed: (0.6 + random()) / distance,
      });
    }
    this.cloudOutline = cloudOutline;
    scene.add(this.cloud, cloudOutline);
    this.matrix = matrix;
  }
  update(dt, altitude = 0) {
    // from the ground the painted sky has its own clouds
    this.cloud.visible = this.cloudOutline.visible = altitude > 160;
    const rotation = new THREE.Quaternion(),
      scale = new Vector3(),
      position = new Vector3(),
      euler = new THREE.Euler();
    this.clouds.forEach((cloud, i) => {
      cloud.angle += cloud.speed * dt;
      this.cloud.setMatrixAt(
        i,
        this.matrix.compose(
          position.set(
            Math.cos(cloud.angle) * cloud.distance,
            cloud.y,
            Math.sin(cloud.angle) * cloud.distance,
          ),
          rotation.setFromEuler(euler.set(0, -cloud.angle + i, 0)),
          scale.set(cloud.size, cloud.size * 0.8, cloud.size),
        ),
      );
    });
    this.cloud.instanceMatrix.needsUpdate = true;
  }
  // choose what to draw from where the camera is
  place(viewer, force) {
    if (!force && this.at && this.at.distanceTo(viewer) < 3) return;
    (this.at ??= new Vector3()).copy(viewer);
    const high = viewer.y > 60;
    for (const kind in this.kinds) {
      const { lods, items, patches, matrices, tints, detailRange, drawRange } =
          this.kinds[kind],
        counts = [0, 0];
      if (!(high && drawRange < 100))
        for (const patch of patches.values()) {
          if (
            Math.hypot(patch.x - viewer.x, patch.z - viewer.z) >
            drawRange + PATCH_SIZE
          )
            continue;
          for (let i = 0; i < patch.members.length; i++) {
            const item = items[patch.members[i]];
            if (!item) continue;
            const x = item[0] - viewer.x,
              y = item[1] - viewer.y,
              z = item[2] - viewer.z,
              distance = Math.sqrt(x * x + y * y + z * z);
            if (distance > drawRange) continue;
            const level = detailRange && distance > detailRange ? 1 : 0,
              mesh = lods[level][0],
              slot = counts[level]++;
            copyNumbers(
              matrices,
              patch.first + i,
              mesh.instanceMatrix.array,
              slot,
              16,
            );
            copyNumbers(
              tints,
              patch.first + i,
              mesh.instanceColor.array,
              slot,
              3,
            );
          }
        }
      lods.forEach(([mesh, outline], level) => {
        mesh.count = counts[level];
        if (outline) outline.count = counts[level];
        mesh.castShadow = drawRange > 100 && viewer.y < 150;
        if (!mesh.count) return;
        // send only the plants in use to the graphics card, not the whole island's worth
        for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      });
    }
  }
  dug(point, radius) {
    // plants pop off when the ground under them goes
    let uprooted = 0,
      any = false;
    for (const kind in this.kinds) {
      const { items, patches } = this.kinds[kind];
      for (const i of plantsNear(patches, point, radius)) {
        const item = items[i];
        if (
          !item ||
          Math.hypot(item[0] - point.x, item[2] - point.z) > radius ||
          Math.abs(item[1] - point.y) > radius + 0.6
        )
          continue;
        if (this.terrain.density(item[0], item[1] - 0.45, item[2]) > 0)
          continue;
        items[i] = null;
        any = true;
        if (kind !== "tuft" && kind !== "grass") uprooted++;
      }
    }
    if (any) this.version++;
    if (any && this.at) this.place(this.at.clone(), true);
    return uprooted;
  }
  chop(origin, direction, reach) {
    // knock down the tree in front of you
    for (const kind of ["tree", "pine", "palm"]) {
      const { items } = this.kinds[kind];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item) continue;
        const offsetX = item[0] - origin.x,
          offsetZ = item[2] - origin.z,
          flatLength = Math.hypot(direction.x, direction.z),
          distance =
            (offsetX * direction.x + offsetZ * direction.z) /
            (flatLength * flatLength || 1),
          hitHeight = origin.y + direction.y * distance;
        if (
          flatLength < 0.2 ||
          distance < 0 ||
          distance > reach ||
          Math.hypot(
            offsetX - direction.x * distance,
            offsetZ - direction.z * distance,
          ) > 0.45 ||
          hitHeight < item[1] - 0.4 ||
          hitHeight > item[1] + 2.4
        )
          continue;
        item[3] = (item[3] || 0) + 1;
        if (item[3] < 3)
          return { point: new Vector3(item[0], hitHeight, item[2]) };
        items[i] = null;
        this.version++;
        this.place(this.at.clone(), true);
        return {
          point: new Vector3(item[0], item[1] + 2.2, item[2]),
          down: true,
        };
      }
    }
    return null;
  }
  /** Adds the rocks close to a point to a list of solid shapes. */
  rocksNear(point, found) {
    const { items, patches } = this.kinds.rock;
    for (const i of plantsNear(patches, point, 4)) {
      const solid = items[i]?.solid;
      if (solid && solid.position.distanceTo(point) < 4) found.push(solid);
    }
    return found;
  }
  // tree trunks
  solid(point, radius, push) {
    for (const kind of ["tree", "pine", "palm"])
      for (const item of this.kinds[kind].items)
        if (
          item &&
          Math.abs(item[0] - point.x) < 1 &&
          Math.abs(item[2] - point.z) < 1 &&
          point.y > item[1] - 0.4 &&
          point.y < item[1] + 3
        )
          push(item[0], item[2], 0.32 + radius);
  }
}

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
