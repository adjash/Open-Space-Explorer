// The gritty comic look: stepped light, worn surfaces, rim light and ink outlines.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SURFACES, SURFACE_GLSL, SURFACE_TEXTURE } from "./surfaces.js";

export const Vector3 = THREE.Vector3;
export const INK = 0x0f0b10;
export const sharedUniforms = {
  cave: { value: 0 },
  time: { value: 0 },
  inkRes: { value: 900 },
}; // uniforms shared by every material

export const SHADE_RAMP = (() => {
  const width = 128,
    pixels = new Uint8Array(width * 4);
  const step = (from, to, value) => {
    value = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return value * value * (3 - 2 * value);
  };
  for (let column = 0; column < width; column++) {
    const light = column / (width - 1); // 0.5 is where the light grazes the surface
    const steps =
        0.42 * step(0.46, 0.54, light) + 0.58 * step(0.64, 0.76, light),
      natural = Math.max(0, light * 2 - 1),
      brightness = 0.35 * steps + 0.65 * natural;
    pixels.fill(Math.round(brightness * 255), column * 4, column * 4 + 4);
  }
  const texture = new THREE.DataTexture(pixels, width, 1);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();

export function toonMaterial(options = {}, patch) {
  const material = new THREE.MeshToonMaterial({
    gradientMap: SHADE_RAMP,
    ...options,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCave = sharedUniforms.cave;
    shader.uniforms.uTime = sharedUniforms.time;
    shader.uniforms.uSurfaces = { value: SURFACE_TEXTURE };
    shader.vertexShader =
      "attribute float surface; varying float vSurface; varying vec3 vDetail, vDetailNormal;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vSurface = surface; vDetail = transformed; vDetailNormal = normal;
        #ifdef USE_INSTANCING
          vDetail = transformed * length(instanceMatrix[0].xyz) + instanceMatrix[3].xyz * .37;
        #endif`,
      );
    shader.fragmentShader =
      "uniform float uCave; uniform float uTime;\n" +
      SURFACE_GLSL +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        detailDx = dFdx(vDetail); detailDy = dFdy(vDetail); inkLines = 0.; bumpHeight = 0.;
        #ifndef TERRAIN
          diffuseColor.rgb = surfaceColor(diffuseColor.rgb);
        #endif`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
        #ifdef LEAFY
          normal = normalize(vNormal); // light both sides of a leaf the same way
        #endif
        normal = bumpNormal(normal, vViewPosition);`,
        )
        .replace(
          "#include <lights_fragment_begin>",
          `#include <lights_fragment_begin>
        #ifndef TERRAIN
          irradiance *= 1.0 - .72 * uCave;
        #endif`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
        outgoingLight += diffuseColor.rgb * smoothstep(.45, .6, rim) * .2 * (1.0 - .8 * uCave);
        outgoingLight *= 1. - .88 * clamp(inkLines, 0., 1.) * smoothstep(75., 18., vViewPosition.z);
        #include <opaque_fragment>`,
        );
    if (patch) patch(shader);
  };
  material.customProgramCacheKey = () => (patch ? patch.toString() : "toon");
  return material;
}
export const TOON_MATERIAL = toonMaterial({ vertexColors: true });

// Ink outline: the same shape drawn inside out and slightly fatter.
export function inkMaterial(width = 2.2, color = INK) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      w: { value: width },
      c: { value: new THREE.Color(color) },
      res: sharedUniforms.inkRes,
    },
    vertexShader: `attribute vec3 smoothN; uniform float w, res; 
      void main(){ vec4 p = vec4(position,1.); vec3 n = smoothN;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vec4 mv = modelViewMatrix * p; vec3 vn = normalize(mat3(modelViewMatrix) * n);
      float k = min(w * 2.0 * -mv.z / (res * projectionMatrix[1][1]), .05 * w);
      mv.xyz += vn * k; gl_Position = projectionMatrix * mv; }`,
    fragmentShader:
      "uniform vec3 c; void main(){ gl_FragColor = vec4(c,1.); \n#include <colorspace_fragment>\n }",
  });
}
export const INK_MATERIAL = inkMaterial();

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
  geometry.setAttribute("smoothN", new THREE.BufferAttribute(smoothNormals, 3));
  return geometry;
}

// ---- Baked noise: one texture fetch instead of dozens of hashes per pixel ----
const noiseTexture = (size, fill, channels) => {
  const data = new Uint8Array(size * size * size * channels);
  fill(data);
  const texture = new THREE.Data3DTexture(data, size, size, size);
  texture.format = channels === 1 ? THREE.RedFormat : THREE.RGBAFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
};
export const NOISE_TEX = noiseTexture(
  32,
  (data) => {
    const random = seededRandom(5);
    for (let i = 0; i < data.length; i++) data[i] = random() * 256;
  },
  1,
);
export const CELL_TEX = (() => {
  // rounded pebbles tiling every 16 units. r: common pebbles, g: rare ones, b: gap between cells
  const cellCount = 16,
    textureSize = 80,
    random = seededRandom(11),
    points = new Float32Array(cellCount * cellCount * cellCount * 4);
  for (let i = 0; i < points.length; i++)
    points[i] = i % 4 === 3 ? random() : 0.2 + random() * 0.6;
  return noiseTexture(
    textureSize,
    (data) => {
      let offset = 0;
      for (let pixelZ = 0; pixelZ < textureSize; pixelZ++)
        for (let pixelY = 0; pixelY < textureSize; pixelY++)
          for (let pixelX = 0; pixelX < textureSize; pixelX++) {
            const x = (pixelX + 0.5) / 5,
              y = (pixelY + 0.5) / 5,
              z = (pixelZ + 0.5) / 5,
              cellX = x | 0,
              cellY = y | 0,
              cellZ = z | 0;
            let nearest = 9,
              secondNearest = 9,
              nearestCommon = 9,
              nearestRare = 9;
            for (let stepX = -1; stepX < 2; stepX++)
              for (let stepY = -1; stepY < 2; stepY++)
                for (let stepZ = -1; stepZ < 2; stepZ++) {
                  const point =
                      ((((cellZ + stepZ) & 15) * cellCount +
                        ((cellY + stepY) & 15)) *
                        cellCount +
                        ((cellX + stepX) & 15)) *
                      4,
                    distance = Math.hypot(
                      cellX + stepX + points[point] - x,
                      cellY + stepY + points[point + 1] - y,
                      cellZ + stepZ + points[point + 2] - z,
                    );
                  if (distance < nearest) {
                    secondNearest = nearest;
                    nearest = distance;
                  } else if (distance < secondNearest) secondNearest = distance;
                  if (points[point + 3] < 0.42 && distance < nearestCommon)
                    nearestCommon = distance;
                  if (points[point + 3] < 0.3 && distance < nearestRare)
                    nearestRare = distance;
                }
            data[offset++] = Math.min(255, nearestCommon * nearestCommon * 510);
            data[offset++] = Math.min(255, nearestRare * nearestRare * 510);
            /* squared, so blending stays round */ data[offset++] = Math.min(
              255,
              (secondNearest - nearest) * 255,
            );
            data[offset++] = 255;
          }
    },
    4,
  );
})();
// adds the two textures to a shader's uniforms
export const addNoiseUniforms = (uniforms) =>
  Object.assign(uniforms, {
    uNoise: { value: NOISE_TEX },
    uCells: { value: CELL_TEX },
  });

// ---- Shapes ----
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

// ---- Noise ----
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeNoise(seed) {
  const random = seededRandom(seed),
    shuffled = new Uint8Array(512),
    values = new Float32Array(256),
    order = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const swapWith = Math.floor(random() * (i + 1));
    [order[i], order[swapWith]] = [order[swapWith], order[i]];
  }
  for (let i = 0; i < 512; i++) shuffled[i] = order[i & 255];
  for (let i = 0; i < 256; i++) values[i] = random() * 2 - 1;
  const ease = (fraction) =>
      fraction * fraction * fraction * (fraction * (fraction * 6 - 15) + 10),
    blend = (from, to, amount) => from + (to - from) * amount;
  const noise3D = (x, y, z) => {
    const floorX = Math.floor(x),
      floorY = Math.floor(y),
      floorZ = Math.floor(z),
      blendX = ease(x - floorX),
      blendY = ease(y - floorY),
      blendZ = ease(z - floorZ),
      cellX = floorX & 255,
      cellY = floorY & 255,
      cellZ = floorZ & 255;
    const left = shuffled[cellX] + cellY,
      right = shuffled[cellX + 1] + cellY,
      leftBottom = shuffled[left & 255] + cellZ,
      leftTop = shuffled[(left + 1) & 255] + cellZ,
      rightBottom = shuffled[right & 255] + cellZ,
      rightTop = shuffled[(right + 1) & 255] + cellZ,
      valueAt = (index) => values[shuffled[index & 511]];
    return blend(
      blend(
        blend(valueAt(leftBottom), valueAt(rightBottom), blendX),
        blend(valueAt(leftTop), valueAt(rightTop), blendX),
        blendY,
      ),
      blend(
        blend(valueAt(leftBottom + 1), valueAt(rightBottom + 1), blendX),
        blend(valueAt(leftTop + 1), valueAt(rightTop + 1), blendX),
        blendY,
      ),
      blendZ,
    );
  };
  return {
    noise3D,
    layeredNoise: (x, y, layers = 4) => {
      let total = 0,
        strength = 0.5;
      for (let layer = 0; layer < layers; layer++) {
        total += noise3D(x, layer * 17.3, y) * strength;
        x *= 2;
        y *= 2;
        strength *= 0.5;
      }
      return total;
    },
  };
}
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value)),
  lerp = (from, to, amount) => from + (to - from) * amount;
export const smoothstep = (from, to, value) => {
  value = clamp((value - from) / (to - from), 0, 1);
  return value * value * (3 - 2 * value);
};
