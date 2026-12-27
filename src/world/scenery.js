// Plants, rocks and clouds.
import * as THREE from "three";
import { Vector3 } from "three";
import {
  toonMaterial,
  TOON_MATERIAL,
  inkMaterial,
  INK_MATERIAL,
} from "../graphics/materials.js";
import { LEAF_TEXTURE } from "../graphics/surfaces.js";
import { seededRandom } from "../maths.js";
import { rockLumps, scenery } from "../models/plants-and-rocks.js";
import { SolidModel, Lump } from "./solid-shapes.js";
import { PLANT_KINDS } from "./plant-kinds.js";
import { SITES } from "./terrain.js";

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
/** One plant on its own, for looking at. */
export function plantModel(name) {
  const geometry = scenery[name](1),
    hasLeaves = Boolean(geometry.attributes.uv),
    mesh = new THREE.Mesh(geometry, hasLeaves ? LEAFY_MATERIAL : TOON_MATERIAL);
  if (hasLeaves) mesh.customDepthMaterial = LEAFY_SHADOW;
  mesh.castShadow = mesh.receiveShadow = true;
  if (PLANT_KINDS[name]?.outlined)
    mesh.add(new THREE.Mesh(geometry, INK_MATERIAL));
  return mesh;
}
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

const UP = new Vector3(0, 1, 0);

/** Tries random places until enough plants have found one they like. */
function growPlants(terrain, { count, size, lean, grows }, random) {
  const items = [],
    normal = new Vector3(),
    tilt = new THREE.Quaternion(),
    turn = new THREE.Quaternion(),
    scale = new Vector3();
  for (let i = 0; items.length < count && i < count * 40; i++) {
    const x = (random() * 2 - 1) * 88,
      z = (random() * 2 - 1) * 88,
      place = describePlace(terrain, x, z);
    if (!isFreePlace(terrain, place) || !grows(place)) continue;
    terrain.normal(x, place.height, z, normal);
    tilt.setFromUnitVectors(UP, normal.lerp(UP, 1 - lean).normalize());
    turn.setFromAxisAngle(UP, random() * 6.28);
    const item = [x, place.height, z];
    item.matrix = new THREE.Matrix4().compose(
      new Vector3(x, place.height - 0.06, z),
      tilt.multiply(turn),
      scale.setScalar(size[0] + random() * (size[1] - size[0])),
    );
    // every plant is a slightly different shade, and some have dried out
    const dryness = random();
    item.tint = new THREE.Color().setScalar(0.8 + random() * 0.4);
    if (dryness > 0.72) item.tint.multiply(DRY);
    items.push(item);
  }
  return items;
}
function describePlace(terrain, x, z) {
  const height = terrain.height(x, z);
  return {
    x,
    z,
    height,
    fromTown: Math.hypot(x, z + 3),
    fromPad: Math.hypot(x - SITES.pad.x, z - SITES.pad.z),
    // only worked out when a plant asks for it
    get forest() {
      return terrain.noise.layeredNoise(x / 24 + 50, z / 24, 2);
    },
    get flatness() {
      return terrain.normal(x, height, z).y;
    },
  };
}
/** On land, and not in a building or on a path. */
function isFreePlace(terrain, { x, z, height, fromPad }) {
  const from = (site) => Math.hypot(x - site.x, z - site.z),
    path = terrain.path[terrain.heightIndex(Math.round(x), Math.round(z))];
  return (
    height > 0.9 &&
    from(SITES.forge) >= 5.6 &&
    from(SITES.shop) >= 6.2 &&
    fromPad >= 6.2 &&
    path <= 0.15
  );
}

export class Scenery {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.kinds = {};
    this.version = 0; // goes up whenever a plant is removed
    const random = seededRandom(99);
    for (const name in PLANT_KINDS) {
      const kind = PLANT_KINDS[name],
        items = terrain.planet.empty ? [] : growPlants(terrain, kind, random);
      this.kinds[name] = {
        items,
        detailRange: kind.detailRange,
        drawRange: kind.drawRange,
        ...packPlants(items),
        lods: this.makeMeshes(scene, name, kind, items.length),
      };
    }
    this.makeRocksSolid();
    this.makeClouds(scene, random);
  }
  // Near plants use a detailed model and distant ones a lighter model. Small ones have just one.
  makeMeshes(scene, name, { detailRange, drawRange, outlined }, count) {
    return (detailRange ? [1, 0.5] : [1]).map((detail) => {
      const geometry = scenery[name](detail),
        hasLeaves = Boolean(geometry.attributes.uv),
        mesh = new THREE.InstancedMesh(
          geometry,
          hasLeaves ? LEAFY_MATERIAL : TOON_MATERIAL,
          count,
        );
      if (hasLeaves) mesh.customDepthMaterial = LEAFY_SHADOW;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(
        new Float32Array(count * 3),
        3,
      ).setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = drawRange > 100;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      if (!outlined) return [mesh, null];
      const outline = new THREE.InstancedMesh(geometry, INK_MATERIAL, count);
      outline.instanceMatrix = mesh.instanceMatrix;
      outline.frustumCulled = false;
      scene.add(outline);
      return [mesh, outline];
    });
  }
  makeRocksSolid() {
    const { items: rocks, matrices } = this.kinds.rock,
      lumps = rockLumps().map(
        ({ geometry, centre }) => new Lump(geometry, centre),
      );
    for (const rock of rocks)
      rock.solid = new SolidModel(
        lumps,
        new THREE.Matrix4().fromArray(matrices, rock.slot * 16),
      );
  }
  makeClouds(scene, random) {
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
    this.matrix = new THREE.Matrix4();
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
