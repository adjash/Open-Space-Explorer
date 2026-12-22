// The cartoon look: soft-stepped cel shading, rim light and ink outlines.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const V3 = THREE.Vector3;
export const INK = 0x2a1f3d;
export const G = {
  cave: { value: 0 },
  time: { value: 0 },
  inkRes: { value: 900 },
}; // uniforms shared by every material

export const RAMP = (() => {
  const n = 128,
    d = new Uint8Array(n * 4);
  const st = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1); // 0.5 is where the light grazes the surface
    const v = 0.1 + 0.42 * st(0.44, 0.5, x) + 0.48 * st(0.66, 0.72, x);
    d.fill(Math.round(v * 255), i * 4, i * 4 + 4);
  }
  const t = new THREE.DataTexture(d, n, 1);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

export function toonMat(o = {}, patch) {
  const m = new THREE.MeshToonMaterial({ gradientMap: RAMP, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCave = G.cave;
    s.uniforms.uTime = G.time;
    s.fragmentShader =
      "uniform float uCave; uniform float uTime;\n" +
      s.fragmentShader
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
        outgoingLight += diffuseColor.rgb * smoothstep(.42, .55, rim) * .35 * (1.0 - .8 * uCave);
        #include <opaque_fragment>`,
        );
    if (patch) patch(s);
  };
  m.customProgramCacheKey = () => (patch ? patch.toString() : "toon");
  return m;
}
export const TOON = toonMat({ vertexColors: true });

// Ink outline: the same shape drawn inside out and slightly fatter.
export function inkMat(width = 2.2, color = INK) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      w: { value: width },
      c: { value: new THREE.Color(color) },
      res: G.inkRes,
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
export const INKM = inkMat();

export function addSmoothN(g) {
  // average normals over shared positions so outlines never split at hard edges
  const p = g.attributes.position,
    n = g.attributes.normal,
    map = new Map(),
    keys = [];
  for (let i = 0; i < p.count; i++) {
    const k =
      Math.round(p.getX(i) * 500) +
      "_" +
      Math.round(p.getY(i) * 500) +
      "_" +
      Math.round(p.getZ(i) * 500);
    keys.push(k);
    let v = map.get(k);
    if (!v) map.set(k, (v = [0, 0, 0]));
    v[0] += n.getX(i);
    v[1] += n.getY(i);
    v[2] += n.getZ(i);
  }
  const a = new Float32Array(p.count * 3);
  keys.forEach((k, i) => {
    const v = map.get(k),
      l = Math.hypot(...v) || 1;
    a[i * 3] = v[0] / l;
    a[i * 3 + 1] = v[1] / l;
    a[i * 3 + 2] = v[2] / l;
  });
  g.setAttribute("smoothN", new THREE.BufferAttribute(a, 3));
  return g;
}

// ---- Baked noise: one texture fetch instead of dozens of hashes per pixel ----
const tex3 = (n, fill, ch) => {
  const d = new Uint8Array(n * n * n * ch);
  fill(d);
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = ch === 1 ? THREE.RedFormat : THREE.RGBAFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
};
export const NOISE_TEX = tex3(
  32,
  (d) => {
    const r = rng(5);
    for (let i = 0; i < d.length; i++) d[i] = r() * 256;
  },
  1,
);
export const CELL_TEX = (() => {
  // rounded pebbles tiling every 16 units. r: common pebbles, g: rare ones, b: gap between cells
  const P = 16,
    S = 80,
    r = rng(11),
    pt = new Float32Array(P * P * P * 4);
  for (let i = 0; i < pt.length; i++)
    pt[i] = i % 4 === 3 ? r() : 0.2 + r() * 0.6;
  return tex3(
    S,
    (d) => {
      let o = 0;
      for (let k = 0; k < S; k++)
        for (let j = 0; j < S; j++)
          for (let i = 0; i < S; i++) {
            const x = (i + 0.5) / 5,
              y = (j + 0.5) / 5,
              z = (k + 0.5) / 5,
              bx = x | 0,
              by = y | 0,
              bz = z | 0;
            let a = 9,
              b = 9,
              big = 9,
              rare = 9;
            for (let c = -1; c < 2; c++)
              for (let e = -1; e < 2; e++)
                for (let f = -1; f < 2; f++) {
                  const q =
                      ((((bz + f) & 15) * P + ((by + e) & 15)) * P +
                        ((bx + c) & 15)) *
                      4,
                    l = Math.hypot(
                      bx + c + pt[q] - x,
                      by + e + pt[q + 1] - y,
                      bz + f + pt[q + 2] - z,
                    );
                  if (l < a) {
                    b = a;
                    a = l;
                  } else if (l < b) b = l;
                  if (pt[q + 3] < 0.42 && l < big) big = l;
                  if (pt[q + 3] < 0.3 && l < rare) rare = l;
                }
            d[o++] = Math.min(255, big * big * 510);
            d[o++] = Math.min(255, rare * rare * 510);
            /* squared, so blending stays round */ d[o++] = Math.min(
              255,
              (b - a) * 255,
            );
            d[o++] = 255;
          }
    },
    4,
  );
})();
// adds the two textures to a shader's uniforms
export const noiseU = (u) =>
  Object.assign(u, {
    uNoise: { value: NOISE_TEX },
    uCells: { value: CELL_TEX },
  });

// ---- Shapes (all smooth and rounded) ----
export function rbox(w, h, d, r = 0.12) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const S = 6,
    g = new THREE.BoxGeometry(1, 1, 1, S, S, S),
    p = g.attributes.position,
    n = g.attributes.normal;
  const remap = (t, half) => {
    // squeeze the outer rings of the grid into the rounded edge
    const i = Math.round((t + 0.5) * S),
      s = i < S / 2 ? -1 : 1,
      k = Math.min(i, S - i);
    return k === 3 ? 0 : s * (half - r + r * [1, 0.45, 0][k]);
  };
  for (let i = 0; i < p.count; i++) {
    const a = [
        remap(p.getX(i), w / 2),
        remap(p.getY(i), h / 2),
        remap(p.getZ(i), d / 2),
      ],
      H = [w / 2 - r, h / 2 - r, d / 2 - r];
    const c = a.map((v, j) => Math.max(-H[j], Math.min(H[j], v))),
      q = a.map((v, j) => v - c[j]),
      l = Math.hypot(...q) || 1;
    p.setXYZ(
      i,
      c[0] + (q[0] / l) * r,
      c[1] + (q[1] / l) * r,
      c[2] + (q[2] / l) * r,
    );
    n.setXYZ(i, q[0] / l, q[1] / l, q[2] / l);
  }
  return g;
}
export const ball = (r, sx = 1, sy = 1, sz = 1, seg = 24) =>
  new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)).scale(sx, sy, sz);
export const lathe = (pts, seg = 28) =>
  new THREE.LatheGeometry(
    new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p)))
      .getPoints(pts.length * 5)
      .map((v) => ((v.x = Math.max(0.0001, v.x)), v)),
    seg,
  );
// Cylinder with softly rounded rims, sitting on y=0.
export function can(r, h, r2 = r, b = Math.min(r, h) * 0.18, seg = 28) {
  const pts = [
    [0, 0],
    [r - b, 0],
    [r - b * 0.3, b * 0.3],
    [r, b],
    [r2, h - b],
    [r2 - b * 0.3, h - b * 0.3],
    [r2 - b, h],
    [0, h],
  ].map((p) => new THREE.Vector2(Math.max(0.0001, p[0]), p[1]));
  return new THREE.LatheGeometry(pts, seg);
}
export const torus = (R, r, seg = 28) =>
  new THREE.TorusGeometry(R, r, 10, seg).rotateX(Math.PI / 2);
export function tube(pts, r, seg = 24) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))),
    seg,
    r,
    10,
  );
}
export function slab(pts, t, bevel = 0.04) {
  // flat rounded cut-out in the XY plane
  const s = new THREE.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
  return new THREE.ExtrudeGeometry(s, {
    depth: t,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  }).translate(0, 0, -t / 2);
}

// Collects coloured shapes and bakes them into one mesh plus its outline.
export class Kit {
  constructor() {
    this.parts = [];
  }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes))
      if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new V3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new V3(1, 1, 1),
      ),
    );
    const c = new THREE.Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    return this;
  }
  geo() {
    return addSmoothN(mergeGeometries(this.parts));
  }
  mesh(outline = true, mat = TOON) {
    const g = this.geo(),
      m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    if (outline) m.add(new THREE.Mesh(g, outline === true ? INKM : outline));
    return m;
  }
}

export function signTexture(text, bg, fg, w = 512, h = 128, size = 84) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const draw = () => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    x.font = `${size}px "Lilita One", sans-serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.lineJoin = "round";
    x.lineWidth = size * 0.16;
    x.strokeStyle = "#2a1f3d";
    x.strokeText(text, w / 2, h / 2 + 4);
    x.fillStyle = fg;
    x.fillText(text, w / 2, h / 2 + 4);
    t.needsUpdate = true;
  };
  draw();
  document.fonts
    ?.load('40px "Lilita One"')
    .then(draw)
    .catch(() => {});
  return t;
}

// ---- Noise ----
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeNoise(seed) {
  const r = rng(seed),
    P = new Uint8Array(512),
    V = new Float32Array(256),
    a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255];
  for (let i = 0; i < 256; i++) V[i] = r() * 2 - 1;
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10),
    L = (a, b, t) => a + (b - a) * t;
  const n3 = (x, y, z) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z),
      u = f(x - X),
      v = f(y - Y),
      w = f(z - Z),
      i = X & 255,
      j = Y & 255,
      k = Z & 255;
    const A = P[i] + j,
      B = P[i + 1] + j,
      AA = P[A & 255] + k,
      AB = P[(A + 1) & 255] + k,
      BA = P[B & 255] + k,
      BB = P[(B + 1) & 255] + k,
      h = (q) => V[P[q & 511]];
    return L(
      L(L(h(AA), h(BA), u), L(h(AB), h(BB), u), v),
      L(L(h(AA + 1), h(BA + 1), u), L(h(AB + 1), h(BB + 1), u), v),
      w,
    );
  };
  return {
    n3,
    fbm2: (x, y, o = 4) => {
      let s = 0,
        m = 0.5;
      for (let i = 0; i < o; i++) {
        s += n3(x, i * 17.3, y) * m;
        x *= 2;
        y *= 2;
        m *= 0.5;
      }
      return s;
    },
  };
}
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
