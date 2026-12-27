// The island: its shape, digging into it, and finding the ground.
import * as THREE from "three";
import { Vector3 } from "three";
import { makeNoise, clamp, lerp, smoothstep } from "../maths.js";
import { groundMaterial, islandMap } from "./ground-material.js";
import { buildGroundMesh } from "./ground-mesh.js";

export const WORLD_SIZE = 192,
  HALF_WORLD = WORLD_SIZE / 2,
  WORLD_BOTTOM = -56,
  CELL_SIZE = 0.5; // world size in metres, density cell size
const GRID_WIDTH = WORLD_SIZE / CELL_SIZE,
  GRID_HEIGHT = 168,
  CHUNK_CELLS = 24,
  CHUNKS_HIGH = 7,
  CHUNKS_WIDE = GRID_WIDTH / CHUNK_CELLS; // grid cells, cells per chunk, chunk counts
export const SITES = {
  forge: new Vector3(-13, 0, -7),
  shop: new Vector3(12, 0, -9),
  pad: new Vector3(3, 0, 32),
  spawn: new Vector3(0, 0, 9),
};
export const TOWN_HEIGHT = 6,
  BEDROCK = -52,
  DENSITY_SCALE = 32;

const GRID = { wide: GRID_WIDTH, high: GRID_HEIGHT, chunk: CHUNK_CELLS };
const gridToWorld = (point) =>
  point.set(
    point.x * CELL_SIZE - HALF_WORLD,
    point.y * CELL_SIZE + WORLD_BOTTOM,
    point.z * CELL_SIZE - HALF_WORLD,
  );

export class Terrain {
  constructor(scene, planet) {
    this.scene = scene;
    this.planet = planet;
    this.noise = makeNoise(planet.seed);
    this.heights = new Float32Array((WORLD_SIZE + 1) * (WORLD_SIZE + 1));
    this.path = new Float32Array((WORLD_SIZE + 1) * (WORLD_SIZE + 1));
    this.densities = new Int8Array(
      (GRID_WIDTH + 1) * (GRID_WIDTH + 1) * (GRID_HEIGHT + 1),
    );
    this.chunks = new Map();
    this.dirty = new Set();
    this.version = 0; // goes up whenever the shape on screen changes
    this.edits = [];
    this.buildHeights();
    this.buildDensity();
    this.map = islandMap(this.heights, this.path, WORLD_SIZE + 1);
    this.material = groundMaterial(this.map, planet.layers);
  }
  heightIndex(x, z) {
    return (z + HALF_WORLD) * (WORLD_SIZE + 1) + (x + HALF_WORLD);
  }
  densityIndex(i, j, k) {
    return (j * (GRID_WIDTH + 1) + k) * (GRID_WIDTH + 1) + i;
  }

  buildHeights() {
    if (this.planet.empty) return this.buildFlatHeights();
    const { layeredNoise } = this.noise,
      sites = SITES;
    const distanceToPath = (x, z, start, end) => {
      const dx = end.x - start.x,
        dz = end.z - start.z,
        along = clamp(
          ((x - start.x) * dx + (z - start.z) * dz) / (dx * dx + dz * dz),
          0,
          1,
        );
      return Math.hypot(x - start.x - dx * along, z - start.z - dz * along);
    };
    const townCentre = new Vector3(0, 0, 0);
    for (let z = -HALF_WORLD; z <= HALF_WORLD; z++)
      for (let x = -HALF_WORLD; x <= HALF_WORLD; x++) {
        const fromCentre = Math.hypot(x, z),
          angle = Math.atan2(z, x),
          coastDistance =
            76 +
            layeredNoise(
              Math.cos(angle) * 1.6 + 5,
              Math.sin(angle) * 1.6 + 5,
              3,
            ) *
              22;
        const land =
          1 - smoothstep(coastDistance - 26, coastDistance + 6, fromCentre);
        let height =
          -7 + land * (12.5 + layeredNoise(x / 38 + 9, z / 38 + 3) * 9);
        const mountain =
          smoothstep(34, 62, fromCentre) *
          smoothstep(0.02, 0.3, layeredNoise(x / 52 - 4, z / 52 + 20, 3)) *
          land;
        height += mountain * (13 + layeredNoise(x / 11, z / 11, 3) * 5);
        if (height > 0 && height < 1.6) height = height * 0.75; // wide beaches
        const flat = Math.max(
          1 - smoothstep(19, 30, Math.hypot(x, (z + 1) * 1.05)),
          1 - smoothstep(10, 17, Math.hypot(x - sites.pad.x, z - sites.pad.z)),
        );
        height = lerp(height, TOWN_HEIGHT, flat);
        const index = this.heightIndex(x, z);
        this.heights[index] = height;
        const wobble = layeredNoise(x / 5, z / 5, 2) * 0.9;
        const pathDistance = Math.min(
          distanceToPath(x, z, townCentre, sites.forge),
          distanceToPath(x, z, townCentre, sites.shop),
          distanceToPath(x, z, townCentre, sites.pad),
          Math.hypot(x, z) - 2.5,
          Math.hypot(x - sites.pad.x, z - sites.pad.z) - 7,
        );
        this.path[index] = 1 - smoothstep(0.9, 2.5, pathDistance + wobble);
      }
  }
  buildFlatHeights() {
    for (let z = -HALF_WORLD; z <= HALF_WORLD; z++)
      for (let x = -HALF_WORLD; x <= HALF_WORLD; x++)
        this.heights[this.heightIndex(x, z)] = lerp(
          TOWN_HEIGHT,
          -7,
          smoothstep(80, 94, Math.hypot(x, z)),
        );
  }
  height(x, z) {
    // original ground height, before any digging
    const gridX = clamp(x + HALF_WORLD, 0, WORLD_SIZE - 0.001),
      gridZ = clamp(z + HALF_WORLD, 0, WORLD_SIZE - 0.001),
      cellX = gridX | 0,
      cellZ = gridZ | 0,
      blendX = gridX - cellX,
      blendZ = gridZ - cellZ,
      rowLength = WORLD_SIZE + 1,
      heights = this.heights;
    return lerp(
      lerp(
        heights[cellZ * rowLength + cellX],
        heights[cellZ * rowLength + cellX + 1],
        blendX,
      ),
      lerp(
        heights[(cellZ + 1) * rowLength + cellX],
        heights[(cellZ + 1) * rowLength + cellX + 1],
        blendX,
      ),
      blendZ,
    );
  }
  isProtected(x, z) {
    return (
      Math.hypot(x, z + 3) < 21 ||
      Math.hypot(x - SITES.pad.x, z - SITES.pad.z) < 11.5
    );
  }

  buildDensity() {
    const { noise3D } = this.noise,
      hasCaves = !this.planet.empty,
      densities = this.densities,
      rowLength = GRID_WIDTH + 1;
    for (let cellZ = 0; cellZ <= GRID_WIDTH; cellZ++)
      for (let cellX = 0; cellX <= GRID_WIDTH; cellX++) {
        const x = cellX * CELL_SIZE - HALF_WORLD,
          z = cellZ * CELL_SIZE - HALF_WORLD,
          surface = this.height(x, z);
        let index = cellZ * rowLength + cellX;
        for (
          let cellY = 0;
          cellY <= GRID_HEIGHT;
          cellY++, index += rowLength * rowLength
        ) {
          const y = cellY * CELL_SIZE + WORLD_BOTTOM,
            depth = surface - y;
          let solidness = depth;
          if (hasCaves && depth > 5 && depth < 60 && surface > 1.5) {
            // caves
            const tunnelNoise = noise3D(x / 13, y / 9, z / 13);
            if (tunnelNoise < 0.5 && tunnelNoise > -0.5) {
              const caveSize =
                0.19 -
                Math.hypot(
                  tunnelNoise,
                  noise3D(x / 13 + 40, y / 9 + 9, z / 13 + 71),
                );
              if (caveSize > -0.3)
                solidness = Math.min(
                  solidness,
                  -caveSize * 16 + smoothstep(12, 5, depth) * 6,
                );
            }
          }
          densities[index] = clamp(
            Math.round(solidness * DENSITY_SCALE),
            -127,
            127,
          );
        }
      }
  }
  density(x, y, z) {
    // positive inside the ground, roughly in metres
    const gridX = clamp((x + HALF_WORLD) / CELL_SIZE, 0, GRID_WIDTH - 0.001),
      gridY = (y - WORLD_BOTTOM) / CELL_SIZE,
      gridZ = clamp((z + HALF_WORLD) / CELL_SIZE, 0, GRID_WIDTH - 0.001);
    if (gridY >= GRID_HEIGHT - 0.001) return this.height(x, z) - y;
    if (gridY <= 0) return 4;
    const cellX = gridX | 0,
      cellY = gridY | 0,
      cellZ = gridZ | 0,
      blendX = gridX - cellX,
      blendY = gridY - cellY,
      blendZ = gridZ - cellZ,
      densities = this.densities,
      rowLength = GRID_WIDTH + 1,
      index = this.densityIndex(cellX, cellY, cellZ),
      layerLength = rowLength * rowLength;
    return (
      lerp(
        lerp(
          lerp(densities[index], densities[index + 1], blendX),
          lerp(
            densities[index + rowLength],
            densities[index + rowLength + 1],
            blendX,
          ),
          blendZ,
        ),
        lerp(
          lerp(
            densities[index + layerLength],
            densities[index + layerLength + 1],
            blendX,
          ),
          lerp(
            densities[index + layerLength + rowLength],
            densities[index + layerLength + rowLength + 1],
            blendX,
          ),
          blendZ,
        ),
        blendY,
      ) / DENSITY_SCALE
    );
  }
  normal(x, y, z, out = new Vector3()) {
    const step = 0.5;
    out.set(
      this.density(x - step, y, z) - this.density(x + step, y, z),
      this.density(x, y - step, z) - this.density(x, y + step, z),
      this.density(x, y, z - step) - this.density(x, y, z + step),
    );
    const length = out.length();
    return length > 1e-5 ? out.divideScalar(length) : out.set(0, 1, 0);
  }
  layerAt(point) {
    const depth = this.height(point.x, point.z) - point.y;
    return this.planet.layers.find((layer) => depth < layer.to);
  }
  canDig(point) {
    return (
      point.y > BEDROCK + 1 &&
      this.height(point.x, point.z) > 0.6 &&
      Math.abs(point.x) < HALF_WORLD - 4 &&
      Math.abs(point.z) < HALF_WORLD - 4 &&
      !(
        this.isProtected(point.x, point.z) &&
        this.height(point.x, point.z) - point.y < 16
      )
    );
  }

  carve(x, y, z, radius, record = true) {
    let removed = 0;
    const densities = this.densities,
      reach = radius + 1,
      firstCell = (centre, origin) =>
        Math.max(0, Math.floor((centre - origin - reach) / CELL_SIZE)),
      lastCell = (centre, origin, limit) =>
        Math.min(limit, Math.ceil((centre - origin + reach) / CELL_SIZE));
    const minX = firstCell(x, -HALF_WORLD),
      maxX = lastCell(x, -HALF_WORLD, GRID_WIDTH),
      minY = Math.max(8, firstCell(y, WORLD_BOTTOM)),
      maxY = lastCell(y, WORLD_BOTTOM, GRID_HEIGHT),
      minZ = firstCell(z, -HALF_WORLD),
      maxZ = lastCell(z, -HALF_WORLD, GRID_WIDTH);
    // the cells that really changed, so untouched chunks are left alone
    const from = [Infinity, Infinity, Infinity],
      to = [-Infinity, -Infinity, -Infinity],
      changed = (cellX, cellY, cellZ) => {
        from[0] = Math.min(from[0], cellX);
        from[1] = Math.min(from[1], cellY);
        from[2] = Math.min(from[2], cellZ);
        to[0] = Math.max(to[0], cellX);
        to[1] = Math.max(to[1], cellY);
        to[2] = Math.max(to[2], cellZ);
      };
    for (let cellY = minY; cellY <= maxY; cellY++)
      for (let cellZ = minZ; cellZ <= maxZ; cellZ++)
        for (let cellX = minX; cellX <= maxX; cellX++) {
          const carved =
              (Math.hypot(
                cellX * CELL_SIZE - HALF_WORLD - x,
                cellY * CELL_SIZE + WORLD_BOTTOM - y,
                cellZ * CELL_SIZE - HALF_WORLD - z,
              ) -
                radius) *
              DENSITY_SCALE,
            index = this.densityIndex(cellX, cellY, cellZ);
          if (carved < densities[index]) {
            if (densities[index] > 0 && carved <= 0) removed++;
            densities[index] = Math.max(-127, Math.round(carved));
            changed(cellX, cellY, cellZ);
          } else if (
            densities[index] > 0 &&
            densities[index] < 5 &&
            carved < 14
          ) {
            densities[index] = -2; // sweep away paper-thin leftovers
            changed(cellX, cellY, cellZ);
          }
        }
    if (record) {
      this.edits.push(
        Math.round(x * 10),
        Math.round(y * 10),
        Math.round(z * 10),
        Math.round(radius * 10),
      );
      const chunkOf = (cell) => Math.floor(cell / CHUNK_CELLS);
      for (
        let chunkX = chunkOf(from[0] - 2);
        chunkX <= chunkOf(to[0] + 1);
        chunkX++
      )
        for (
          let chunkY = chunkOf(from[1] - 2);
          chunkY <= chunkOf(to[1] + 1);
          chunkY++
        )
          for (
            let chunkZ = chunkOf(from[2] - 2);
            chunkZ <= chunkOf(to[2] + 1);
            chunkZ++
          )
            if (
              chunkX >= 0 &&
              chunkY >= 0 &&
              chunkZ >= 0 &&
              chunkX < CHUNKS_WIDE &&
              chunkY < CHUNKS_HIGH &&
              chunkZ < CHUNKS_WIDE
            )
              this.dirty.add(chunkX + "," + chunkY + "," + chunkZ);
    }
    return removed;
  }
  flush(limit = 99) {
    for (const key of this.dirty) {
      if (limit-- <= 0) break;
      this.dirty.delete(key);
      this.meshChunk(...key.split(",").map(Number));
    }
  }
  cull(viewer, flying) {
    // skip caves nobody can see, and leave their walls out of the shadow pass
    const deep = !flying && this.height(viewer.x, viewer.z) - viewer.y > 2;
    if (deep !== this.deep) this.version++;
    this.deep = deep;
    for (const mesh of this.chunks.values()) {
      const info = mesh.userData,
        distance = info.centre.distanceTo(viewer);
      mesh.visible = deep
        ? distance < 62
        : info.shallow < 3 || (!flying && distance < 26);
      mesh.castShadow = info.shallow < 3 || (deep && distance < 30);
    }
  }
  allChunks() {
    const list = [];
    for (let chunkX = 0; chunkX < CHUNKS_WIDE; chunkX++)
      for (let chunkZ = 0; chunkZ < CHUNKS_WIDE; chunkZ++)
        for (let chunkY = 0; chunkY < CHUNKS_HIGH; chunkY++)
          list.push([chunkX, chunkY, chunkZ]);
    return list;
  }

  meshChunk(chunkX, chunkY, chunkZ) {
    this.version++;
    const key = chunkX + "," + chunkY + "," + chunkZ,
      start = {
        x: chunkX * CHUNK_CELLS,
        y: chunkY * CHUNK_CELLS,
        z: chunkZ * CHUNK_CELLS,
      },
      geometry = buildGroundMesh(this, GRID, start, gridToWorld);
    let mesh = this.chunks.get(key);
    mesh?.geometry.dispose();
    if (!geometry) {
      if (mesh) this.scene.remove(mesh);
      this.chunks.delete(key);
      return;
    }
    if (mesh) mesh.geometry = geometry;
    else {
      mesh = new THREE.Mesh(geometry, this.material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      const half = CHUNK_CELLS / 2;
      mesh.userData.centre = gridToWorld(
        new Vector3(start.x + half, start.y + half, start.z + half),
      );
      this.scene.add(mesh);
      this.chunks.set(key, mesh);
    }
    // how close it comes to the original ground, to tell caves from the surface
    let shallow = 99;
    for (const depth of geometry.attributes.depth.array)
      if (depth < shallow) shallow = depth;
    mesh.userData.shallow = shallow;
  }

  raycast(origin, direction, maxDistance) {
    // march, then refine
    let distance = 0,
      point = new Vector3();
    for (; distance < maxDistance; distance += 0.12) {
      point.copy(origin).addScaledVector(direction, distance);
      if (this.density(point.x, point.y, point.z) > 0) {
        for (let i = 0; i < 5; i++) {
          distance -=
            (0.12 / (2 << i)) *
            (this.density(point.x, point.y, point.z) > 0 ? 1 : -1);
          point.copy(origin).addScaledVector(direction, distance);
        }
        return { distance, point };
      }
    }
    return null;
  }
  save() {
    return btoa(
      String.fromCharCode(...new Uint8Array(0)) +
        Array.from(new Uint8Array(new Int16Array(this.edits).buffer), (byte) =>
          String.fromCharCode(byte),
        ).join(""),
    );
  }
  load(saved) {
    try {
      const bytes = Uint8Array.from(atob(saved), (character) =>
        character.charCodeAt(0),
      );
      this.edits = Array.from(new Int16Array(bytes.buffer));
      const edits = this.edits;
      for (let i = 0; i + 3 < edits.length; i += 4)
        this.carve(
          edits[i] / 10,
          edits[i + 1] / 10,
          edits[i + 2] / 10,
          edits[i + 3] / 10,
          false,
        );
    } catch {
      this.edits = [];
    }
  }
}
