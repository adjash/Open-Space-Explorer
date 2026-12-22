// Every model in the game is sculpted here from rounded shapes, so it all shares one cartoon style.
import * as THREE from "three";
import {
  V3,
  Kit,
  TOON,
  INKM,
  INK,
  toonMat,
  inkMat,
  rbox,
  ball,
  can,
  lathe,
  torus,
  tube,
  slab,
  signTexture,
  rng,
  addSmoothN,
} from "./toon.js";

const W = 0xffffff,
  WOOD = 0xb9743c,
  WOOD2 = 0x8f5429,
  METAL = 0xb8c4d8,
  DARK = 0x4a4560,
  RED = 0xff5a4d,
  YEL = 0xffc933,
  BLUE = 0x3fa9f5,
  TEAL = 0x2fc7b0,
  CREAM = 0xfff1d6;
const grp = (...m) => {
  const g = new THREE.Group();
  g.add(...m);
  return g;
};
const glow = (c) => new THREE.MeshBasicMaterial({ color: c });
function sign(text, w, h, bg, fg, size) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: signTexture(text, bg, fg, 512, Math.round((512 * h) / w), size),
    }),
  );
  return m;
}

export function person(o) {
  // a round little shopkeeper
  const k = new Kit();
  k.add(
    lathe([
      [0, 0.12],
      [0.42, 0.15],
      [0.52, 0.5],
      [0.42, 0.95],
      [0.2, 1.15],
      [0, 1.18],
    ]),
    o.shirt,
  );
  if (o.apron)
    k.add(
      lathe([
        [0, 0.14],
        [0.45, 0.17],
        [0.55, 0.5],
        [0.46, 0.85],
        [0, 0.86],
      ]).scale(1, 1, 1),
      o.apron,
      0,
      0,
      0.03,
    );
  k.add(ball(0.2, 1, 0.6, 1.4), DARK, -0.2, 0.1, 0.06).add(
    ball(0.2, 1, 0.6, 1.4),
    DARK,
    0.2,
    0.1,
    0.06,
  );
  k.add(ball(0.42, 1, 0.95, 0.95), o.skin, 0, 1.5, 0);
  k.add(
    ball(0.09),
    new THREE.Color(o.skin).multiplyScalar(0.85),
    0,
    1.46,
    0.42,
  );
  for (const s of [-1, 1]) {
    k.add(ball(0.1, 1, 1.25, 0.5), W, s * 0.15, 1.6, 0.35).add(
      ball(0.05, 1, 1.2, 0.5),
      INK,
      s * 0.14,
      1.59,
      0.41,
    );
    k.add(
      tube(
        [
          [s * 0.4, 0.95, 0],
          [s * 0.62, 0.75, 0.12],
          [s * 0.55, 0.55, 0.32],
        ],
        0.11,
      ),
      o.shirt,
    ).add(ball(0.15), o.glove || o.skin, s * 0.52, 0.52, 0.38);
    k.add(ball(0.09, 1, 1.2, 0.6), o.skin, s * 0.42, 1.5, 0);
    k.add(
      tube(
        [
          [s * 0.06, 1.76, 0.36],
          [s * 0.15, 1.8, 0.36],
          [s * 0.25, 1.75, 0.32],
        ],
        0.028,
      ),
      o.hair,
    );
  }
  if (o.beard) {
    k.add(ball(0.36, 1.05, 1.1, 0.7), o.hair, 0, 1.2, 0.2).add(
      ball(0.2, 1, 1.2, 0.8),
      o.hair,
      0,
      0.95,
      0.32,
    );
    for (const s of [-1, 1])
      k.add(
        ball(0.13, 1.6, 0.7, 0.8),
        new THREE.Color(o.hair).multiplyScalar(1.15),
        s * 0.13,
        1.36,
        0.42,
        0,
        0,
        s * -0.3,
      );
  }
  if (o.cap)
    k.add(ball(0.44, 1.02, 0.7, 1.02), o.cap, 0, 1.68, -0.02).add(
      ball(0.3, 1.1, 0.16, 1),
      o.cap,
      0,
      1.72,
      0.4,
    );
  if (o.goggles) {
    k.add(torus(0.41, 0.05), DARK, 0, 1.8, 0, 0.15);
    for (const s of [-1, 1])
      k.add(torus(0.12, 0.045), YEL, s * 0.15, 1.86, 0.36, 1.35).add(
        ball(0.11, 1, 1, 0.4),
        0x9fe8ff,
        s * 0.15,
        1.86,
        0.36,
        -0.2,
      );
    for (let i = 0; i < 7; i++)
      k.add(
        ball(0.16),
        o.hair,
        Math.cos(i * 0.9) * 0.27,
        1.98 + Math.sin(i * 1.7) * 0.05,
        Math.sin(i * 0.9) * 0.22 - 0.08,
      );
  }
  return k.mesh();
}

export function forge() {
  const k = new Kit(),
    S1 = 0x9a93b5,
    S2 = 0x857da3;
  k.add(rbox(7.4, 0.5, 6.4, 0.2), 0x6e6788, 0, 0.1, 0);
  const r = rng(4); // chunky stone walls
  for (let row = 0; row < 5; row++)
    for (const [n, f] of [
      [5, (i) => [-2.6 + i * 1.3, -2.6, 0]],
      [4, (i) => [-3.1, -1.95 + i * 1.25, 1]],
      [4, (i) => [3.1, -1.95 + i * 1.25, 1]],
    ])
      for (let i = 0; i < n; i++) {
        const [x, z, s] = f(i);
        k.add(
          rbox(s ? 0.75 : 1.32, 0.68, s ? 1.27 : 0.75, 0.16),
          r() < 0.5 ? S1 : S2,
          x + (s ? 0 : (row % 2) * 0.16 - 0.08),
          0.65 + row * 0.63,
          z + (s ? (row % 2) * 0.14 - 0.07 : 0),
        );
      }
  for (const x of [-3, 3]) k.add(can(0.24, 3.2), WOOD2, x, 0.3, 2.5);
  k.add(rbox(7, 0.4, 0.45, 0.12), WOOD2, 0, 3.4, 2.5);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      k.add(
        rbox(8.2, 0.3, 1.05, 0.13),
        i % 2 ? 0xd9503f : 0xef6a50,
        0,
        3.75 + (4 - i) * 0.42,
        s * (0.35 + i * 0.8),
        s * 0.48,
      );
  k.add(rbox(8.3, 0.36, 0.5, 0.16), 0xb93f35, 0, 5.62, 0);
  k.add(rbox(1.6, 6.6, 1.6, 0.22), S2, 1.9, 3.3, -1.7).add(
    rbox(1.95, 0.5, 1.95, 0.2),
    S1,
    1.9,
    6.6,
    -1.7,
  );
  k.add(rbox(2.6, 1.7, 1.5, 0.3), S1, 1.6, 1.1, -1.5).add(
    ball(0.75, 1.2, 0.5, 0.6),
    DARK,
    1.6,
    1.5,
    -0.75,
  );
  // anvil and stump, barrels
  k.add(can(0.55, 0.65), WOOD, -0.9, 0.3, 1.1)
    .add(rbox(0.5, 0.3, 0.4, 0.1), DARK, -0.9, 1.05, 1.1)
    .add(rbox(1.25, 0.34, 0.5, 0.13), 0x6b6785, -0.9, 1.32, 1.1)
    .add(
      new THREE.ConeGeometry(0.17, 0.55, 16),
      0x6b6785,
      -1.7,
      1.36,
      1.1,
      0,
      0,
      Math.PI / 2,
    );
  for (const [x, z] of [
    [4.2, 1.6],
    [4.5, 0.5],
  ])
    k.add(
      lathe([
        [0, 0],
        [0.42, 0],
        [0.55, 0.55],
        [0.42, 1.1],
        [0, 1.1],
      ]),
      WOOD,
      x,
      0,
      z,
    )
      .add(torus(0.5, 0.05), DARK, x, 0.3, z)
      .add(torus(0.5, 0.05), DARK, x, 0.8, z);
  k.add(rbox(4.6, 1.2, 0.26, 0.12), WOOD2, -1, 6, 1.1)
    .add(can(0.1, 1.6), WOOD2, -2.6, 4.6, 1)
    .add(can(0.1, 1.6), WOOD2, 0.6, 4.6, 1);
  const g = grp(k.mesh());
  const s = sign("RUSTY'S FORGE", 4.1, 0.86, "#7a4522", "#ffd34d", 62);
  s.position.set(-1, 6, 1.25);
  g.add(s);
  const fire = new THREE.Mesh(ball(0.6, 1.2, 0.42, 0.5), glow(0xff9a2e));
  fire.position.set(1.6, 1.48, -0.55);
  const core = new THREE.Mesh(ball(0.36, 1.2, 0.42, 0.5), glow(0xffe36b));
  core.position.set(1.6, 1.44, -0.35);
  g.add(fire, core);
  const L = new THREE.PointLight(0xff8a3a, 30, 9);
  L.position.set(1.5, 1.7, 0.4);
  g.add(L);
  g.userData = { fire: [fire, core], light: L, chimney: new V3(1.9, 7, -1.7) };
  const npc = person({
    shirt: 0x8a4a35,
    apron: 0x5a4a5e,
    skin: 0xffb98a,
    hair: 0xe8713a,
    beard: true,
    glove: DARK,
  });
  npc.position.set(0.5, 0.35, 1.9);
  g.add(npc);
  g.userData.npc = npc;
  return g;
}

export function shop() {
  const k = new Kit(),
    n = 9;
  k.add(rbox(8.2, 0.5, 7, 0.2), 0x6e7f9c, 0, 0.1, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1)) * Math.PI;
    k.add(
      rbox(1.55, 0.3, 6, 0.13),
      i % 2 ? 0x49b7e8 : 0x5fcbf5,
      -Math.cos(a) * 3.7,
      0.4 + Math.sin(a) * 3.9,
      -0.4,
      0,
      0,
      Math.PI / 2 - a,
    );
  }
  const s = new THREE.Shape();
  s.absarc(0, 0, 3.7, 0, Math.PI);
  k.add(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.2,
      bevelEnabled: false,
      curveSegments: 24,
    }).scale(1, 1.05, 1),
    0xe9f3fb,
    0,
    0.3,
    -3.3,
  );
  k.add(rbox(5, 0.95, 0.8, 0.16), WOOD, 0, 0.75, 2.2).add(
    rbox(5.3, 0.2, 1.05, 0.09),
    CREAM,
    0,
    1.3,
    2.2,
  );
  for (let i = 0; i < 8; i++)
    k.add(
      rbox(0.72, 0.2, 1.7, 0.09),
      i % 2 ? W : RED,
      -2.52 + i * 0.72,
      3.15,
      3,
      0.42,
    ).add(
      ball(0.33, 1.06, 0.5, 0.3),
      i % 2 ? W : RED,
      -2.52 + i * 0.72,
      2.75,
      3.78,
    );
  for (const x of [-2.7, 2.7]) k.add(can(0.12, 2.8), METAL, x, 0.3, 3.5);
  // crates, a ringed planet ornament and a spare rocket out front
  k.add(rbox(1.1, 1.1, 1.1, 0.12), WOOD, 4.7, 0.55, 1.2, 0, 0.3)
    .add(rbox(0.85, 0.85, 0.85, 0.1), 0xd48f4e, 4.6, 1.5, 1.2, 0, -0.2)
    .add(rbox(0.95, 0.95, 0.95, 0.1), WOOD2, 5.2, 0.45, 2.4, 0, 0.7);
  k.add(can(0.14, 1.6), METAL, 0, 4.2, 0)
    .add(ball(0.85), YEL, 0, 6.3, 0)
    .add(torus(1.4, 0.13), 0xff7ab8, 0, 6.3, 0, 0.35, 0, 0.25);
  k.add(rbox(4.8, 1.1, 0.24, 0.12), 0x2a5f9e, 0, 4.15, 2.75);
  const g = grp(k.mesh());
  const sg = sign("ROCKET SHOP", 4.5, 0.84, "#2f6fb5", "#ffffff", 70);
  sg.position.set(0, 4.15, 2.89);
  g.add(sg);
  const npc = person({
    shirt: 0xf4f7ff,
    skin: 0x9a6242,
    hair: 0x7a4dd0,
    goggles: true,
    glove: TEAL,
  });
  npc.position.set(-0.6, 0.35, 1.2);
  g.add(npc);
  g.userData = { npc };
  // display plinth where the rocket stands until a pad exists
  const p = new Kit()
    .add(can(1.5, 0.35), 0x5a6a86)
    .add(can(1.25, 0.2), YEL, 0, 0.35, 0)
    .mesh();
  p.position.set(-6.2, 0, 2.6);
  g.add(p);
  return g;
}

export function pad(level) {
  const k = new Kit();
  if (level === 0) {
    // taped-off building site
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + 0.4,
        b = ((i + 1) / 8) * 6.283 + 0.4,
        x = Math.cos(a) * 4.5,
        z = Math.sin(a) * 4.5;
      k.add(can(0.12, 1.1), i % 2 ? RED : W, x, 0, z).add(
        ball(0.17),
        YEL,
        x,
        1.15,
        z,
      );
      k.add(
        tube(
          [
            [x, 0.85, z],
            [(x + Math.cos(b) * 4.5) / 2, 0.62, (z + Math.sin(b) * 4.5) / 2],
            [Math.cos(b) * 4.5, 0.85, Math.sin(b) * 4.5],
          ],
          0.045,
          10,
        ),
        YEL,
      );
    }
    k.add(rbox(1.2, 0.8, 1.2, 0.12), WOOD, 1.8, 0.4, -1.2, 0, 0.5)
      .add(rbox(2.6, 0.16, 0.5, 0.06), WOOD2, -1.2, 0.1, 0.8, 0, 0.7)
      .add(rbox(2.6, 0.16, 0.5, 0.06), WOOD, -1, 0.26, 1, 0, 0.3);
    k.add(can(0.09, 1.7), WOOD2, 0, 0, -4.2).add(
      rbox(2.7, 1, 0.16, 0.08),
      WOOD,
      0,
      1.9,
      -4.2,
    );
    const g = grp(k.mesh()),
      s = sign("LAUNCH SITE", 2.5, 0.8, "#b9743c", "#fff1d6", 80);
    s.position.set(0, 1.9, -4.3);
    s.rotation.y = Math.PI;
    g.add(s);
    return g;
  }
  if (level === 1) {
    for (let i = 0; i < 7; i++)
      k.add(
        rbox(0.72, 0.18, 5.2, 0.07),
        i % 2 ? WOOD : 0xc98548,
        -2.34 + i * 0.78,
        0.62,
        0,
      );
    for (const z of [-2, 0, 2])
      k.add(rbox(5.4, 0.46, 0.5, 0.1), WOOD2, 0, 0.3, z);
    k.add(can(0.1, 2.4), WOOD2, 1.5, 0.7, -0.4)
      .add(
        tube(
          [
            [1.5, 2.1, -0.4],
            [0.9, 2.05, -0.2],
            [0.55, 2, 0],
          ],
          0.05,
        ),
        METAL,
      )
      .add(can(0.35, 0.18), RED, 2, 0.72, 1.6)
      .add(ball(0.16, 1, 0.7, 1), YEL, 2, 0.95, 1.6);
    k.add(
      slab(
        [
          [0, 0],
          [0.9, 0.25],
          [0, 0.5],
        ],
        0.04,
      ),
      YEL,
      1.5,
      2.5,
      -0.4,
    );
  }
  if (level >= 2) {
    k.add(can(5.6, 0.7, 5.3, 0.2, 40), 0xa7aec4)
      .add(torus(4.6, 0.09, 48), YEL, 0, 0.72, 0)
      .add(can(1.7, 0.2, 1.5, 0.08), DARK, 0, 0.68, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      k.add(
        rbox(0.9, 0.08, 0.36, 0.03),
        i % 2 ? INK : YEL,
        Math.cos(a) * 5,
        0.71,
        Math.sin(a) * 5,
        0,
        -a + Math.PI / 2,
      );
    }
    if (level === 2)
      for (const s of [-1, 1])
        k.add(can(0.16, 4), RED, s * 2, 0.7, -1)
          .add(ball(0.25), YEL, s * 2, 4.8, -1)
          .add(
            tube(
              [
                [s * 2, 3.8, -1],
                [s * 1.5, 3.7, -0.6],
                [s * 0.95, 3.4, 0],
              ],
              0.09,
            ),
            METAL,
          );
  }
  const g = new THREE.Group();
  if (level === 3) {
    const T = 17,
      R = 0xf0503f;
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      k.add(can(0.17, T), R, 3.6 + x, 0.6, z);
    for (let y = 1; y < T; y += 2) {
      for (const z of [-1, 1])
        k.add(
          tube(
            [
              [2.6, y, z],
              [4.6, y + 2, z],
            ],
            0.09,
            2,
          ),
          y % 4 === 1 ? W : R,
        );
      for (const x of [2.6, 4.6])
        k.add(
          tube(
            [
              [x, y, -1],
              [x, y + 2, 1],
            ],
            0.09,
            2,
          ),
          y % 4 === 1 ? R : W,
        );
      k.add(rbox(2.3, 0.14, 2.3, 0.06), y % 4 === 1 ? R : W, 3.6, y + 2, 0);
    }
    k.add(rbox(1.7, 0.3, 0.5, 0.1), YEL, 1.95, 6, 0)
      .add(rbox(1.5, 0.3, 0.5, 0.1), YEL, 2, 11, 0)
      .add(can(0.1, 3), METAL, 3.6, T + 0.6, 0)
      .add(ball(0.3), YEL, 3.6, T + 3.7, 0);
    for (const z of [-3.4, 3.4])
      k.add(can(0.18, 2.5), METAL, -3, 0.6, z)
        .add(
          rbox(0.9, 0.7, 0.5, 0.14),
          DARK,
          -3,
          3.3,
          z,
          0,
          z > 0 ? 2.3 : 0.8,
          0,
        )
        .add(ball(0.24, 1.2, 1, 0.5), 0xfff3a8, -2.8, 3.3, z * 0.94);
    k.add(ball(1.5), CREAM, -5.2, 2.3, -4.6)
      .add(can(1, 1), DARK, -5.2, 0, -4.6)
      .add(torus(1.52, 0.1), RED, -5.2, 2.3, -4.6);
  }
  g.add(k.mesh());
  return g;
}
export const PAD_TOP = [0.05, 0.72, 0.9, 0.9];

// ---- Rockets ----
const BODY = [
  // radius, length
  { r: 0.3, h: 1.0 },
  { r: 0.42, h: 1.5 },
  { r: 0.62, h: 3.0 },
  { r: 0.95, h: 5.6 },
  { r: 1.15, h: 8.6 },
];
const FINH = [0.45, 0.7, 1.2, 2.1, 3.2];
function finShape(t, r) {
  const h = FINH[t],
    k = new Kit(),
    w = r * [1.1, 1, 1.05, 0.95, 1.25][t];
  const c = [0xc79a63, YEL, W, RED, 0xff6fae][t];
  const prof =
    t === 4
      ? [
          [0, 0.1],
          [w * 0.5, -0.35 * h * 0.4],
          [w, -h * 0.18],
          [w * 0.95, h * 0.1],
          [0, h],
        ]
      : [
          [0, 0],
          [w, -h * 0.15],
          [w, h * 0.35],
          [0, h],
        ];
  k.add(slab(prof, 0.045 + t * 0.012, 0.03 + t * 0.008), c);
  if (t === 1)
    for (let i = 1; i < 6; i++)
      k.add(
        rbox(w * (i % 2 ? 0.3 : 0.5), 0.02, 0.12, 0.01),
        INK,
        w * 0.8,
        i * h * 0.07 - 0.02,
        0,
      );
  if (t === 2)
    k.add(can(w * 0.34, 0.16), RED, w * 0.55, h * 0.24, -0.08, Math.PI / 2).add(
      rbox(w * 0.4, 0.09, 0.2, 0.03),
      W,
      w * 0.55,
      h * 0.24,
      0,
    );
  if (t === 4)
    k.add(can(0.13, h * 0.5), METAL, w, -h * 0.25, 0).add(
      ball(0.13, 1, 2, 1),
      YEL,
      w,
      h * 0.27,
      0,
    );
  return k;
}
// fit = { nose, body, engine, fins, boost } tiers, -1 means empty.
export function rocket(fit) {
  const g = new THREE.Group(),
    t = fit.body,
    B = BODY[Math.max(0, t)],
    r = B.r,
    k = new Kit(),
    e = fit.engine,
    legs = e < 0 ? 0.1 : [0.28, 0.36, 0.7, 1.3, 1.6][e];
  let y = legs;
  const clear = [];
  if (t < 0)
    k.add(torus(r, 0.03), 0xb0b8d0, 0, y + B.h, 0).add(
      torus(r, 0.03),
      0xb0b8d0,
      0,
      y,
      0,
    );
  if (t === 0) {
    const bottle = lathe(
      [
        [0, 0.02],
        [r * 0.7, 0],
        [r, 0.12],
        [r * 0.93, 0.38],
        [r, 0.55],
        [r * 0.9, 0.78],
        [r * 0.45, 0.95],
        [r * 0.34, 1.0],
      ],
      32,
    ); // upside down in spirit
    const m = new THREE.Mesh(
      addSmoothN(bottle),
      toonMat({
        color: 0xa8ecff,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    m.position.y = y;
    m.add(new THREE.Mesh(bottle, INKM));
    m.renderOrder = 2;
    clear.push(m);
    k.add(
      lathe([
        [0, 0.04],
        [r * 0.66, 0.03],
        [r * 0.93, 0.13],
        [r * 0.87, 0.38],
        [r * 0.9, 0.46],
        [0, 0.46],
      ]),
      0x3f9df5,
      0,
      y,
      0,
    )
      .add(can(r * 0.985, 0.2, r * 0.95, 0.02), RED, 0, y + 0.5, 0)
      .add(can(r * 1, 0.05, r, 0.01), W, 0, y + 0.58, 0);
  }
  if (t === 1) {
    k.add(can(r, B.h, r, 0.05), METAL, 0, y, 0)
      .add(can(r * 1.02, B.h * 0.7, r * 1.02, 0.02), RED, 0, y + B.h * 0.15, 0)
      .add(
        can(r * 1.03, B.h * 0.26, r * 1.03, 0.02),
        CREAM,
        0,
        y + B.h * 0.3,
        0,
      );
    for (const q of [0.03, 0.12, 0.88, 0.97])
      k.add(torus(r, 0.028), 0xd8e0ee, 0, y + B.h * q, 0);
    k.add(ball(0.2, 1, 1, 0.35), 0xff7a45, 0, y + B.h * 0.44, r * 1.0).add(
      ball(0.07, 1.6, 0.6, 0.5),
      0x4fb84a,
      0,
      y + B.h * 0.56,
      r * 1.02,
    );
  }
  if (t === 2)
    for (let i = 0; i < 3; i++) {
      const yy = y + i,
        c = [0xe98a2e, 0x3d8fd0, 0xe98a2e][i];
      k.add(can(r, 0.98, r, 0.06), c, 0, yy, 0);
      for (const q of [0.05, 0.35, 0.65, 0.94])
        k.add(
          torus(r * 1.01, 0.035),
          new THREE.Color(c).multiplyScalar(0.8),
          0,
          yy + q,
          0,
        );
      if (i)
        k.add(
          can(r * 1.05, 0.16, r * 1.05, 0.03),
          0xcfd3dd,
          0,
          yy - 0.09,
          0,
        ).add(
          rbox(0.3, 0.17, 0.1, 0.02),
          0xb7bccb,
          0.1 * i,
          yy - 0.01,
          r * 1.03,
          0,
          0,
          0.3,
        );
    }
  if (t === 3) {
    k.add(can(r, B.h, r, 0.12, 40), 0xf2f4fa, 0, y, 0)
      .add(can(r * 1.015, 0.9, r * 1.015, 0.03, 40), RED, 0, y + 0.6, 0)
      .add(can(r * 1.015, 0.35, r * 1.015, 0.03, 40), RED, 0, y + B.h - 0.9, 0);
    for (const q of [0.5, 1.55, 3.1, B.h - 1])
      for (let i = 0; i < 14; i++)
        k.add(
          ball(0.05, 1, 1, 1, 8),
          0x8c96b0,
          Math.cos((i / 14) * 6.283) * r,
          y + q,
          Math.sin((i / 14) * 6.283) * r,
        );
    k.add(
      tube(
        [
          [r * 0.8, y + 0.4, r * 0.75],
          [r * 0.82, y + 2, r * 0.78],
          [r * 0.8, y + B.h - 0.5, r * 0.75],
        ],
        0.09,
      ),
      METAL,
    )
      .add(torus(0.34, 0.08), DARK, 0, y + 3.9, r * 0.98, Math.PI / 2)
      .add(ball(0.32, 1, 1, 0.3), 0x7fdcff, 0, y + 3.9, r * 0.97);
  }
  if (t === 4) {
    k.add(
      lathe(
        [
          [0, 0],
          [r * 0.8, 0],
          [r * 1.02, 0.9],
          [r * 1.08, 3],
          [r * 1.02, 6],
          [r * 0.86, B.h],
          [0, B.h],
        ],
        44,
      ),
      0xf7f9ff,
      0,
      y,
      0,
    )
      .add(
        lathe(
          [
            [r * 0.8, 0.01],
            [r * 1.045, 0.9],
            [r * 1.105, 2.4],
            [r * 1.04, 2.5],
          ],
          44,
        ),
        0x5a4fd8,
        0,
        y,
        0,
      )
      .add(torus(r * 1.1, 0.07, 44), YEL, 0, y + 2.52, 0)
      .add(torus(r * 1.0, 0.07, 44), YEL, 0, y + 6.6, 0);
    for (let i = 0; i < 3; i++)
      k.add(
        torus(0.36, 0.09),
        YEL,
        0,
        y + 3.7 + i * 1.05,
        r * 1.06,
        Math.PI / 2,
      ).add(ball(0.33, 1, 1, 0.3), 0x7fdcff, 0, y + 3.7 + i * 1.05, r * 1.05);
    for (const s of [-1, 1])
      k.add(
        lathe([
          [0, 0],
          [0.24, 0.2],
          [0.26, 1.4],
          [0, 2.1],
        ]),
        0x5a4fd8,
        s * r * 1.04,
        y + 3.2,
        0,
      );
  }
  const top = y + (t === 0 ? 1.0 : B.h),
    nr = t === 4 ? r * 0.88 : r;
  if (fit.nose >= 0) {
    const n = fit.nose,
      R = t === 0 ? r * 0.75 : nr,
      ty = t === 0 ? top - 0.14 : top;
    if (n === 0) {
      k.add(
        new THREE.ConeGeometry(R, R * 2.4, 28),
        0xff6fae,
        0,
        ty + R * 1.2,
        0,
      ).add(ball(R * 0.26), YEL, 0, ty + R * 2.45, 0);
      for (let i = 0; i < 9; i++) {
        const q = 0.15 + (i % 3) * 0.24,
          a = i * 2.2;
        k.add(
          ball(R * 0.13, 1, 1, 0.5, 10),
          i % 2 ? 0x6fe0ff : YEL,
          Math.sin(a) * R * (1 - q),
          ty + R * 2.4 * q,
          Math.cos(a) * R * (1 - q),
          0,
          a,
        );
      }
    }
    if (n === 1)
      k.add(
        lathe([
          [R * 1.08, 0],
          [R * 1.05, 0.08],
          [R * 0.3, R * 1.1],
          [R * 0.16, R * 2.1],
          [0, R * 2.12],
        ]),
        0xd5deec,
        0,
        ty,
        0,
      ).add(torus(R * 1.05, 0.03), 0x9fb0cc, 0, ty + 0.03, 0);
    if (n === 2)
      k.add(
        rbox(R * 2.3, R * 0.22, R * 2.3, R * 0.08),
        0x3a3550,
        0,
        ty + R * 0.1,
        0,
      )
        .add(
          can(R * 0.92, R * 2.4, R * 0.14, 0.05),
          0xff7a2e,
          0,
          ty + R * 0.18,
          0,
        )
        .add(can(R * 0.76, R * 0.5, R * 0.6, 0.02), W, 0, ty + R * 0.8, 0)
        .add(can(R * 0.45, R * 0.35, R * 0.34, 0.02), W, 0, ty + R * 1.75, 0);
    if (n === 3)
      k.add(can(R, R * 1.5, R * 0.45, R * 0.12, 36), 0x4a4f6e, 0, ty, 0)
        .add(torus(R * 1.0, 0.07, 36), METAL, 0, ty + 0.06, 0)
        .add(ball(R * 0.45, 1, 0.7, 1), 0xf2f4fa, 0, ty + R * 1.45, 0)
        .add(
          ball(R * 0.3, 1, 0.85, 0.35),
          0x7fdcff,
          0,
          ty + R * 0.75,
          R * 0.72,
          -0.35,
        )
        .add(can(0.05, R * 0.9), METAL, 0, ty + R * 1.6, 0)
        .add(ball(0.1), RED, 0, ty + R * 2.55, 0);
    if (n === 4)
      k.add(
        lathe(
          [
            [R, 0],
            [R * 0.97, R * 0.6],
            [R * 0.7, R * 1.8],
            [R * 0.25, R * 2.8],
            [0, R * 3.05],
          ],
          40,
        ),
        0x5a4fd8,
        0,
        ty,
        0,
      )
        .add(
          ball(R * 0.72, 0.9, 1.5, 0.75),
          0x7fe6ff,
          0,
          ty + R * 1.05,
          R * 0.34,
          -0.16,
        )
        .add(torus(R * 1.0, 0.07, 40), YEL, 0, ty + 0.05, 0)
        .add(can(0.05, R * 0.9), YEL, 0, ty + R * 2.95, 0);
  }
  const flames = [];
  if (e >= 0) {
    if (e === 0)
      k.add(can(r * 0.32, 0.2, r * 0.42, 0.03), YEL, 0, y - 0.18, 0)
        .add(
          tube(
            [
              [r * 0.3, y - 0.1, 0],
              [r * 1.3, y - 0.18, 0.1],
              [r * 1.7, y - 0.2, 0.1],
            ],
            0.035,
          ),
          DARK,
        )
        .add(can(0.05, 0.5), BLUE, r * 1.75, y - 0.27, 0.1)
        .add(rbox(0.3, 0.05, 0.07, 0.02), DARK, r * 1.75, y + 0.33, 0.1);
    if (e === 1)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283,
          c = [RED, YEL, BLUE, 0xff6fae, TEAL, 0x9a6bff][i];
        k.add(
          can(0.11, 0.34),
          c,
          Math.cos(a) * r * 0.55,
          y - 0.32,
          Math.sin(a) * r * 0.55,
        );
      }
    if (e === 1) k.add(torus(r * 0.82, 0.035), WOOD, 0, y - 0.14, 0);
    if (e === 2)
      k.add(can(r * 0.55, 0.3), DARK, 0, y - 0.26, 0)
        .add(can(r * 0.72, 0.42, r * 0.34, 0.05), 0xc77a3c, 0, y - 0.66, 0)
        .add(
          tube(
            [
              [r * 0.5, y - 0.15, 0],
              [r * 0.95, y - 0.25, 0],
              [r * 0.8, y + 0.1, 0],
            ],
            0.06,
          ),
          0xc77a3c,
        );
    if (e === 3)
      k.add(can(r * 0.7, 0.4), DARK, 0, y - 0.36, 0)
        .add(
          lathe([
            [r * 0.82, 0],
            [r * 0.7, 0.35],
            [r * 0.4, 0.75],
            [r * 0.32, 0.95],
            [0, 0.95],
          ]),
          0x7d86a3,
          0,
          y - 1.2,
          0,
        )
        .add(torus(r * 0.8, 0.06), 0xc77a3c, 0, y - 1.16, 0)
        .add(torus(r * 0.62, 0.05), 0xc77a3c, 0, y - 0.8, 0);
    if (e === 4)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 6.283 + 0.5,
          x = Math.cos(a) * r * 0.62,
          z = Math.sin(a) * r * 0.62;
        k.add(
          lathe([
            [0.4, 0],
            [0.52, 0.5],
            [0.5, 1.3],
            [0.3, 1.8],
            [0, 1.85],
          ]),
          0x6d75ff,
          x,
          y - 1.45,
          z,
        )
          .add(torus(0.44, 0.09), YEL, x, y - 1.4, z)
          .add(torus(0.53, 0.05), METAL, x, y - 0.75, z);
      }
    const pts =
      e === 4
        ? [0, 1, 2].map((i) => [
            Math.cos((i / 3) * 6.283 + 0.5) * r * 0.62,
            Math.sin((i / 3) * 6.283 + 0.5) * r * 0.62,
            0.42,
          ])
        : [[0, 0, r * [0.3, 0.7, 0.62, 0.75][e]]];
    for (const [x, z, s] of pts) {
      const f = flame([0, 1, 1, 2, 3][e]);
      f.scale.setScalar(s);
      f.position.set(x, y - [0.15, 0.3, 0.62, 1.15, 1.4][e], z);
      g.add(f);
      flames.push(f);
    }
  }
  if (fit.fins >= 0) {
    const f = finShape(fit.fins, r),
      geo = f.geo(),
      n = 4;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, TOON);
      m.castShadow = true;
      m.add(new THREE.Mesh(geo, INKM));
      m.rotation.y = (i / n) * 6.283 + Math.PI / 4;
      m.position.set(
        Math.cos(-m.rotation.y) * -0 + 0,
        y + (t === 0 ? 0.08 : 0.1),
        0,
      );
      const off = new THREE.Group();
      off.rotation.y = m.rotation.y;
      m.rotation.y = 0;
      m.position.x = r * 0.92;
      off.add(m);
      g.add(off);
    }
  }
  const boosters = [];
  if (fit.boost >= 2)
    for (const s of [-1, 1]) {
      const b = fit.boost,
        q = new Kit(),
        br = r * [0, 0, 0.4, 0.42, 0.46][b],
        bh = B.h * 0.55,
        fg = new THREE.Group();
      if (b === 2)
        q.add(
          lathe([
            [0, 0],
            [br, 0.05],
            [br, bh * 0.75],
            [br * 0.5, bh * 0.92],
            [br * 0.35, bh],
            [0, bh],
          ]),
          RED,
        )
          .add(can(br * 0.6, 0.18), DARK, 0, bh - 0.02, 0)
          .add(can(br * 1.02, bh * 0.25, br * 1.02, 0.02), W, 0, bh * 0.3, 0);
      if (b === 3)
        q.add(can(br, bh, br, 0.06), 0xf2f4fa)
          .add(new THREE.ConeGeometry(br, br * 2, 24), RED, 0, bh + br, 0)
          .add(can(br * 1.03, 0.4, br * 1.03, 0.03), YEL, 0, bh * 0.2, 0)
          .add(can(br * 0.95, 0.4, br * 0.5, 0.04), DARK, 0, -0.35, 0);
      if (b === 4)
        q.add(
          lathe(
            [
              [br * 0.7, 0],
              [br, 0.7],
              [br * 1.05, bh * 0.6],
              [br * 0.6, bh * 0.95],
              [0, bh * 1.15],
            ],
            32,
          ),
          0xff6fae,
        )
          .add(torus(br * 0.75, 0.09), YEL, 0, 0.05, 0)
          .add(torus(br * 1.03, 0.06), YEL, 0, bh * 0.5, 0);
      q.add(rbox(r * 0.4, 0.16, 0.2, 0.05), DARK, -s * br, bh * 0.3, 0).add(
        rbox(r * 0.4, 0.16, 0.2, 0.05),
        DARK,
        -s * br,
        bh * 0.7,
        0,
      );
      fg.add(q.mesh());
      const f = flame(b === 4 ? 3 : 1);
      f.scale.setScalar(br * 0.85);
      f.position.y = b === 3 ? -0.3 : 0;
      fg.add(f);
      fg.position.set(s * (r * 1.06 + br), y + 0.1, 0);
      g.add(fg);
      boosters.push({ g: fg, f, s });
    }
  if (k.parts.length) g.add(k.mesh());
  if (clear.length) g.add(...clear);
  const height = top + 0.6 + (fit.nose >= 0 ? nr * 2.2 : 0);
  g.userData = { flames, boosters, r, height, base: 0 };
  flames.concat(boosters.map((b) => b.f)).forEach((f) => (f.visible = false));
  return g;
}
const FL = [
  [0xbfefff, 0xffffff, 0x5fc4ff],
  [0xff8a1f, 0xffe25a, 0xff4a2e],
  [0xffa02e, 0xfff3a0, 0xff5a2e],
  [0x59c8ff, 0xffffff, 0x5a5fff],
];
const flameGeo = lathe(
  [
    [0, 0.1],
    [0.75, 0],
    [1, -0.7],
    [0.72, -2.2],
    [0.3, -4.2],
    [0, -5.4],
  ],
  20,
);
export function flame(kind) {
  const c = FL[kind],
    g = new THREE.Group();
  [
    [c[2], 1],
    [c[0], 0.76],
    [c[1], 0.46],
  ].forEach(([col, s], i) => {
    const m = new THREE.Mesh(
      flameGeo,
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: i ? 1 : 0.8,
      }),
    );
    m.scale.set(s, s * (i ? 0.85 : 1), s);
    m.renderOrder = 3 + i;
    m.material.depthWrite = false;
    g.add(m);
  });
  return g;
}

export function parachute() {
  const k = new Kit(),
    n = 10;
  for (let i = 0; i < n; i++) {
    const g = new THREE.SphereGeometry(
      1,
      6,
      10,
      (i / n) * 6.283,
      6.283 / n,
      0,
      1.45,
    );
    k.add(g, i % 2 ? W : RED);
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    k.add(
      tube(
        [
          [Math.cos(a) * 0.98, 0.12, Math.sin(a) * 0.98],
          [Math.cos(a) * 0.5, -0.8, Math.sin(a) * 0.5],
          [0, -1.7, 0],
        ],
        0.012,
        4,
      ),
      DARK,
    );
  }
  const m = k.mesh(
    true,
    toonMat({ vertexColors: true, side: THREE.DoubleSide }),
  );
  m.geometry.translate(0, 1.7, 0);
  return m;
}

// ---- First-person tools ----
export function tool(id) {
  const g = new THREE.Group(),
    k = new Kit(),
    glove = (x, y, z) =>
      k
        .add(ball(0.075, 1, 0.95, 1.15), 0xffb13d, x, y, z)
        .add(
          tube(
            [
              [x, y, z + 0.04],
              [x + 0.03, y - 0.09, z + 0.2],
              [x + 0.06, y - 0.24, z + 0.42],
            ],
            0.06,
          ),
          0x3f8fe0,
        )
        .add(torus(0.066, 0.02), W, x + 0.012, y - 0.03, z + 0.1, 1.2);
  if (id === "shovel") {
    k.add(can(0.024, 0.95), WOOD, 0, 0.12, 0.28, -1.15).add(
      slab(
        [
          [-0.11, 0],
          [0.11, 0],
          [0.12, 0.18],
          [0.05, 0.3],
          [0, 0.32],
          [-0.05, 0.3],
          [-0.12, 0.18],
        ],
        0.015,
        0.014,
      ),
      0x9fb0c8,
      0,
      0.5,
      -0.56,
      -1.05,
    );
    glove(0.005, 0.2, 0.1);
  }
  if (id === "pick") {
    k.add(can(0.026, 0.85), WOOD, 0, 0.02, 0.1, -0.35).add(
      rbox(0.1, 0.1, 0.13, 0.03),
      DARK,
      0,
      0.83,
      -0.19,
      -0.35,
    );
    for (const q of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const t = i / 8,
          a = q * t * 0.36;
        k.add(
          ball(0.044 * (1 - t * 0.78), 1, 1, 1.9, 12),
          t > 0.8 ? W : 0x8b97b5,
          0,
          0.83 - 0.12 * t * t + (q < 0 ? -0.1 : 0.06) * t,
          -0.19 + a,
          q * t * 0.55,
        );
      }
    glove(0, 0.14, 0.06);
  }
  if (id === "drill") {
    k.add(rbox(0.2, 0.22, 0.38, 0.06), YEL, 0, 0.18, 0)
      .add(rbox(0.21, 0.06, 0.24, 0.02), DARK, 0, 0.2, 0.02)
      .add(can(0.08, 0.12), DARK, 0, 0.18, -0.18, -Math.PI / 2)
      .add(rbox(0.07, 0.2, 0.09, 0.03), DARK, 0, 0.03, 0.1)
      .add(ball(0.03), RED, 0.09, 0.27, 0.1);
    glove(0, 0.02, 0.13);
  }
  if (id === "laser") {
    k.add(
      lathe([
        [0, 0],
        [0.1, 0.02],
        [0.13, 0.2],
        [0.09, 0.4],
        [0.05, 0.46],
        [0, 0.46],
      ]),
      0x7a5cff,
      0,
      0.18,
      0.18,
      -Math.PI / 2,
    )
      .add(torus(0.12, 0.022), YEL, 0, 0.18, -0.03, Math.PI / 2)
      .add(torus(0.095, 0.022), YEL, 0, 0.18, -0.16, Math.PI / 2)
      .add(ball(0.05), 0x6ff5ff, 0, 0.18, -0.29)
      .add(rbox(0.07, 0.2, 0.09, 0.03), DARK, 0, 0.03, 0.1)
      .add(ball(0.06, 1, 0.6, 1.4), 0x6ff5ff, 0, 0.31, 0.02);
    glove(0, 0.02, 0.13);
  }
  g.add(k.mesh(inkMat(1.6)));
  if (id === "drill") {
    const b = new Kit().add(
      new THREE.ConeGeometry(0.095, 0.36, 20),
      0xc3cde0,
      0,
      0.18,
      0,
    );
    const pts = [];
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      pts.push([
        Math.cos(t * 18) * 0.095 * (1 - t),
        0.0 + t * 0.36,
        Math.sin(t * 18) * 0.095 * (1 - t),
      ]);
    }
    b.add(tube(pts, 0.014, 70), 0x7f8bab);
    const m = b.mesh(inkMat(1.6));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.18, -0.29);
    g.add(m);
    g.userData.spin = m;
  }
  g.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  return g;
}

// ---- Scenery (returned as geometries for instancing) ----
const q = (n, d) => Math.max(6, Math.round(n * d)); // segments at a given level of detail
export const scenery = {
  tree(d = 1) {
    const k = new Kit();
    k.add(
      lathe(
        [
          [0, 0],
          [0.42, 0],
          [0.24, 0.5],
          [0.2, 1.6],
          [0.26, 2.4],
          [0, 2.4],
        ],
        q(12, d),
      ),
      0x9a5f38,
    );
    for (const [x, y, z, r, c] of [
      [0, 3.1, 0, 1.25, 0x3fae3a],
      [0.85, 2.7, 0.25, 0.85, 0x369a38],
      [-0.8, 2.75, -0.2, 0.9, 0x44b83c],
      [0.1, 2.7, -0.85, 0.8, 0x369a38],
      [-0.1, 2.75, 0.85, 0.85, 0x4fc443],
      [0.15, 4.1, 0.1, 0.85, 0x5fd24b],
    ])
      k.add(ball(r, 1, 0.9, 1, q(16, d)), c, x, y, z);
    return k.geo();
  },
  pine(d = 1) {
    const k = new Kit();
    k.add(can(0.2, 1, 0.2, 0.03, q(12, d)), 0x8a5230);
    [
      [1.35, 0.9, 1.5],
      [1.1, 1.8, 1.4],
      [0.78, 2.7, 1.4],
    ].forEach(([r, y, h], i) =>
      k.add(
        lathe(
          [
            [0, 0.12],
            [r * 0.7, 0],
            [r, 0.12],
            [r * 0.6, h * 0.5],
            [0.08, h],
            [0, h],
          ],
          q(18, d),
        ),
        [0x23805a, 0x2a9464, 0x35ab70][i],
        0,
        y,
        0,
      ),
    );
    return k.geo();
  },
  palm(d = 1) {
    const k = new Kit();
    k.add(
      tube(
        [
          [0, 0, 0],
          [0.2, 1.2, 0],
          [0.6, 2.4, 0],
          [1.2, 3.4, 0],
        ],
        0.17,
        q(12, d),
      ),
      0xc08a52,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283,
        c = Math.cos(a),
        s = Math.sin(a);
      for (let j = 1; j < 5; j++) {
        const t = j / 4;
        k.add(
          ball(0.34 * (1.15 - t * 0.6), 1.5, 0.3, 0.9, q(9, d)),
          j % 2 ? 0x35b04f : 0x46c75c,
          1.2 + c * t * 1.7,
          3.55 + 0.35 * Math.sin(t * 2.2) - t * t * 0.9,
          s * t * 1.7,
          0,
          -a,
          -t * 0.7,
        );
      }
    }
    for (const [x, z] of [
      [0.15, 0.1],
      [-0.15, 0.12],
      [0, -0.17],
    ])
      k.add(ball(0.16, 1, 1, 1, q(10, d)), 0x7d4a26, 1.2 + x, 3.3, z);
    return k.geo();
  },
  bush(d = 1) {
    const k = new Kit();
    for (const [x, y, z, r, c] of [
      [0, 0.35, 0, 0.6, 0x3fae3a],
      [0.5, 0.25, 0.1, 0.42, 0x4fc443],
      [-0.45, 0.25, 0.15, 0.45, 0x369a38],
      [0.05, 0.25, 0.45, 0.4, 0x5fd24b],
    ])
      k.add(ball(r, 1, 0.85, 1, q(14, d)), c, x, y, z);
    for (let i = 0; i < 6; i++)
      k.add(
        ball(0.07, 1, 1, 1, 6),
        RED,
        Math.cos(i * 1.9) * 0.55,
        0.45 + (i % 3) * 0.14,
        Math.sin(i * 1.9) * 0.5,
      );
    return k.geo();
  },
  rock(d = 1) {
    const k = new Kit();
    k.add(ball(0.8, 1.2, 0.75, 1, q(16, d)), 0x9a9fc0, 0, 0.3, 0)
      .add(ball(0.5, 1, 0.85, 1.1, q(14, d)), 0x858ab0, 0.75, 0.2, 0.25)
      .add(ball(0.32, 1.1, 0.8, 1, q(12, d)), 0xacb1cf, -0.7, 0.15, 0.4);
    return k.geo();
  },
  flower(d = 1) {
    const k = new Kit();
    for (const [x, z, h, c] of [
      [0, 0, 0.42, 0xffffff],
      [0.24, 0.1, 0.32, 0xffc933],
      [-0.15, 0.2, 0.36, 0xff7ab8],
    ]) {
      k.add(
        new THREE.CylinderGeometry(0.02, 0.022, h, 5, 1, true).translate(
          0,
          h / 2,
          0,
        ),
        0x3f9a35,
        x,
        0,
        z,
      );
      for (let i = 0; i < 5; i++)
        k.add(
          ball(0.07, 1, 0.5, 1, 6),
          c,
          x + Math.cos(i * 1.257) * 0.085,
          h,
          z + Math.sin(i * 1.257) * 0.085,
        );
      k.add(ball(0.055, 1, 0.8, 1, 6), 0xff9a2e, x, h + 0.02, z);
    }
    return k.geo();
  },
  tuft(d = 1) {
    const k = new Kit();
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05,
        h = 0.3 + (i % 3) * 0.09,
        g = new THREE.ConeGeometry(0.045, h, 3, 2, true);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const t = (p.getY(j) + h / 2) / h;
        p.setXYZ(j, p.getX(j) + t * t * 0.16, p.getY(j) + h / 2, p.getZ(j));
      }
      const n = g.attributes.normal;
      for (let j = 0; j < n.count; j++) n.setXYZ(j, 0, 1, 0);
      k.add(
        g,
        i % 2 ? 0x57bd2c : 0x74d438,
        Math.cos(a) * 0.07,
        0,
        Math.sin(a) * 0.07,
        0,
        -a,
      );
    }
    return k.geo();
  },
  cloud(d = 1) {
    const k = new Kit();
    for (const [x, y, z, r] of [
      [0, 0, 0, 1],
      [1.05, -0.12, 0.1, 0.75],
      [-1.05, -0.1, 0, 0.8],
      [0.45, 0.42, -0.1, 0.72],
      [-0.4, 0.38, 0.15, 0.66],
      [1.75, -0.3, 0, 0.42],
      [-1.8, -0.3, 0, 0.45],
    ])
      k.add(ball(r, 1, 0.8, 0.9, q(20, d)), 0xffffff, x, y, z);
    return k.geo();
  },
};
