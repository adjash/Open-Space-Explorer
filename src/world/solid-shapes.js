// Solid shapes to walk into and stand on, besides the ground itself.
// Each one has touch(point, normal), which returns how deep a point is inside it in metres,
// zero or less when it is outside, and sets normal to the way out.
import { Vector3 } from "three";

const CELLS = 16; // squares along each side of the cube of directions

/** Which of the 6 x 16 x 16 directions around the middle a point lies in. */
function directionCell(x, y, z) {
  const sizeX = Math.abs(x),
    sizeY = Math.abs(y),
    sizeZ = Math.abs(z);
  let face, across, up, size;
  if (sizeX >= sizeY && sizeX >= sizeZ)
    [face, across, up, size] = [x > 0 ? 0 : 1, y, z, sizeX];
  else if (sizeY >= sizeZ)
    [face, across, up, size] = [y > 0 ? 2 : 3, x, z, sizeY];
  else [face, across, up, size] = [z > 0 ? 4 : 5, x, y, sizeZ];
  const cell = (value) =>
    Math.min(CELLS - 1, Math.floor(((value / (size || 1) + 1) / 2) * CELLS));
  return (face * CELLS + cell(up)) * CELLS + cell(across);
}
const directionOf = (face, across, up) =>
  [
    [1, across, up],
    [-1, across, up],
    [across, 1, up],
    [across, -1, up],
    [across, up, 1],
    [across, up, -1],
  ][face];

/** A lump whose whole surface can be seen from its middle, such as a boulder. */
export class Lump {
  constructor(geometry, centre) {
    this.centre = new Vector3(...centre);
    // for every direction, the flat face that is met first: its normal and distance
    this.faces = new Float32Array(6 * CELLS * CELLS * 4);
    const positions = geometry.attributes.position,
      index = geometry.index,
      triangles = [];
    const corner = (i) =>
      new Vector3().fromBufferAttribute(positions, index ? index.getX(i) : i);
    for (let i = 0; i < (index ?? positions).count; i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)],
        normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize(),
        // the inward side of each edge, seen from the middle
        edges = [
          a.clone().cross(b),
          b.clone().cross(c),
          c.clone().cross(a),
        ].map((edge) => edge.normalize());
      if (normal.lengthSq() > 0.5)
        triangles.push({ normal, distance: normal.dot(a), edges });
    }
    const direction = new Vector3();
    for (let face = 0; face < 6; face++)
      for (let up = 0; up < CELLS; up++)
        for (let across = 0; across < CELLS; across++) {
          direction
            .set(
              ...directionOf(
                face,
                ((across + 0.5) / CELLS) * 2 - 1,
                ((up + 0.5) / CELLS) * 2 - 1,
              ),
            )
            .normalize();
          let best = triangles[0],
            bestInside = -Infinity;
          for (const triangle of triangles) {
            const inside = Math.min(
              ...triangle.edges.map((edge) => edge.dot(direction)),
            );
            if (inside > bestInside) [best, bestInside] = [triangle, inside];
          }
          this.faces.set(
            [...best.normal.toArray(), best.distance],
            ((face * CELLS + up) * CELLS + across) * 4,
          );
        }
  }
  touch(point, normal) {
    const x = point.x - this.centre.x,
      y = point.y - this.centre.y,
      z = point.z - this.centre.z,
      cell = directionCell(x, y, z) * 4,
      faces = this.faces;
    normal.set(faces[cell], faces[cell + 1], faces[cell + 2]);
    return faces[cell + 3] - (normal.x * x + normal.y * y + normal.z * z);
  }
}

/** Several lumps that were turned, scaled and put somewhere by a matrix. */
export class SolidModel {
  constructor(lumps, matrix) {
    this.lumps = lumps;
    this.matrix = matrix;
    this.inverse = matrix.clone().invert();
    this.scale = matrix.getMaxScaleOnAxis();
    this.position = new Vector3().setFromMatrixPosition(matrix);
    this.local = new Vector3();
    this.lumpNormal = new Vector3();
  }
  touch(point, normal) {
    this.local.copy(point).applyMatrix4(this.inverse);
    let deepest = -Infinity;
    for (const lump of this.lumps) {
      const depth = lump.touch(this.local, this.lumpNormal);
      if (depth <= deepest) continue;
      deepest = depth;
      normal.copy(this.lumpNormal);
    }
    normal.transformDirection(this.matrix);
    return deepest * this.scale;
  }
}

export class SolidBall {
  constructor(position, radius) {
    this.position = position;
    this.radius = radius;
  }
  touch(point, normal) {
    const distance = normal.copy(point).sub(this.position).length();
    if (distance > 1e-4) normal.divideScalar(distance);
    else normal.set(0, 1, 0);
    return this.radius - distance;
  }
}
