// The island: a diggable density field meshed with surface nets, so the ground stays smooth.
import * as THREE from "three";
import { PLANETS, ITEMS } from "./data.js";
import {
  boulder,
  shard,
  Vector3,
  sharedUniforms,
  toonMaterial,
  makeNoise,
  seededRandom,
  clamp,
  lerp,
  smoothstep,
  addSmoothNormals,
  inkMaterial,
  ball,
  Kit,
  addNoiseUniforms,
} from "./toon.js";
import { SolidBall } from "./solid.js";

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
const TOWN_HEIGHT = 6,
  BEDROCK = -52,
  DENSITY_SCALE = 32;

// Which vertex each cell of a chunk got. Shared, because one is needed for every chunk that is rebuilt.
const VERTEX_AT = new Int32Array((CHUNK_CELLS + 1) ** 3);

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
    this.buildMaterial();
  }
  heightIndex(x, z) {
    return (z + HALF_WORLD) * (WORLD_SIZE + 1) + (x + HALF_WORLD);
  }
  densityIndex(i, j, k) {
    return (j * (GRID_WIDTH + 1) + k) * (GRID_WIDTH + 1) + i;
  }

  buildHeights() {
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
          if (depth > 5 && depth < 60 && surface > 1.5) {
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
    const densities = this.densities,
      rowLength = GRID_WIDTH + 1,
      layerLength = rowLength * rowLength,
      size = CHUNK_CELLS + 1,
      key = chunkX + "," + chunkY + "," + chunkZ,
      startX = chunkX * CHUNK_CELLS,
      startY = chunkY * CHUNK_CELLS,
      startZ = chunkZ * CHUNK_CELLS;
    const vertexAt = VERTEX_AT.fill(-1),
      positions = [],
      normals = [],
      depths = [],
      indices = [],
      normal = new Vector3();
    const cornerOffsets = [
        0,
        1,
        rowLength,
        rowLength + 1,
        layerLength,
        layerLength + 1,
        layerLength + rowLength,
        layerLength + rowLength + 1,
      ], // corner bits: x=1, z=2, y=4
      cornerDensity = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let j = 0; j < size; j++)
      for (let k = 0; k < size; k++) {
        let solidCorners = -1; // unknown at the start of each row
        for (let i = 0; i < size; i++) {
          const gridX = startX + i - 1,
            gridY = startY + j - 1,
            gridZ = startZ + k - 1;
          if (
            gridX < 0 ||
            gridY < 0 ||
            gridZ < 0 ||
            gridX >= GRID_WIDTH ||
            gridY >= GRID_HEIGHT ||
            gridZ >= GRID_WIDTH
          )
            continue;
          const index = (gridY * rowLength + gridZ) * rowLength + gridX;
          // the left side of this cell is the right side of the one before
          if (solidCorners < 0) {
            solidCorners = 0;
            for (let corner = 0; corner < 8; corner += 2)
              if (densities[index + cornerOffsets[corner]] > 0)
                solidCorners |= 1 << corner;
          } else solidCorners = (solidCorners >> 1) & 0b01010101;
          if (densities[index + 1] > 0) solidCorners |= 2;
          if (densities[index + rowLength + 1] > 0) solidCorners |= 8;
          if (densities[index + layerLength + 1] > 0) solidCorners |= 32;
          if (densities[index + layerLength + rowLength + 1] > 0)
            solidCorners |= 128;
          if (solidCorners === 0 || solidCorners === 255) continue;
          for (let corner = 0; corner < 8; corner++)
            cornerDensity[corner] = densities[index + cornerOffsets[corner]];
          let sumX = 0,
            sumY = 0,
            sumZ = 0,
            crossings = 0;
          for (let corner = 0; corner < 8; corner++)
            for (let bit = 1; bit < 8; bit <<= 1) {
              if (corner & bit) continue;
              const neighbour = corner | bit;
              if (
                ((solidCorners >> corner) & 1) ===
                ((solidCorners >> neighbour) & 1)
              )
                continue;
              const density = cornerDensity[corner],
                crossing = density / (density - cornerDensity[neighbour]);
              sumX += (corner & 1) + (bit === 1 ? crossing : 0);
              sumZ += ((corner >> 1) & 1) + (bit === 2 ? crossing : 0);
              sumY += (corner >> 2) + (bit === 4 ? crossing : 0);
              crossings++;
            }
          const x = (gridX + sumX / crossings) * CELL_SIZE - HALF_WORLD,
            y = (gridY + sumY / crossings) * CELL_SIZE + WORLD_BOTTOM,
            z = (gridZ + sumZ / crossings) * CELL_SIZE - HALF_WORLD;
          vertexAt[(j * size + k) * size + i] = positions.length / 3;
          positions.push(x, y, z);
          this.normal(x, y, z, normal);
          normals.push(normal.x, normal.y, normal.z);
          depths.push(this.height(x, z) - y);
        }
      }
    const vertex = (i, j, k) => vertexAt[(j * size + k) * size + i];
    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      flip ? indices.push(a, c, b, a, d, c) : indices.push(a, b, c, a, c, d);
    };
    let shallow = 99;
    for (const depth of depths) if (depth < shallow) shallow = depth;
    for (let j = 1; j < size; j++)
      for (let k = 1; k < size; k++)
        for (let i = 1; i < size; i++) {
          if (vertex(i, j, k) < 0) continue; // all ground or all air
          const index =
              ((startY + j - 1) * rowLength + startZ + k - 1) * rowLength +
              startX +
              i -
              1,
            solid = densities[index] > 0;
          if (solid !== densities[index + 1] > 0)
            quad(
              vertex(i, j - 1, k - 1),
              vertex(i, j, k - 1),
              vertex(i, j, k),
              vertex(i, j - 1, k),
              !solid,
            );
          if (solid !== densities[index + layerLength] > 0)
            quad(
              vertex(i - 1, j, k - 1),
              vertex(i - 1, j, k),
              vertex(i, j, k),
              vertex(i, j, k - 1),
              !solid,
            );
          if (solid !== densities[index + rowLength] > 0)
            quad(
              vertex(i - 1, j - 1, k),
              vertex(i, j - 1, k),
              vertex(i, j, k),
              vertex(i - 1, j, k),
              !solid,
            );
        }
    let mesh = this.chunks.get(key);
    if (!indices.length) {
      if (mesh) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.chunks.delete(key);
      }
      return;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(normals, 3),
    );
    geometry.setAttribute("dep", new THREE.Float32BufferAttribute(depths, 1));
    geometry.setIndex(indices);
    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    } else {
      mesh = new THREE.Mesh(geometry, this.material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.userData.centre = new Vector3(
        (chunkX + 0.5) * CHUNK_CELLS * CELL_SIZE - HALF_WORLD,
        (chunkY + 0.5) * CHUNK_CELLS * CELL_SIZE + WORLD_BOTTOM,
        (chunkZ + 0.5) * CHUNK_CELLS * CELL_SIZE - HALF_WORLD,
      );
      this.scene.add(mesh);
      this.chunks.set(key, mesh);
    }
    mesh.userData.shallow = shallow;
  }

  buildMaterial() {
    const size = WORLD_SIZE + 1,
      mapData = new Float32Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      mapData[i * 4] = this.heights[i];
      mapData[i * 4 + 1] = this.path[i];
      mapData[i * 4 + 3] = 1;
    }
    const halfFloats = new Uint16Array(mapData.length);
    for (let i = 0; i < mapData.length; i++)
      halfFloats[i] = THREE.DataUtils.toHalfFloat(mapData[i]);
    const texture = (this.map = new THREE.DataTexture(
      halfFloats,
      size,
      size,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    ));
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    const layerColors = this.planet.layers.map(
      (layer) => new THREE.Color(layer.color),
    );
    this.material = toonMaterial({ color: 0xffffff }, (shader) => {
      Object.assign(addNoiseUniforms(shader.uniforms), {
        uMap: { value: texture },
        L0: { value: layerColors[0] },
        L1: { value: layerColors[1] },
        L2: { value: layerColors[2] },
        L3: { value: layerColors[3] },
      });
      shader.vertexShader =
        "attribute float dep; varying float vDep; varying vec3 vW, vNW;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n vDep = dep; vW = position; vNW = normal;",
        );
      shader.fragmentShader =
        "#define TERRAIN\nuniform sampler2D uMap; uniform vec3 L0, L1, L2, L3; varying float vDep; varying vec3 vW, vNW;\n" +
        NOISE_GLSL +
        shader.fragmentShader
          .replace("void main() {", GROUND_GLSL + "void main() {")
          .replace(
            "#include <color_fragment>",
            `
          vec3 wn = normalize(vNW); vec3 aw = pow(abs(wn), vec3(4.)); aw /= aw.x + aw.y + aw.z;
          vec2 uvA = abs(wn.y) > .6 ? vW.xz : (abs(wn.x) > abs(wn.z) ? vW.zy : vW.xy);
          float big = n3(vW * .35), mid = n3(vW * 1.1 + 7.);
          float wob = big * .9 + mid * .35, dd = vDep + wob;
          vec4 hm = texture2D(uMap, (vW.xz + ${HALF_WORLD.toFixed(1)} + .5) / ${size.toFixed(1)});
          // strata with an inked line between them
          vec3 c = L0; vec3 ink = L0 * .55; float edge = 9.;
          c = mix(c, L1, smoothstep(4.96, 5.04, dd)); c = mix(c, L2, smoothstep(17.96, 18.04, dd)); c = mix(c, L3, smoothstep(31.96, 32.04, dd));
          float ln = min(min(abs(dd - 5.), abs(dd - 18.)), abs(dd - 32.));
          // darker patches
          float blot = smoothstep(.12, .17, n3(vW * .9 + 31.)); c *= 1. - .1 * blot;
          c = mix(c, c * .62, smoothstep(.13, .09, ln) * step(1.5, vDep));
          float glow = step(32., dd) * (1. - smoothstep(.16, .22, pebbles(vW * 1.4 + 5.).g));
          // grass, sand and paths on top
          float top = smoothstep(.62, .42, vDep + mid * .3 + (1. - wn.y) * .85) * step(.25, wn.y);
          float drip = smoothstep(.55 + mid * .7, .48 + mid * .7, vDep + .1);
          float g = max(top, drip * step(-.1, wn.y));
          vec3 grass = mix(vec3(.13,.47,.10), vec3(.22,.60,.11), smoothstep(-.05, .02, n3(vec3(vW.xz * .09, 3.)) + mid * .12));
          grass = mix(grass, vec3(.33,.70,.13), smoothstep(.2, .24, n3(vec3(vW.xz * .28, 9.))));
          float tuft = smoothstep(.16, .12, abs(fract(vW.x * .9 + n3(vec3(vW.xz * .6, 1.)) * 1.5) - .5)) * smoothstep(.25, .3, n3(vec3(vW.xz * 1.7, 4.)));
          grass *= 1. - .16 * tuft;
          vec3 sand = mix(vec3(.93,.75,.42), vec3(1.,.84,.52), smoothstep(-.02, .02, big + .3 * mid));
          float beach = smoothstep(1.75, 1.6, hm.r + wob * .5);
          float rocky = smoothstep(14.4, 14.6, hm.r + wob * 1.5);
          vec3 topc = mix(grass, sand, beach); topc = mix(topc, L1 * 1.12, rocky);
          float pth = smoothstep(.48, .52, hm.g + mid * .12); float prim = smoothstep(.36, .4, hm.g + mid * .12) - pth;
          vec3 pathc = mix(vec3(.80,.58,.34), vec3(.72,.49,.28), blot);
          topc = mix(topc, pathc, pth); topc = mix(topc, vec3(.55,.36,.2), prim * .8);
          c = mix(c, topc, g); c = mix(c, c * .62, (smoothstep(.0,.3,g) - smoothstep(.3,.9,g)) * .6);
          diffuseColor.rgb = groundSurface(c, g * (1. - beach) * (1. - rocky) * (1. - pth) * (1. - prim), max(smoothstep(.8, 2.2, vDep), g * rocky), g * beach);`,
          )
          .replace(
            "#include <opaque_fragment>",
            `
          outgoingLight *= 1.; outgoingLight += vec3(.25, .95, .85) * glow * (.75 + .25 * sin(uTime * 2. + vW.x + vW.z)) * (1. - g);
          #include <opaque_fragment>`,
          )
          .replace("irradiance *= 1.0 - .72 * uCave;", "")
          .replace(
            "#include <lights_fragment_end>",
            "irradiance *= mix(1., .24, smoothstep(1.5, 9., vDep));\n#include <lights_fragment_end>",
          );
    });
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

export const NOISE_GLSL = `
precision highp sampler3D;
uniform sampler3D uNoise, uCells;
float n3(vec3 p){ vec3 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return texture(uNoise, (i + f + .5) / 32.).r - .5; }
vec3 pebbles(vec3 p){ vec3 c = texture(uCells, p / 16.).rgb; return vec3(sqrt(c.rg * .5), c.b); }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec3 cells(vec3 p){ vec3 b = floor(p), f = fract(p); vec3 r = vec3(9.);
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z), o = h33(b+g); float d = length(g + .2 + o*.6 - f); if(d < r.x) r = vec3(d, r.x, o.x); }
  return r; }
`;

// Lays photos of grass, gravel and cliffs over the painted ground colours.
const GROUND_GLSL = `
vec3 groundSurface(vec3 color, float grassy, float rocky, float sandy) {
  vec3 result = vec3(0.);
  vec4 grit = photo(STONE, .21);
  if (grassy > .01) {
    vec4 blades = photo(GRASS, .34), leaves = photo(LEAVES, .13), patches = photo(LEAVES, .035);
    vec3 grass = wear(mix(color, vec3(.17, .27, .045) * (.5 + 1.6 * brightness(color)), .8), blades, .55, 1.25);
    grass = wear(grass, leaves, .7, 1.);
    grass = mix(grass, grass * vec3(1.75, 1.12, .75), smoothstep(.40, .56, patches.r) * .75);
    grass *= .72 + .5 * photo(STONE, vDetail + 5., .021, vec3(1.)).g;
    result += grass * grassy; bumpHeight += blades.g * grassy; inkLines += blades.a * .5 * grassy;
  }
  float bare = 1. - grassy, rock = rocky * bare, soil = bare - rock;
  if (soil > .01) {
    vec4 gravel = photo(GRAVEL, .30);
    vec3 dirt = mix(color, vec3(.44, .27, .135) * (.45 + brightness(color)), .62 * (1. - sandy * .8));
    dirt = wear(wear(dirt, gravel, .5, .75 - .5 * sandy), grit, .4, 1.3 - .9 * sandy);
    result += dirt * soil; bumpHeight += (gravel.g * .6 + grit.g * 1.4) * soil; inkLines += max(grit.a * .95, gravel.a * .45) * soil * (1. - sandy * .8);
  }
  if (rock > .01) {
    vec4 cracks = photo(CLIFF, vDetail, .17, vec3(1., 1.25, 1.));
    vec3 cliff = wear(color * vec3(.95, .86, .80), cracks, .12, 1.) * (.7 + .7 * grit.g);
    result += cliff * rock; bumpHeight += (cracks.g * 1.8 + grit.g * .5) * rock; inkLines += max(grit.a * .8, cracks.a * 1.1) * rock;
  }
  return result;
}
`;

// ---- Ore: rough lumps in veins. Only the ones near the player are drawn. ----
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
      let veinsMade = 0;
      for (
        let tries = 0;
        veinsMade < item.veins && tries < item.veins * 60;
        tries++
      ) {
        const onSurface = veinsMade < item.veins * (item.surface || 0),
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
          this.list.push({
            id: this.list.length,
            type,
            pos: new Vector3(lumpX, lumpY, lumpZ),
            hp: item.hp,
            size: 0.8 + random() * 0.45,
            rotation: random() * 6.28,
            onSurface,
          });
        }
        veinsMade++;
      }
    }
    for (const ore of this.list) {
      const key = this.key(ore.pos);
      (this.grid.get(key) || this.grid.set(key, []).get(key)).push(ore);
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
        vertexShader:
          "attribute vec3 color; varying vec3 vC; varying float vA; uniform float uTime; void main(){ vC = color; vec4 m = modelViewMatrix*vec4(position,1.); vA = .5+.5*sin(uTime*3.+position.x*2.+position.z*3.); gl_PointSize = clamp((18.+10.*vA)*8./-m.z, 9., 34.); gl_Position = projectionMatrix*m; }",
        fragmentShader:
          "varying vec3 vC; varying float vA; void main(){ vec2 p = abs(gl_PointCoord*2.-1.); float s = pow(p.x,.55)+pow(p.y,.55); if(s>1.) discard; vec3 c = s>.72 ? vec3(.04,.02,.07) : mix(vC,vec3(1.),smoothstep(.45,.2,s)); gl_FragColor = vec4(c,.35+.6*vA); \n#include <colorspace_fragment>\n }",
      }),
    );
    this.glint.frustumCulled = false;
    this.glint.renderOrder = 5;
    scene.add(this.glint);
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
