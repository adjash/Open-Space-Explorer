// Turns the ground's densities into a smooth surface, one chunk at a time.
//
// The ground is a grid of numbers: above zero is solid, below zero is air. Every small cube of the
// grid with both solid and air corners holds one point of the surface. Neighbouring points are then
// joined into squares. This method is called surface nets.
import * as THREE from "three";

const CORNERS = 8; // bit 1 is one step along x, bit 2 along z and bit 4 along y
const ALL_SOLID = 0b11111111;
const LEFT_CORNERS = 0b01010101;

// Which point each cube got, or -1. Shared, because it is needed for every chunk that is rebuilt.
let pointAt = new Int32Array(0);

/**
 * terrain: see terrain.js. grid: how many cubes there are { wide, high } and the size of a chunk
 * in cubes. start: the first cube of this chunk { x, y, z }. toWorld(point): grid to metres.
 * Returns null when the chunk is all solid or all air.
 */
export function buildGroundMesh(terrain, grid, start, toWorld) {
  const surface = { positions: [], normals: [], depths: [], cubes: [] };
  findPoints(terrain, grid, start, toWorld, surface);
  const indices = joinPoints(terrain.densities, grid, surface.cubes);
  return indices.length ? toGeometry(surface, indices) : null;
}

/** Gives every cube that the surface passes through a point, a normal and a depth. */
function findPoints(terrain, grid, start, toWorld, surface) {
  const { densities } = terrain,
    { positions, normals, depths, cubes } = surface,
    size = grid.chunk + 1, // one extra, to join up with the chunk before
    alongZ = grid.wide + 1, // how far apart neighbours are in the list of densities
    alongY = alongZ * alongZ,
    cornerOffsets = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (corner) =>
        (corner & 1) + (corner & 2 && alongZ) + (corner & 4 && alongY),
    ),
    corners = [0, 0, 0, 0, 0, 0, 0, 0],
    point = new THREE.Vector3(),
    normal = new THREE.Vector3(),
    first = start.x ? 0 : 1; // there is nothing before the edge of the island
  if (pointAt.length !== size ** 3) pointAt = new Int32Array(size ** 3);
  pointAt.fill(-1);
  for (let j = 0; j < size; j++)
    for (let k = 0; k < size; k++) {
      const y = start.y + j - 1,
        z = start.z + k - 1;
      if (y < 0 || z < 0) continue;
      const row = y * alongY + z * alongZ + start.x - 1;
      let solid = 0; // which corners are solid
      for (let corner = 0; corner < CORNERS; corner += 2)
        if (densities[row + first + cornerOffsets[corner]] > 0)
          solid |= 2 << corner;
      for (let i = first; i < size; i++) {
        const index = row + i;
        // the left side of this cube is the right side of the one before
        solid = (solid >> 1) & LEFT_CORNERS;
        if (densities[index + 1] > 0) solid |= 2;
        if (densities[index + alongZ + 1] > 0) solid |= 8;
        if (densities[index + alongY + 1] > 0) solid |= 32;
        if (densities[index + alongY + alongZ + 1] > 0) solid |= 128;
        if (solid === 0 || solid === ALL_SOLID) continue;

        for (let corner = 0; corner < CORNERS; corner++)
          corners[corner] = densities[index + cornerOffsets[corner]];
        middleOfSurface(corners, solid, point);
        point.x += start.x + i - 1;
        point.y += y;
        point.z += z;
        toWorld(point);
        terrain.normal(point.x, point.y, point.z, normal);
        const cube = (j * size + k) * size + i;
        pointAt[cube] = positions.length / 3;
        // the first cubes belong to the chunk before, and are only there to join up with
        if (i && j && k) cubes.push(cube, index);
        positions.push(point.x, point.y, point.z);
        normals.push(normal.x, normal.y, normal.z);
        depths.push(terrain.height(point.x, point.z) - point.y);
      }
    }
}

/**
 * Wherever two neighbouring grid points differ, the surface passes between them, and the four
 * cubes around that spot make a square. cubes: pairs of a cube and its place in the densities.
 */
function joinPoints(densities, grid, cubes) {
  const indices = [],
    x = 1, // how far apart neighbouring cubes are in the list of points
    z = grid.chunk + 1,
    y = z * z,
    alongZ = grid.wide + 1,
    alongY = alongZ * alongZ;
  const square = (cubeA, cubeB, cubeC, cubeD, faceBack) => {
    const a = pointAt[cubeA],
      b = pointAt[cubeB],
      c = pointAt[cubeC],
      d = pointAt[cubeD];
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (faceBack) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  };
  for (let i = 0; i < cubes.length; i += 2) {
    const cube = cubes[i],
      index = cubes[i + 1],
      solid = densities[index] > 0;
    if (solid !== densities[index + 1] > 0)
      square(cube - y - z, cube - z, cube, cube - y, !solid);
    if (solid !== densities[index + alongY] > 0)
      square(cube - x - z, cube - x, cube, cube - z, !solid);
    if (solid !== densities[index + alongZ] > 0)
      square(cube - x - y, cube - y, cube, cube - x, !solid);
  }
  return indices;
}

/** The average of the places where the surface cuts the edges of a cube, each from 0 to 1. */
function middleOfSurface(corners, solid, out) {
  let x = 0,
    y = 0,
    z = 0,
    cuts = 0;
  for (let corner = 0; corner < CORNERS; corner++)
    for (let axis = 1; axis < CORNERS; axis <<= 1) {
      if (corner & axis) continue;
      const other = corner | axis;
      if (((solid >> corner) & 1) === ((solid >> other) & 1)) continue;
      const cut = corners[corner] / (corners[corner] - corners[other]);
      x += (corner & 1) + (axis === 1 ? cut : 0);
      z += ((corner >> 1) & 1) + (axis === 2 ? cut : 0);
      y += (corner >> 2) + (axis === 4 ? cut : 0);
      cuts++;
    }
  out.set(x / cuts, y / cuts, z / cuts);
}

function toGeometry({ positions, normals, depths }, indices) {
  const geometry = new THREE.BufferGeometry(),
    add = (name, values, size) =>
      geometry.setAttribute(
        name,
        new THREE.Float32BufferAttribute(values, size),
      );
  add("position", positions, 3);
  add("normal", normals, 3);
  add("depth", depths, 1);
  geometry.setIndex(indices);
  return geometry;
}
