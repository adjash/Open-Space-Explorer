// Helpers for building models out of simple shapes and joining them into one mesh.
import * as THREE from "three";
import { Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TOON_MATERIAL, INK_MATERIAL } from "./materials.js";
import { SURFACES } from "./surfaces.js";

export function addSmoothNormals(geometry) {
  // average normals over shared positions so outlines never split at hard edges
  const positions = geometry.attributes.position,
    normals = geometry.attributes.normal,
    normalAt = new Map(),
    keys = [];
  for (let i = 0; i < positions.count; i++) {
    const key =
      Math.round(positions.getX(i) * 500) +
      "_" +
      Math.round(positions.getY(i) * 500) +
      "_" +
      Math.round(positions.getZ(i) * 500);
    keys.push(key);
    let sum = normalAt.get(key);
    if (!sum) normalAt.set(key, (sum = [0, 0, 0]));
    sum[0] += normals.getX(i);
    sum[1] += normals.getY(i);
    sum[2] += normals.getZ(i);
  }
  const smoothNormals = new Float32Array(positions.count * 3);
  keys.forEach((key, i) => {
    const sum = normalAt.get(key),
      length = Math.hypot(...sum) || 1;
    smoothNormals[i * 3] = sum[0] / length;
    smoothNormals[i * 3 + 1] = sum[1] / length;
    smoothNormals[i * 3 + 2] = sum[2] / length;
  });
  geometry.setAttribute(
    "smoothNormal",
    new THREE.BufferAttribute(smoothNormals, 3),
  );
  return geometry;
}

export function roundedBox(width, height, depth, radius = 0.12) {
  // worn edges, not soft ones
  radius = Math.min(radius * 0.45, width / 2, height / 2, depth / 2);
  const segments = 4,
    geometry = new THREE.BoxGeometry(1, 1, 1, segments, segments, segments),
    positions = geometry.attributes.position,
    normals = geometry.attributes.normal;
  const remap = (position, half) => {
    // squeeze the outer rings of the grid into the rounded edge
    const ring = Math.round((position + 0.5) * segments),
      side = ring < segments / 2 ? -1 : 1,
      ringsFromEdge = Math.min(ring, segments - ring);
    return ringsFromEdge === 2 ? 0 : side * (half - radius * ringsFromEdge);
  };
  for (let i = 0; i < positions.count; i++) {
    const corner = [
        remap(positions.getX(i), width / 2),
        remap(positions.getY(i), height / 2),
        remap(positions.getZ(i), depth / 2),
      ],
      innerSize = [width / 2 - radius, height / 2 - radius, depth / 2 - radius];
    const innerPoint = corner.map((value, axis) =>
        Math.max(-innerSize[axis], Math.min(innerSize[axis], value)),
      ),
      outward = corner.map((value, axis) => value - innerPoint[axis]),
      length = Math.hypot(...outward) || 1;
    positions.setXYZ(
      i,
      innerPoint[0] + (outward[0] / length) * radius,
      innerPoint[1] + (outward[1] / length) * radius,
      innerPoint[2] + (outward[2] / length) * radius,
    );
    normals.setXYZ(
      i,
      outward[0] / length,
      outward[1] / length,
      outward[2] / length,
    );
  }
  return geometry;
}
export const ball = (
  radius,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1,
  segments = 24,
) =>
  new THREE.SphereGeometry(radius, segments, Math.ceil(segments * 0.7)).scale(
    scaleX,
    scaleY,
    scaleZ,
  );
export const lathe = (points, segments = 28) =>
  new THREE.LatheGeometry(
    new THREE.SplineCurve(points.map((point) => new THREE.Vector2(...point)))
      .getPoints(points.length * 5)
      .map((point) => ((point.x = Math.max(0.0001, point.x)), point)),
    segments,
  );
// Cylinder with softly rounded rims, sitting on y=0.
export function roundedCylinder(
  bottomRadius,
  height,
  topRadius = bottomRadius,
  rim = Math.min(bottomRadius, height) * 0.18,
  segments = 28,
) {
  const points = [
    [0, 0],
    [bottomRadius - rim, 0],
    [bottomRadius - rim * 0.3, rim * 0.3],
    [bottomRadius, rim],
    [topRadius, height - rim],
    [topRadius - rim * 0.3, height - rim * 0.3],
    [topRadius - rim, height],
    [0, height],
  ].map((point) => new THREE.Vector2(Math.max(0.0001, point[0]), point[1]));
  return new THREE.LatheGeometry(points, segments);
}
export const torus = (ringRadius, tubeRadius, segments = 28) =>
  new THREE.TorusGeometry(ringRadius, tubeRadius, 10, segments).rotateX(
    Math.PI / 2,
  );
export function tube(points, radius, segments = 24) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map((point) => new Vector3(...point))),
    segments,
    radius,
    10,
  );
}
export function slab(points, thickness, bevel = 0.04) {
  // flat rounded cut-out in the XY plane
  const shape = new THREE.Shape();
  points.forEach((point, index) =>
    index ? shape.lineTo(...point) : shape.moveTo(...point),
  );
  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  }).translate(0, 0, -thickness / 2);
}

const flatShaded = (geometry) => {
  const sharp = geometry.index ? geometry.toNonIndexed() : geometry;
  sharp.computeVertexNormals();
  return sharp;
};
// A chipped lump of rock with flat faces.
export function boulder(radius, random, detail = 1) {
  const geometry = new THREE.IcosahedronGeometry(radius, detail),
    positions = geometry.attributes.position,
    stretch = new Map();
  for (let i = 0; i < positions.count; i++) {
    const point = [positions.getX(i), positions.getY(i), positions.getZ(i)],
      key = point.map((value) => Math.round((value / radius) * 100)).join();
    if (!stretch.has(key)) stretch.set(key, 0.74 + random() * 0.42);
    const amount = stretch.get(key);
    positions.setXYZ(i, ...point.map((value) => value * amount));
  }
  return flatShaded(geometry);
}
// A six-sided crystal with a point, standing on y=0.
export const shard = (radius, height) =>
  flatShaded(
    new THREE.LatheGeometry(
      [
        [0.0001, 0],
        [radius, 0],
        [radius * 0.86, height * 0.7],
        [0.0001, height],
      ].map((point) => new THREE.Vector2(...point)),
      6,
    ),
  );

// Browns look like wood, greens like leaves, greys like stone and everything else like painted metal.
export function surfaceForColor({ r, g, b }) {
  const most = Math.max(r, g, b),
    vividness = (most - Math.min(r, g, b)) / Math.max(most, 0.001),
    light = 0.3 * r + 0.59 * g + 0.11 * b;
  if (g > r * 1.12 && g > b * 1.12) return "leaf";
  if (r > g && g > b && vividness > 0.35 && g < r * 0.72 && light < 0.33)
    return g > r * 0.24 ? "wood" : "metal";
  return vividness < 0.3 && light < 0.55 && light > 0.02 ? "stone" : "metal";
}

// Collects coloured shapes and bakes them into one mesh plus its outline.
export class Kit {
  /** Pass a surface name, such as "cloth", to use it for every shape. Otherwise it is picked from the colour. */
  constructor(surface) {
    this.parts = [];
    this.surface = surface;
  }
  // everything added after this is made of another surface
  madeOf(surface) {
    this.surface = surface;
    return this;
  }
  add(
    shape,
    color,
    x = 0,
    y = 0,
    z = 0,
    rotateX = 0,
    rotateY = 0,
    rotateZ = 0,
  ) {
    let geometry = shape.index ? shape.toNonIndexed() : shape.clone();
    for (const name of Object.keys(geometry.attributes))
      if (name !== "position" && name !== "normal")
        geometry.deleteAttribute(name);
    geometry.applyMatrix4(
      new THREE.Matrix4().compose(
        new Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(rotateX, rotateY, rotateZ),
        ),
        new Vector3(1, 1, 1),
      ),
    );
    const rgb = new THREE.Color(color),
      count = geometry.attributes.position.count,
      colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([rgb.r, rgb.g, rgb.b], i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const surface = SURFACES[this.surface || surfaceForColor(rgb)];
    geometry.setAttribute(
      "surface",
      new THREE.BufferAttribute(new Float32Array(count).fill(surface), 1),
    );
    this.parts.push(geometry);
    return this;
  }
  geometry() {
    return addSmoothNormals(mergeGeometries(this.parts));
  }
  mesh(outline = true, material = TOON_MATERIAL) {
    const geometry = this.geometry(),
      mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    if (outline)
      mesh.add(
        new THREE.Mesh(geometry, outline === true ? INK_MATERIAL : outline),
      );
    return mesh;
  }
}

export function signTexture(
  text,
  background,
  foreground,
  width = 512,
  height = 128,
  fontSize = 84,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const draw = () => {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.font = `${fontSize}px "Lilita One", sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    context.lineWidth = fontSize * 0.16;
    context.strokeStyle = "#2a1f3d";
    context.strokeText(text, width / 2, height / 2 + 4);
    context.fillStyle = foreground;
    context.fillText(text, width / 2, height / 2 + 4);
    texture.needsUpdate = true;
  };
  draw();
  document.fonts
    ?.load('40px "Lilita One"')
    .then(draw)
    .catch(() => {});
  return texture;
}
