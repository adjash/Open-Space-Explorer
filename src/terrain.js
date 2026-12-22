// The island: a diggable density field meshed with surface nets, so the ground stays smooth.
import * as THREE from "three";
import { PLANETS, ITEMS } from "./data.js";
import {
  V3,
  G,
  toonMat,
  makeNoise,
  rng,
  clamp,
  lerp,
  sstep,
  addSmoothN,
  inkMat,
  ball,
  Kit,
  noiseU,
} from "./toon.js";

export const N = 192,
  HALF = N / 2,
  YMIN = -56,
  CELL = 0.5; // world size in metres, density cell size
const GN = N / CELL,
  GY = 168,
  C = 24,
  SY = 7,
  SX = GN / C; // grid cells, cells per chunk, chunk counts
export const SITES = {
  forge: new V3(-13, 0, -7),
  shop: new V3(12, 0, -9),
  pad: new V3(3, 0, 32),
  spawn: new V3(0, 0, 9),
};
const BASE_Y = 6,
  BEDROCK = -52,
  SCALE = 32;

export class Terrain {
  constructor(scene, planet) {
    this.scene = scene;
    this.planet = planet;
    this.noise = makeNoise(planet.seed);
    this.H = new Float32Array((N + 1) * (N + 1));
    this.path = new Float32Array((N + 1) * (N + 1));
    this.D = new Int8Array((GN + 1) * (GN + 1) * (GY + 1));
    this.chunks = new Map();
    this.dirty = new Set();
    this.edits = [];
    this.buildHeights();
    this.buildDensity();
    this.buildMaterial();
  }
  hi(x, z) {
    return (z + HALF) * (N + 1) + (x + HALF);
  }
  di(i, j, k) {
    return (j * (GN + 1) + k) * (GN + 1) + i;
  }

  buildHeights() {
    const { fbm2 } = this.noise,
      S = SITES;
    const seg = (x, z, a, b) => {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = clamp(
          ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz),
          0,
          1,
        );
      return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    };
    const hub = new V3(0, 0, 0);
    for (let z = -HALF; z <= HALF; z++)
      for (let x = -HALF; x <= HALF; x++) {
        const r = Math.hypot(x, z),
          ang = Math.atan2(z, x),
          edge =
            76 + fbm2(Math.cos(ang) * 1.6 + 5, Math.sin(ang) * 1.6 + 5, 3) * 22;
        const land = 1 - sstep(edge - 26, edge + 6, r);
        let h = -7 + land * (12.5 + fbm2(x / 38 + 9, z / 38 + 3) * 9);
        const mt =
          sstep(34, 62, r) *
          sstep(0.02, 0.3, fbm2(x / 52 - 4, z / 52 + 20, 3)) *
          land;
        h += mt * (13 + fbm2(x / 11, z / 11, 3) * 5);
        if (h > 0 && h < 1.6) h = h * 0.75; // wide beaches
        const flat = Math.max(
          1 - sstep(19, 30, Math.hypot(x, (z + 1) * 1.05)),
          1 - sstep(10, 17, Math.hypot(x - S.pad.x, z - S.pad.z)),
        );
        h = lerp(h, BASE_Y, flat);
        const i = this.hi(x, z);
        this.H[i] = h;
        const w = fbm2(x / 5, z / 5, 2) * 0.9;
        const d = Math.min(
          seg(x, z, hub, S.forge),
          seg(x, z, hub, S.shop),
          seg(x, z, hub, S.pad),
          Math.hypot(x, z) - 2.5,
          Math.hypot(x - S.pad.x, z - S.pad.z) - 7,
        );
        this.path[i] = 1 - sstep(0.9, 2.5, d + w);
      }
  }
  height(x, z) {
    // original ground height, before any digging
    const fx = clamp(x + HALF, 0, N - 0.001),
      fz = clamp(z + HALF, 0, N - 0.001),
      i = fx | 0,
      k = fz | 0,
      u = fx - i,
      v = fz - k,
      W = N + 1,
      H = this.H;
    return lerp(
      lerp(H[k * W + i], H[k * W + i + 1], u),
      lerp(H[(k + 1) * W + i], H[(k + 1) * W + i + 1], u),
      v,
    );
  }
  isProtected(x, z) {
    return (
      Math.hypot(x, z + 3) < 21 ||
      Math.hypot(x - SITES.pad.x, z - SITES.pad.z) < 11.5
    );
  }

  buildDensity() {
    const { n3 } = this.noise,
      D = this.D,
      W = GN + 1;
    for (let k = 0; k <= GN; k++)
      for (let i = 0; i <= GN; i++) {
        const x = i * CELL - HALF,
          z = k * CELL - HALF,
          h = this.height(x, z);
        let o = k * W + i;
        for (let j = 0; j <= GY; j++, o += W * W) {
          const y = j * CELL + YMIN,
            dep = h - y;
          let d = dep;
          if (dep > 5 && dep < 60 && h > 1.5) {
            // caves
            const a = n3(x / 13, y / 9, z / 13);
            if (a < 0.5 && a > -0.5) {
              const c =
                0.19 - Math.hypot(a, n3(x / 13 + 40, y / 9 + 9, z / 13 + 71));
              if (c > -0.3) d = Math.min(d, -c * 16 + sstep(12, 5, dep) * 6);
            }
          }
          D[o] = clamp(Math.round(d * SCALE), -127, 127);
        }
      }
  }
  density(x, y, z) {
    // positive inside the ground, roughly in metres
    const fx = clamp((x + HALF) / CELL, 0, GN - 0.001),
      fy = (y - YMIN) / CELL,
      fz = clamp((z + HALF) / CELL, 0, GN - 0.001);
    if (fy >= GY - 0.001) return this.height(x, z) - y;
    if (fy <= 0) return 4;
    const i = fx | 0,
      j = fy | 0,
      k = fz | 0,
      u = fx - i,
      v = fy - j,
      w = fz - k,
      D = this.D,
      W = GN + 1,
      o = this.di(i, j, k),
      WW = W * W;
    return (
      lerp(
        lerp(lerp(D[o], D[o + 1], u), lerp(D[o + W], D[o + W + 1], u), w),
        lerp(
          lerp(D[o + WW], D[o + WW + 1], u),
          lerp(D[o + WW + W], D[o + WW + W + 1], u),
          w,
        ),
        v,
      ) / SCALE
    );
  }
  normal(x, y, z, out = new V3()) {
    const e = 0.5;
    out.set(
      this.density(x - e, y, z) - this.density(x + e, y, z),
      this.density(x, y - e, z) - this.density(x, y + e, z),
      this.density(x, y, z - e) - this.density(x, y, z + e),
    );
    const l = out.length();
    return l > 1e-5 ? out.divideScalar(l) : out.set(0, 1, 0);
  }
  layerAt(p) {
    const d = this.height(p.x, p.z) - p.y;
    return this.planet.layers.find((l) => d < l.to);
  }
  canDig(p) {
    return (
      p.y > BEDROCK + 1 &&
      this.height(p.x, p.z) > 0.6 &&
      Math.abs(p.x) < HALF - 4 &&
      Math.abs(p.z) < HALF - 4 &&
      !(this.isProtected(p.x, p.z) && this.height(p.x, p.z) - p.y < 16)
    );
  }

  carve(x, y, z, r, record = true) {
    let n = 0;
    const D = this.D,
      q = r + 1,
      lo = (v, o) => Math.max(0, Math.floor((v - o - q) / CELL)),
      hi = (v, o, m) => Math.min(m, Math.ceil((v - o + q) / CELL));
    const i0 = lo(x, -HALF),
      i1 = hi(x, -HALF, GN),
      j0 = Math.max(8, lo(y, YMIN)),
      j1 = hi(y, YMIN, GY),
      k0 = lo(z, -HALF),
      k1 = hi(z, -HALF, GN);
    for (let j = j0; j <= j1; j++)
      for (let k = k0; k <= k1; k++)
        for (let i = i0; i <= i1; i++) {
          const s =
              (Math.hypot(
                i * CELL - HALF - x,
                j * CELL + YMIN - y,
                k * CELL - HALF - z,
              ) -
                r) *
              SCALE,
            o = this.di(i, j, k);
          if (s < D[o]) {
            if (D[o] > 0 && s <= 0) n++;
            D[o] = Math.max(-127, Math.round(s));
          } else if (D[o] > 0 && D[o] < 5 && s < 14) D[o] = -2; // sweep away paper-thin leftovers
        }
    if (record) {
      this.edits.push(
        Math.round(x * 10),
        Math.round(y * 10),
        Math.round(z * 10),
        Math.round(r * 10),
      );
      const c = (v) => Math.floor(v / C);
      for (let a = c(i0 - 2); a <= c(i1 + 1); a++)
        for (let b = c(j0 - 2); b <= c(j1 + 1); b++)
          for (let e = c(k0 - 2); e <= c(k1 + 1); e++)
            if (a >= 0 && b >= 0 && e >= 0 && a < SX && b < SY && e < SX)
              this.dirty.add(a + "," + b + "," + e);
    }
    return n;
  }
  flush(limit = 99) {
    for (const k of this.dirty) {
      if (limit-- <= 0) break;
      this.dirty.delete(k);
      this.meshChunk(...k.split(",").map(Number));
    }
  }
  cull(p, flying) {
    // skip caves nobody can see, and leave their walls out of the shadow pass
    const deep = !flying && this.height(p.x, p.z) - p.y > 2;
    for (const m of this.chunks.values()) {
      const c = m.userData,
        d = c.c.distanceTo(p);
      m.visible = deep ? d < 62 : c.shallow < 3 || (!flying && d < 26);
      m.castShadow = c.shallow < 3 || (deep && d < 30);
    }
  }
  allChunks() {
    const l = [];
    for (let a = 0; a < SX; a++)
      for (let c = 0; c < SX; c++)
        for (let b = 0; b < SY; b++) l.push([a, b, c]);
    return l;
  }

  meshChunk(a, b, c) {
    const D = this.D,
      W = GN + 1,
      WW = W * W,
      S = C + 1,
      key = a + "," + b + "," + c,
      bx = a * C,
      by = b * C,
      bz = c * C;
    const idx = new Int32Array(S * S * S).fill(-1),
      pos = [],
      nor = [],
      dep = [],
      ind = [],
      n = new V3();
    const off = [0, 1, W, W + 1, WW, WW + 1, WW + W, WW + W + 1]; // corner bits: x=1, z=2, y=4
    for (let j = 0; j < S; j++)
      for (let k = 0; k < S; k++)
        for (let i = 0; i < S; i++) {
          const gi = bx + i - 1,
            gj = by + j - 1,
            gk = bz + k - 1;
          if (gi < 0 || gj < 0 || gk < 0 || gi >= GN || gj >= GY || gk >= GN)
            continue;
          const o = (gj * W + gk) * W + gi;
          let m = 0;
          for (let q = 0; q < 8; q++) if (D[o + off[q]] > 0) m |= 1 << q;
          if (m === 0 || m === 255) continue;
          let sx = 0,
            sy = 0,
            sz = 0,
            cn = 0;
          for (let q = 0; q < 8; q++)
            for (const bit of [1, 2, 4]) {
              if (q & bit) continue;
              const r = q | bit;
              if (((m >> q) & 1) === ((m >> r) & 1)) continue;
              const d0 = D[o + off[q]],
                t = d0 / (d0 - D[o + off[r]]);
              sx += (q & 1) + (bit === 1 ? t : 0);
              sz += ((q >> 1) & 1) + (bit === 2 ? t : 0);
              sy += (q >> 2) + (bit === 4 ? t : 0);
              cn++;
            }
          const x = (gi + sx / cn) * CELL - HALF,
            y = (gj + sy / cn) * CELL + YMIN,
            z = (gk + sz / cn) * CELL - HALF;
          idx[(j * S + k) * S + i] = pos.length / 3;
          pos.push(x, y, z);
          this.normal(x, y, z, n);
          nor.push(n.x, n.y, n.z);
          dep.push(this.height(x, z) - y);
        }
    const V = (i, j, k) => idx[(j * S + k) * S + i];
    const quad = (p, q, r, s, flip) => {
      if (p < 0 || q < 0 || r < 0 || s < 0) return;
      flip ? ind.push(p, r, q, p, s, r) : ind.push(p, q, r, p, r, s);
    };
    let shallow = 99;
    for (const v of dep) if (v < shallow) shallow = v;
    for (let j = 1; j < S; j++)
      for (let k = 1; k < S; k++)
        for (let i = 1; i < S; i++) {
          const o = ((by + j - 1) * W + bz + k - 1) * W + bx + i - 1,
            s = D[o] > 0;
          if (s !== D[o + 1] > 0)
            quad(
              V(i, j - 1, k - 1),
              V(i, j, k - 1),
              V(i, j, k),
              V(i, j - 1, k),
              !s,
            );
          if (s !== D[o + WW] > 0)
            quad(
              V(i - 1, j, k - 1),
              V(i - 1, j, k),
              V(i, j, k),
              V(i, j, k - 1),
              !s,
            );
          if (s !== D[o + W] > 0)
            quad(
              V(i - 1, j - 1, k),
              V(i, j - 1, k),
              V(i, j, k),
              V(i - 1, j, k),
              !s,
            );
        }
    let mesh = this.chunks.get(key);
    if (!ind.length) {
      if (mesh) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.chunks.delete(key);
      }
      return;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("dep", new THREE.Float32BufferAttribute(dep, 1));
    g.setIndex(ind);
    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = g;
    } else {
      mesh = new THREE.Mesh(g, this.mat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.userData.c = new V3(
        (a + 0.5) * C * CELL - HALF,
        (b + 0.5) * C * CELL + YMIN,
        (c + 0.5) * C * CELL - HALF,
      );
      this.scene.add(mesh);
      this.chunks.set(key, mesh);
    }
    mesh.userData.shallow = shallow;
  }

  buildMaterial() {
    const W = N + 1,
      d = new Float32Array(W * W * 4);
    for (let i = 0; i < W * W; i++) {
      d[i * 4] = this.H[i];
      d[i * 4 + 1] = this.path[i];
      d[i * 4 + 3] = 1;
    }
    const half = new Uint16Array(d.length);
    for (let i = 0; i < d.length; i++)
      half[i] = THREE.DataUtils.toHalfFloat(d[i]);
    const t = (this.map = new THREE.DataTexture(
      half,
      W,
      W,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    ));
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    const L = this.planet.layers.map((l) => new THREE.Color(l.color));
    this.mat = toonMat({ color: 0xffffff }, (s) => {
      Object.assign(noiseU(s.uniforms), {
        uMap: { value: t },
        L0: { value: L[0] },
        L1: { value: L[1] },
        L2: { value: L[2] },
        L3: { value: L[3] },
      });
      s.vertexShader =
        "attribute float dep; varying float vDep; varying vec3 vW, vNW;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n vDep = dep; vW = position; vNW = normal;",
        );
      s.fragmentShader =
        "#define TERRAIN\nuniform sampler2D uMap; uniform vec3 L0, L1, L2, L3; varying float vDep; varying vec3 vW, vNW;\n" +
        NOISE_GLSL +
        s.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
          vec3 wn = normalize(vNW); vec3 aw = pow(abs(wn), vec3(4.)); aw /= aw.x + aw.y + aw.z;
          vec2 uvA = abs(wn.y) > .6 ? vW.xz : (abs(wn.x) > abs(wn.z) ? vW.zy : vW.xy);
          float big = n3(vW * .35), mid = n3(vW * 1.1 + 7.);
          float wob = big * .9 + mid * .35, dd = vDep + wob;
          vec4 hm = texture2D(uMap, (vW.xz + ${HALF.toFixed(1)} + .5) / ${W.toFixed(1)});
          // strata with an inked line between them
          vec3 c = L0; vec3 ink = L0 * .55; float edge = 9.;
          c = mix(c, L1, smoothstep(4.96, 5.04, dd)); c = mix(c, L2, smoothstep(17.96, 18.04, dd)); c = mix(c, L3, smoothstep(31.96, 32.04, dd));
          float ln = min(min(abs(dd - 5.), abs(dd - 18.)), abs(dd - 32.));
          // painted patches and pebbles
          float blot = smoothstep(.12, .17, n3(vW * .9 + 31.)); c *= 1. - .1 * blot;
          float pr = pebbles(vW * mix(.8, 1.15, step(5., dd))).r; vec3 pc = c * (1.18 - .12 * step(18., dd)); 
          c = mix(c, c * .72, 1. - smoothstep(.33, .36, pr)); c = mix(c, pc, 1. - smoothstep(.27, .30, pr));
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
          vec3 pathc = mix(vec3(.80,.58,.34), vec3(.72,.49,.28), blot); pathc = mix(pathc, vec3(.9,.72,.48), 1. - smoothstep(.27, .3, pebbles(vec3(vW.xz * 1.1, 2.3)).r));
          topc = mix(topc, pathc, pth); topc = mix(topc, vec3(.55,.36,.2), prim * .8);
          c = mix(c, topc, g); c = mix(c, c * .62, (smoothstep(.0,.3,g) - smoothstep(.3,.9,g)) * .6);
          diffuseColor.rgb = c;`,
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

  raycast(o, d, max) {
    // march, then refine
    let t = 0,
      p = new V3();
    for (; t < max; t += 0.12) {
      p.copy(o).addScaledVector(d, t);
      if (this.density(p.x, p.y, p.z) > 0) {
        for (let i = 0; i < 5; i++) {
          t -= (0.12 / (2 << i)) * (this.density(p.x, p.y, p.z) > 0 ? 1 : -1);
          p.copy(o).addScaledVector(d, t);
        }
        return { t, p };
      }
    }
    return null;
  }
  save() {
    return btoa(
      String.fromCharCode(...new Uint8Array(0)) +
        Array.from(new Uint8Array(new Int16Array(this.edits).buffer), (b) =>
          String.fromCharCode(b),
        ).join(""),
    );
  }
  load(s) {
    try {
      const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      this.edits = Array.from(new Int16Array(b.buffer));
      const e = this.edits;
      for (let i = 0; i + 3 < e.length; i += 4)
        this.carve(
          e[i] / 10,
          e[i + 1] / 10,
          e[i + 2] / 10,
          e[i + 3] / 10,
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

// ---- Ore: rounded nuggets in veins. Only the ones near the player are drawn. ----
export class Ores {
  constructor(scene, terrain) {
    this.t = terrain;
    this.list = [];
    this.mined = new Set();
    this.last = new V3(1e9, 0, 0);
    this.grid = new Map();
    const r = rng(terrain.planet.seed * 91 + 3);
    for (const type of terrain.planet.ores) {
      const I = ITEMS[type];
      let made = 0;
      for (let tries = 0; made < I.veins && tries < I.veins * 60; tries++) {
        const out = made < I.veins * (I.surface || 0),
          x = (r() * 2 - 1) * 82,
          z = (r() * 2 - 1) * 82,
          h = terrain.height(x, z);
        if (h < 1.8 || terrain.isProtected(x, z)) continue;
        const d = out
          ? -0.05
          : I.depth[0] + (0.15 + r() * 0.85) * (I.depth[1] - I.depth[0]);
        if (h - d < BEDROCK + 2.5) continue;
        const cnt = out ? 1 + (r() < 0.5) : 2 + Math.floor(r() * 2.4);
        for (let k = 0; k < cnt; k++) {
          const px = x + (k ? (r() - 0.5) * 2.6 : 0),
            pz = z + (k ? (r() - 0.5) * 2.6 : 0),
            py = out
              ? terrain.height(px, pz) + 0.12
              : h - d + (k ? (r() - 0.5) * 1.8 : 0);
          this.list.push({
            id: this.list.length,
            type,
            p: new V3(px, py, pz),
            hp: I.hp,
            s: 0.8 + r() * 0.45,
            rot: r() * 6.28,
            out,
          });
        }
        made++;
      }
    }
    for (const o of this.list) {
      const k = this.key(o.p);
      (this.grid.get(k) || this.grid.set(k, []).get(k)).push(o);
    }
    this.inst = {};
    const ink = inkMat(2);
    for (const type of terrain.planet.ores) {
      const g = oreGeo(type),
        mat = toonMat({
          vertexColors: true,
          emissive: ITEMS[type].color,
          emissiveIntensity:
            type === "crystal" ? 0.45 : type === "titanium" ? 0.22 : 0.07,
        });
      const m = new THREE.InstancedMesh(g, mat, 400),
        o = new THREE.InstancedMesh(g, ink, 400);
      o.instanceMatrix = m.instanceMatrix;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = o.frustumCulled = false;
      m.count = o.count = 0;
      scene.add(m, o);
      this.inst[type] = [m, o];
    }
    // sparkles that show through the ground when ore is close
    this.gp = new Float32Array(200 * 3);
    this.gc = new Float32Array(200 * 3);
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.BufferAttribute(this.gp, 3));
    gg.setAttribute("color", new THREE.BufferAttribute(this.gc, 3));
    this.glint = new THREE.Points(
      gg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uTime: G.time },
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
  key(p) {
    return (p.x >> 3) + "," + (p.y >> 3) + "," + (p.z >> 3);
  }
  near(p, r) {
    const out = [],
      a = (r >> 3) + 1,
      x = p.x >> 3,
      y = p.y >> 3,
      z = p.z >> 3;
    for (let i = -a; i <= a; i++)
      for (let j = -a; j <= a; j++)
        for (let k = -a; k <= a; k++)
          for (const o of this.grid.get(
            x + i + "," + (y + j) + "," + (z + k),
          ) || [])
            if (o.hp > 0 && o.p.distanceTo(p) < r) out.push(o);
    return out;
  }
  update(p, range, force) {
    if (!force && this.last.distanceTo(p) < 3) return;
    this.last.copy(p);
    const m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      s = new V3(),
      n = {};
    for (const k in this.inst) n[k] = 0;
    const near = this.near(p, 48),
      T = this.t;
    for (const o of near) {
      const e0 = o.p;
      if (
        T.density(e0.x, e0.y + 0.7, e0.z) > 0 &&
        T.density(e0.x + 0.7, e0.y, e0.z) > 0 &&
        T.density(e0.x - 0.7, e0.y, e0.z) > 0 &&
        T.density(e0.x, e0.y, e0.z + 0.7) > 0 &&
        T.density(e0.x, e0.y, e0.z - 0.7) > 0 &&
        T.density(e0.x, e0.y - 0.7, e0.z) > 0
      )
        continue;
      /* fully buried */ const [m] = this.inst[o.type];
      if (n[o.type] >= 400) continue;
      const w = 1 - 0.12 * (1 - o.hp / ITEMS[o.type].hp);
      m4.compose(
        o.p,
        q.setFromEuler(e.set(o.rot * 0.3, o.rot, o.rot * 0.2)),
        s.setScalar(o.s * w),
      );
      m.setMatrixAt(n[o.type]++, m4);
    }
    for (const k in this.inst) {
      const [m, o] = this.inst[k];
      m.count = o.count = n[k];
      m.instanceMatrix.needsUpdate = true;
    }
    let g = 0;
    const c = new THREE.Color();
    near.sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p));
    for (const o of near) {
      if (g >= 200 || o.p.distanceTo(p) > range + 3) break;
      o.p.toArray(this.gp, g * 3);
      c.set(ITEMS[o.type].color).toArray(this.gc, g * 3);
      g++;
    }
    this.glint.geometry.setDrawRange(0, g);
    this.glint.geometry.attributes.position.needsUpdate =
      this.glint.geometry.attributes.color.needsUpdate = true;
  }
  raycast(o, d, max) {
    let best = null;
    const oc = new V3();
    for (const n of this.near(o, max + 1.5)) {
      oc.copy(n.p).sub(o);
      const b = oc.dot(d),
        r = 0.62 * n.s,
        q = oc.lengthSq() - b * b;
      if (b < 0 || q > r * r) continue;
      const t = b - Math.sqrt(r * r - q);
      if (t < max && (!best || t < best.t))
        best = { t, ore: n, p: o.clone().addScaledVector(d, t) };
    }
    return best;
  }
  mine(o) {
    o.hp = 0;
    this.mined.add(o.id);
  }
  load(ids) {
    for (const i of ids) if (this.list[i]) this.mine(this.list[i]);
  }
}
export function oreGeo(type) {
  const k = new Kit(),
    c = new THREE.Color(ITEMS[type].color),
    dark = c.clone().multiplyScalar(0.62),
    light = c.clone().lerp(new THREE.Color(0xffffff), 0.45),
    r = rng(type.length * 77 + type.charCodeAt(0));
  if (type === "crystal" || type === "titanium") {
    const n = type === "crystal" ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * 6.28,
        t = i === 0 ? 0 : 0.55 + r() * 0.35,
        h = i ? 0.55 + r() * 0.3 : 0.95,
        w = i ? 0.13 : 0.19;
      const g = new THREE.CapsuleGeometry(w, h, 6, type === "crystal" ? 6 : 16);
      g.translate(0, h / 2, 0);
      k.add(
        g,
        i % 3 === 1 ? light : i % 3 === 2 ? dark : c,
        0,
        -0.2,
        0,
        Math.sin(a) * t,
        0,
        Math.cos(a) * t,
      );
    }
    k.add(ball(0.32, 1.2, 0.7, 1.2, 12), dark, 0, -0.2, 0);
  } else {
    for (let i = 0; i < 7; i++) {
      const a = r() * 6.28,
        d = i ? 0.3 + r() * 0.12 : 0,
        s = i ? 0.17 + r() * 0.14 : 0.36;
      k.add(
        ball(s, 1, 0.88, 1, 14),
        i % 3 === 0 ? c : i % 3 === 1 ? light : dark,
        Math.cos(a) * d,
        i ? (r() - 0.35) * 0.4 : 0,
        Math.sin(a) * d,
      );
    }
  }
  return k.geo();
}
