// Every model in the game is sculpted here from rounded shapes, so it all shares one cartoon style.
import * as THREE from "three";
import {
  Vector3,
  Kit,
  TOON_MATERIAL,
  INK_MATERIAL,
  INK,
  toonMaterial,
  inkMaterial,
  roundedBox,
  ball,
  roundedCylinder,
  lathe,
  torus,
  tube,
  slab,
  signTexture,
  seededRandom,
  addSmoothNormals,
} from "./toon.js";

const WHITE = 0xffffff,
  WOOD = 0xb9743c,
  DARK_WOOD = 0x8f5429,
  METAL = 0xb8c4d8,
  DARK = 0x4a4560,
  RED = 0xff5a4d,
  YELLOW = 0xffc933,
  BLUE = 0x3fa9f5,
  TEAL = 0x2fc7b0,
  CREAM = 0xfff1d6;
const groupOf = (...children) => {
  const group = new THREE.Group();
  group.add(...children);
  return group;
};
const glow = (color) => new THREE.MeshBasicMaterial({ color: color });
function sign(text, width, height, background, foreground, fontSize) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: signTexture(
        text,
        background,
        foreground,
        512,
        Math.round((512 * height) / width),
        fontSize,
      ),
    }),
  );
  return mesh;
}

export function person(look) {
  // a round little shopkeeper
  const kit = new Kit();
  kit.add(
    lathe([
      [0, 0.12],
      [0.42, 0.15],
      [0.52, 0.5],
      [0.42, 0.95],
      [0.2, 1.15],
      [0, 1.18],
    ]),
    look.shirt,
  );
  if (look.apron)
    kit.add(
      lathe([
        [0, 0.14],
        [0.45, 0.17],
        [0.55, 0.5],
        [0.46, 0.85],
        [0, 0.86],
      ]).scale(1, 1, 1),
      look.apron,
      0,
      0,
      0.03,
    );
  kit
    .add(ball(0.2, 1, 0.6, 1.4), DARK, -0.2, 0.1, 0.06)
    .add(ball(0.2, 1, 0.6, 1.4), DARK, 0.2, 0.1, 0.06);
  kit.add(ball(0.42, 1, 0.95, 0.95), look.skin, 0, 1.5, 0);
  kit.add(
    ball(0.09),
    new THREE.Color(look.skin).multiplyScalar(0.85),
    0,
    1.46,
    0.42,
  );
  for (const side of [-1, 1]) {
    kit
      .add(ball(0.1, 1, 1.25, 0.5), WHITE, side * 0.15, 1.6, 0.35)
      .add(ball(0.05, 1, 1.2, 0.5), INK, side * 0.14, 1.59, 0.41);
    kit
      .add(
        tube(
          [
            [side * 0.4, 0.95, 0],
            [side * 0.62, 0.75, 0.12],
            [side * 0.55, 0.55, 0.32],
          ],
          0.11,
        ),
        look.shirt,
      )
      .add(ball(0.15), look.glove || look.skin, side * 0.52, 0.52, 0.38);
    kit.add(ball(0.09, 1, 1.2, 0.6), look.skin, side * 0.42, 1.5, 0);
    kit.add(
      tube(
        [
          [side * 0.06, 1.76, 0.36],
          [side * 0.15, 1.8, 0.36],
          [side * 0.25, 1.75, 0.32],
        ],
        0.028,
      ),
      look.hair,
    );
  }
  if (look.beard) {
    kit
      .add(ball(0.36, 1.05, 1.1, 0.7), look.hair, 0, 1.2, 0.2)
      .add(ball(0.2, 1, 1.2, 0.8), look.hair, 0, 0.95, 0.32);
    for (const side of [-1, 1])
      kit.add(
        ball(0.13, 1.6, 0.7, 0.8),
        new THREE.Color(look.hair).multiplyScalar(1.15),
        side * 0.13,
        1.36,
        0.42,
        0,
        0,
        side * -0.3,
      );
  }
  if (look.cap)
    kit
      .add(ball(0.44, 1.02, 0.7, 1.02), look.cap, 0, 1.68, -0.02)
      .add(ball(0.3, 1.1, 0.16, 1), look.cap, 0, 1.72, 0.4);
  if (look.goggles) {
    kit.add(torus(0.41, 0.05), DARK, 0, 1.8, 0, 0.15);
    for (const side of [-1, 1])
      kit
        .add(torus(0.12, 0.045), YELLOW, side * 0.15, 1.86, 0.36, 1.35)
        .add(ball(0.11, 1, 1, 0.4), 0x9fe8ff, side * 0.15, 1.86, 0.36, -0.2);
    for (let i = 0; i < 7; i++)
      kit.add(
        ball(0.16),
        look.hair,
        Math.cos(i * 0.9) * 0.27,
        1.98 + Math.sin(i * 1.7) * 0.05,
        Math.sin(i * 0.9) * 0.22 - 0.08,
      );
  }
  return kit.mesh();
}

export function forge() {
  const kit = new Kit(),
    LIGHT_STONE = 0x9a93b5,
    DARK_STONE = 0x857da3;
  kit.add(roundedBox(7.4, 0.5, 6.4, 0.2), 0x6e6788, 0, 0.1, 0);
  const random = seededRandom(4); // chunky stone walls
  for (let row = 0; row < 5; row++)
    for (const [count, placeStone] of [
      [5, (i) => [-2.6 + i * 1.3, -2.6, 0]],
      [4, (i) => [-3.1, -1.95 + i * 1.25, 1]],
      [4, (i) => [3.1, -1.95 + i * 1.25, 1]],
    ])
      for (let i = 0; i < count; i++) {
        const [x, z, onSide] = placeStone(i);
        kit.add(
          roundedBox(onSide ? 0.75 : 1.32, 0.68, onSide ? 1.27 : 0.75, 0.16),
          random() < 0.5 ? LIGHT_STONE : DARK_STONE,
          x + (onSide ? 0 : (row % 2) * 0.16 - 0.08),
          0.65 + row * 0.63,
          z + (onSide ? (row % 2) * 0.14 - 0.07 : 0),
        );
      }
  for (const x of [-3, 3])
    kit.add(roundedCylinder(0.24, 3.2), DARK_WOOD, x, 0.3, 2.5);
  kit.add(roundedBox(7, 0.4, 0.45, 0.12), DARK_WOOD, 0, 3.4, 2.5);
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++)
      kit.add(
        roundedBox(8.2, 0.3, 1.05, 0.13),
        i % 2 ? 0xd9503f : 0xef6a50,
        0,
        3.75 + (4 - i) * 0.42,
        side * (0.35 + i * 0.8),
        side * 0.48,
      );
  kit.add(roundedBox(8.3, 0.36, 0.5, 0.16), 0xb93f35, 0, 5.62, 0);
  kit
    .add(roundedBox(1.6, 6.6, 1.6, 0.22), DARK_STONE, 1.9, 3.3, -1.7)
    .add(roundedBox(1.95, 0.5, 1.95, 0.2), LIGHT_STONE, 1.9, 6.6, -1.7);
  kit
    .add(roundedBox(2.6, 1.7, 1.5, 0.3), LIGHT_STONE, 1.6, 1.1, -1.5)
    .add(ball(0.75, 1.2, 0.5, 0.6), DARK, 1.6, 1.5, -0.75);
  // anvil and stump, barrels
  kit
    .add(roundedCylinder(0.55, 0.65), WOOD, -0.9, 0.3, 1.1)
    .add(roundedBox(0.5, 0.3, 0.4, 0.1), DARK, -0.9, 1.05, 1.1)
    .add(roundedBox(1.25, 0.34, 0.5, 0.13), 0x6b6785, -0.9, 1.32, 1.1)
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
    kit
      .add(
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
  kit
    .add(roundedBox(4.6, 1.2, 0.26, 0.12), DARK_WOOD, -1, 6, 1.1)
    .add(roundedCylinder(0.1, 1.6), DARK_WOOD, -2.6, 4.6, 1)
    .add(roundedCylinder(0.1, 1.6), DARK_WOOD, 0.6, 4.6, 1);
  const group = groupOf(kit.mesh());
  const nameSign = sign("RUSTY'S FORGE", 4.1, 0.86, "#7a4522", "#ffd34d", 62);
  nameSign.position.set(-1, 6, 1.25);
  group.add(nameSign);
  const fire = new THREE.Mesh(ball(0.6, 1.2, 0.42, 0.5), glow(0xff9a2e));
  fire.position.set(1.6, 1.48, -0.55);
  const core = new THREE.Mesh(ball(0.36, 1.2, 0.42, 0.5), glow(0xffe36b));
  core.position.set(1.6, 1.44, -0.35);
  group.add(fire, core);
  const light = new THREE.PointLight(0xff8a3a, 30, 9);
  light.position.set(1.5, 1.7, 0.4);
  group.add(light);
  group.userData = {
    fire: [fire, core],
    light: light,
    chimney: new Vector3(1.9, 7, -1.7),
  };
  const npc = person({
    shirt: 0x8a4a35,
    apron: 0x5a4a5e,
    skin: 0xffb98a,
    hair: 0xe8713a,
    beard: true,
    glove: DARK,
  });
  npc.position.set(0.5, 0.35, 1.9);
  group.add(npc);
  group.userData.npc = npc;
  return group;
}

export function shop() {
  const kit = new Kit(),
    panelCount = 9;
  kit.add(roundedBox(8.2, 0.5, 7, 0.2), 0x6e7f9c, 0, 0.1, 0);
  for (let i = 0; i < panelCount; i++) {
    const angle = (i / (panelCount - 1)) * Math.PI;
    kit.add(
      roundedBox(1.55, 0.3, 6, 0.13),
      i % 2 ? 0x49b7e8 : 0x5fcbf5,
      -Math.cos(angle) * 3.7,
      0.4 + Math.sin(angle) * 3.9,
      -0.4,
      0,
      0,
      Math.PI / 2 - angle,
    );
  }
  const backWall = new THREE.Shape();
  backWall.absarc(0, 0, 3.7, 0, Math.PI);
  kit.add(
    new THREE.ExtrudeGeometry(backWall, {
      depth: 0.2,
      bevelEnabled: false,
      curveSegments: 24,
    }).scale(1, 1.05, 1),
    0xe9f3fb,
    0,
    0.3,
    -3.3,
  );
  kit
    .add(roundedBox(5, 0.95, 0.8, 0.16), WOOD, 0, 0.75, 2.2)
    .add(roundedBox(5.3, 0.2, 1.05, 0.09), CREAM, 0, 1.3, 2.2);
  for (let i = 0; i < 8; i++)
    kit
      .add(
        roundedBox(0.72, 0.2, 1.7, 0.09),
        i % 2 ? WHITE : RED,
        -2.52 + i * 0.72,
        3.15,
        3,
        0.42,
      )
      .add(
        ball(0.33, 1.06, 0.5, 0.3),
        i % 2 ? WHITE : RED,
        -2.52 + i * 0.72,
        2.75,
        3.78,
      );
  for (const x of [-2.7, 2.7])
    kit.add(roundedCylinder(0.12, 2.8), METAL, x, 0.3, 3.5);
  // crates, a ringed planet ornament and a spare rocket out front
  kit
    .add(roundedBox(1.1, 1.1, 1.1, 0.12), WOOD, 4.7, 0.55, 1.2, 0, 0.3)
    .add(roundedBox(0.85, 0.85, 0.85, 0.1), 0xd48f4e, 4.6, 1.5, 1.2, 0, -0.2)
    .add(roundedBox(0.95, 0.95, 0.95, 0.1), DARK_WOOD, 5.2, 0.45, 2.4, 0, 0.7);
  kit
    .add(roundedCylinder(0.14, 1.6), METAL, 0, 4.2, 0)
    .add(ball(0.85), YELLOW, 0, 6.3, 0)
    .add(torus(1.4, 0.13), 0xff7ab8, 0, 6.3, 0, 0.35, 0, 0.25);
  kit.add(roundedBox(4.8, 1.1, 0.24, 0.12), 0x2a5f9e, 0, 4.15, 2.75);
  const group = groupOf(kit.mesh());
  const nameSign = sign("ROCKET SHOP", 4.5, 0.84, "#2f6fb5", "#ffffff", 70);
  nameSign.position.set(0, 4.15, 2.89);
  group.add(nameSign);
  const npc = person({
    shirt: 0xf4f7ff,
    skin: 0x9a6242,
    hair: 0x7a4dd0,
    goggles: true,
    glove: TEAL,
  });
  npc.position.set(-0.6, 0.35, 1.2);
  group.add(npc);
  group.userData = { npc };
  // display plinth where the rocket stands until a pad exists
  const plinth = new Kit()
    .add(roundedCylinder(1.5, 0.35), 0x5a6a86)
    .add(roundedCylinder(1.25, 0.2), YELLOW, 0, 0.35, 0)
    .mesh();
  plinth.position.set(-6.2, 0, 2.6);
  group.add(plinth);
  return group;
}

export function pad(level) {
  const kit = new Kit();
  if (level === 0) {
    // taped-off building site
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * 6.283 + 0.4,
        nextAngle = ((i + 1) / 8) * 6.283 + 0.4,
        x = Math.cos(angle) * 4.5,
        z = Math.sin(angle) * 4.5;
      kit
        .add(roundedCylinder(0.12, 1.1), i % 2 ? RED : WHITE, x, 0, z)
        .add(ball(0.17), YELLOW, x, 1.15, z);
      kit.add(
        tube(
          [
            [x, 0.85, z],
            [
              (x + Math.cos(nextAngle) * 4.5) / 2,
              0.62,
              (z + Math.sin(nextAngle) * 4.5) / 2,
            ],
            [Math.cos(nextAngle) * 4.5, 0.85, Math.sin(nextAngle) * 4.5],
          ],
          0.045,
          10,
        ),
        YELLOW,
      );
    }
    kit
      .add(roundedBox(1.2, 0.8, 1.2, 0.12), WOOD, 1.8, 0.4, -1.2, 0, 0.5)
      .add(roundedBox(2.6, 0.16, 0.5, 0.06), DARK_WOOD, -1.2, 0.1, 0.8, 0, 0.7)
      .add(roundedBox(2.6, 0.16, 0.5, 0.06), WOOD, -1, 0.26, 1, 0, 0.3);
    kit
      .add(roundedCylinder(0.09, 1.7), DARK_WOOD, 0, 0, -4.2)
      .add(roundedBox(2.7, 1, 0.16, 0.08), WOOD, 0, 1.9, -4.2);
    const group = groupOf(kit.mesh()),
      nameSign = sign("LAUNCH SITE", 2.5, 0.8, "#b9743c", "#fff1d6", 80);
    nameSign.position.set(0, 1.9, -4.3);
    nameSign.rotation.y = Math.PI;
    group.add(nameSign);
    return group;
  }
  if (level === 1) {
    for (let i = 0; i < 7; i++)
      kit.add(
        roundedBox(0.72, 0.18, 5.2, 0.07),
        i % 2 ? WOOD : 0xc98548,
        -2.34 + i * 0.78,
        0.62,
        0,
      );
    for (const z of [-2, 0, 2])
      kit.add(roundedBox(5.4, 0.46, 0.5, 0.1), DARK_WOOD, 0, 0.3, z);
    kit
      .add(roundedCylinder(0.1, 2.4), DARK_WOOD, 1.5, 0.7, -0.4)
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
      .add(roundedCylinder(0.35, 0.18), RED, 2, 0.72, 1.6)
      .add(ball(0.16, 1, 0.7, 1), YELLOW, 2, 0.95, 1.6);
    kit.add(
      slab(
        [
          [0, 0],
          [0.9, 0.25],
          [0, 0.5],
        ],
        0.04,
      ),
      YELLOW,
      1.5,
      2.5,
      -0.4,
    );
  }
  if (level >= 2) {
    kit
      .add(roundedCylinder(5.6, 0.7, 5.3, 0.2, 40), 0xa7aec4)
      .add(torus(4.6, 0.09, 48), YELLOW, 0, 0.72, 0)
      .add(roundedCylinder(1.7, 0.2, 1.5, 0.08), DARK, 0, 0.68, 0);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * 6.283;
      kit.add(
        roundedBox(0.9, 0.08, 0.36, 0.03),
        i % 2 ? INK : YELLOW,
        Math.cos(angle) * 5,
        0.71,
        Math.sin(angle) * 5,
        0,
        -angle + Math.PI / 2,
      );
    }
    if (level === 2)
      for (const side of [-1, 1])
        kit
          .add(roundedCylinder(0.16, 4), RED, side * 2, 0.7, -1)
          .add(ball(0.25), YELLOW, side * 2, 4.8, -1)
          .add(
            tube(
              [
                [side * 2, 3.8, -1],
                [side * 1.5, 3.7, -0.6],
                [side * 0.95, 3.4, 0],
              ],
              0.09,
            ),
            METAL,
          );
  }
  const group = new THREE.Group();
  if (level === 3) {
    const towerHeight = 17,
      TOWER_RED = 0xf0503f;
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      kit.add(roundedCylinder(0.17, towerHeight), TOWER_RED, 3.6 + x, 0.6, z);
    for (let y = 1; y < towerHeight; y += 2) {
      for (const z of [-1, 1])
        kit.add(
          tube(
            [
              [2.6, y, z],
              [4.6, y + 2, z],
            ],
            0.09,
            2,
          ),
          y % 4 === 1 ? WHITE : TOWER_RED,
        );
      for (const x of [2.6, 4.6])
        kit.add(
          tube(
            [
              [x, y, -1],
              [x, y + 2, 1],
            ],
            0.09,
            2,
          ),
          y % 4 === 1 ? TOWER_RED : WHITE,
        );
      kit.add(
        roundedBox(2.3, 0.14, 2.3, 0.06),
        y % 4 === 1 ? TOWER_RED : WHITE,
        3.6,
        y + 2,
        0,
      );
    }
    kit
      .add(roundedBox(1.7, 0.3, 0.5, 0.1), YELLOW, 1.95, 6, 0)
      .add(roundedBox(1.5, 0.3, 0.5, 0.1), YELLOW, 2, 11, 0)
      .add(roundedCylinder(0.1, 3), METAL, 3.6, towerHeight + 0.6, 0)
      .add(ball(0.3), YELLOW, 3.6, towerHeight + 3.7, 0);
    for (const z of [-3.4, 3.4])
      kit
        .add(roundedCylinder(0.18, 2.5), METAL, -3, 0.6, z)
        .add(
          roundedBox(0.9, 0.7, 0.5, 0.14),
          DARK,
          -3,
          3.3,
          z,
          0,
          z > 0 ? 2.3 : 0.8,
          0,
        )
        .add(ball(0.24, 1.2, 1, 0.5), 0xfff3a8, -2.8, 3.3, z * 0.94);
    kit
      .add(ball(1.5), CREAM, -5.2, 2.3, -4.6)
      .add(roundedCylinder(1, 1), DARK, -5.2, 0, -4.6)
      .add(torus(1.52, 0.1), RED, -5.2, 2.3, -4.6);
  }
  group.add(kit.mesh());
  return group;
}
export const PAD_TOP = [0.05, 0.72, 0.9, 0.9];

// ---- Rockets ----
const BODY_SIZES = [
  // radius, length
  { radius: 0.3, height: 1.0 },
  { radius: 0.42, height: 1.5 },
  { radius: 0.62, height: 3.0 },
  { radius: 0.95, height: 5.6 },
  { radius: 1.15, height: 8.6 },
];
const FIN_HEIGHTS = [0.45, 0.7, 1.2, 2.1, 3.2];
function finShape(tier, radius) {
  const height = FIN_HEIGHTS[tier],
    kit = new Kit(),
    width = radius * [1.1, 1, 1.05, 0.95, 1.25][tier];
  const color = [0xc79a63, YELLOW, WHITE, RED, 0xff6fae][tier];
  const outline =
    tier === 4
      ? [
          [0, 0.1],
          [width * 0.5, -0.35 * height * 0.4],
          [width, -height * 0.18],
          [width * 0.95, height * 0.1],
          [0, height],
        ]
      : [
          [0, 0],
          [width, -height * 0.15],
          [width, height * 0.35],
          [0, height],
        ];
  kit.add(slab(outline, 0.045 + tier * 0.012, 0.03 + tier * 0.008), color);
  if (tier === 1)
    for (let i = 1; i < 6; i++)
      kit.add(
        roundedBox(width * (i % 2 ? 0.3 : 0.5), 0.02, 0.12, 0.01),
        INK,
        width * 0.8,
        i * height * 0.07 - 0.02,
        0,
      );
  if (tier === 2)
    kit
      .add(
        roundedCylinder(width * 0.34, 0.16),
        RED,
        width * 0.55,
        height * 0.24,
        -0.08,
        Math.PI / 2,
      )
      .add(
        roundedBox(width * 0.4, 0.09, 0.2, 0.03),
        WHITE,
        width * 0.55,
        height * 0.24,
        0,
      );
  if (tier === 4)
    kit
      .add(roundedCylinder(0.13, height * 0.5), METAL, width, -height * 0.25, 0)
      .add(ball(0.13, 1, 2, 1), YELLOW, width, height * 0.27, 0);
  return kit;
}
// fit = { nose, body, engine, fins, boost } tiers, -1 means empty.
export function rocket(fit) {
  const group = new THREE.Group(),
    tier = fit.body,
    body = BODY_SIZES[Math.max(0, tier)],
    radius = body.radius,
    kit = new Kit(),
    engine = fit.engine,
    legs = engine < 0 ? 0.1 : [0.28, 0.36, 0.7, 1.3, 1.6][engine];
  let y = legs;
  const clear = [];
  if (tier < 0)
    kit
      .add(torus(radius, 0.03), 0xb0b8d0, 0, y + body.height, 0)
      .add(torus(radius, 0.03), 0xb0b8d0, 0, y, 0);
  if (tier === 0) {
    const bottle = lathe(
      [
        [0, 0.02],
        [radius * 0.7, 0],
        [radius, 0.12],
        [radius * 0.93, 0.38],
        [radius, 0.55],
        [radius * 0.9, 0.78],
        [radius * 0.45, 0.95],
        [radius * 0.34, 1.0],
      ],
      32,
    ); // upside down in spirit
    const bottleMesh = new THREE.Mesh(
      addSmoothNormals(bottle),
      toonMaterial({
        color: 0xa8ecff,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    bottleMesh.position.y = y;
    bottleMesh.add(new THREE.Mesh(bottle, INK_MATERIAL));
    bottleMesh.renderOrder = 2;
    clear.push(bottleMesh);
    kit
      .add(
        lathe([
          [0, 0.04],
          [radius * 0.66, 0.03],
          [radius * 0.93, 0.13],
          [radius * 0.87, 0.38],
          [radius * 0.9, 0.46],
          [0, 0.46],
        ]),
        0x3f9df5,
        0,
        y,
        0,
      )
      .add(
        roundedCylinder(radius * 0.985, 0.2, radius * 0.95, 0.02),
        RED,
        0,
        y + 0.5,
        0,
      )
      .add(
        roundedCylinder(radius * 1, 0.05, radius, 0.01),
        WHITE,
        0,
        y + 0.58,
        0,
      );
  }
  if (tier === 1) {
    kit
      .add(roundedCylinder(radius, body.height, radius, 0.05), METAL, 0, y, 0)
      .add(
        roundedCylinder(radius * 1.02, body.height * 0.7, radius * 1.02, 0.02),
        RED,
        0,
        y + body.height * 0.15,
        0,
      )
      .add(
        roundedCylinder(radius * 1.03, body.height * 0.26, radius * 1.03, 0.02),
        CREAM,
        0,
        y + body.height * 0.3,
        0,
      );
    for (const fraction of [0.03, 0.12, 0.88, 0.97])
      kit.add(torus(radius, 0.028), 0xd8e0ee, 0, y + body.height * fraction, 0);
    kit
      .add(
        ball(0.2, 1, 1, 0.35),
        0xff7a45,
        0,
        y + body.height * 0.44,
        radius * 1.0,
      )
      .add(
        ball(0.07, 1.6, 0.6, 0.5),
        0x4fb84a,
        0,
        y + body.height * 0.56,
        radius * 1.02,
      );
  }
  if (tier === 2)
    for (let i = 0; i < 3; i++) {
      const drumY = y + i,
        color = [0xe98a2e, 0x3d8fd0, 0xe98a2e][i];
      kit.add(roundedCylinder(radius, 0.98, radius, 0.06), color, 0, drumY, 0);
      for (const ringY of [0.05, 0.35, 0.65, 0.94])
        kit.add(
          torus(radius * 1.01, 0.035),
          new THREE.Color(color).multiplyScalar(0.8),
          0,
          drumY + ringY,
          0,
        );
      if (i)
        kit
          .add(
            roundedCylinder(radius * 1.05, 0.16, radius * 1.05, 0.03),
            0xcfd3dd,
            0,
            drumY - 0.09,
            0,
          )
          .add(
            roundedBox(0.3, 0.17, 0.1, 0.02),
            0xb7bccb,
            0.1 * i,
            drumY - 0.01,
            radius * 1.03,
            0,
            0,
            0.3,
          );
    }
  if (tier === 3) {
    kit
      .add(
        roundedCylinder(radius, body.height, radius, 0.12, 40),
        0xf2f4fa,
        0,
        y,
        0,
      )
      .add(
        roundedCylinder(radius * 1.015, 0.9, radius * 1.015, 0.03, 40),
        RED,
        0,
        y + 0.6,
        0,
      )
      .add(
        roundedCylinder(radius * 1.015, 0.35, radius * 1.015, 0.03, 40),
        RED,
        0,
        y + body.height - 0.9,
        0,
      );
    for (const rivetY of [0.5, 1.55, 3.1, body.height - 1])
      for (let i = 0; i < 14; i++)
        kit.add(
          ball(0.05, 1, 1, 1, 8),
          0x8c96b0,
          Math.cos((i / 14) * 6.283) * radius,
          y + rivetY,
          Math.sin((i / 14) * 6.283) * radius,
        );
    kit
      .add(
        tube(
          [
            [radius * 0.8, y + 0.4, radius * 0.75],
            [radius * 0.82, y + 2, radius * 0.78],
            [radius * 0.8, y + body.height - 0.5, radius * 0.75],
          ],
          0.09,
        ),
        METAL,
      )
      .add(torus(0.34, 0.08), DARK, 0, y + 3.9, radius * 0.98, Math.PI / 2)
      .add(ball(0.32, 1, 1, 0.3), 0x7fdcff, 0, y + 3.9, radius * 0.97);
  }
  if (tier === 4) {
    kit
      .add(
        lathe(
          [
            [0, 0],
            [radius * 0.8, 0],
            [radius * 1.02, 0.9],
            [radius * 1.08, 3],
            [radius * 1.02, 6],
            [radius * 0.86, body.height],
            [0, body.height],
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
            [radius * 0.8, 0.01],
            [radius * 1.045, 0.9],
            [radius * 1.105, 2.4],
            [radius * 1.04, 2.5],
          ],
          44,
        ),
        0x5a4fd8,
        0,
        y,
        0,
      )
      .add(torus(radius * 1.1, 0.07, 44), YELLOW, 0, y + 2.52, 0)
      .add(torus(radius * 1.0, 0.07, 44), YELLOW, 0, y + 6.6, 0);
    for (let i = 0; i < 3; i++)
      kit
        .add(
          torus(0.36, 0.09),
          YELLOW,
          0,
          y + 3.7 + i * 1.05,
          radius * 1.06,
          Math.PI / 2,
        )
        .add(
          ball(0.33, 1, 1, 0.3),
          0x7fdcff,
          0,
          y + 3.7 + i * 1.05,
          radius * 1.05,
        );
    for (const side of [-1, 1])
      kit.add(
        lathe([
          [0, 0],
          [0.24, 0.2],
          [0.26, 1.4],
          [0, 2.1],
        ]),
        0x5a4fd8,
        side * radius * 1.04,
        y + 3.2,
        0,
      );
  }
  const top = y + (tier === 0 ? 1.0 : body.height),
    shoulderRadius = tier === 4 ? radius * 0.88 : radius;
  if (fit.nose >= 0) {
    const nose = fit.nose,
      noseRadius = tier === 0 ? radius * 0.75 : shoulderRadius,
      noseY = tier === 0 ? top - 0.14 : top;
    if (nose === 0) {
      kit
        .add(
          new THREE.ConeGeometry(noseRadius, noseRadius * 2.4, 28),
          0xff6fae,
          0,
          noseY + noseRadius * 1.2,
          0,
        )
        .add(ball(noseRadius * 0.26), YELLOW, 0, noseY + noseRadius * 2.45, 0);
      for (let i = 0; i < 9; i++) {
        const fraction = 0.15 + (i % 3) * 0.24,
          angle = i * 2.2;
        kit.add(
          ball(noseRadius * 0.13, 1, 1, 0.5, 10),
          i % 2 ? 0x6fe0ff : YELLOW,
          Math.sin(angle) * noseRadius * (1 - fraction),
          noseY + noseRadius * 2.4 * fraction,
          Math.cos(angle) * noseRadius * (1 - fraction),
          0,
          angle,
        );
      }
    }
    if (nose === 1)
      kit
        .add(
          lathe([
            [noseRadius * 1.08, 0],
            [noseRadius * 1.05, 0.08],
            [noseRadius * 0.3, noseRadius * 1.1],
            [noseRadius * 0.16, noseRadius * 2.1],
            [0, noseRadius * 2.12],
          ]),
          0xd5deec,
          0,
          noseY,
          0,
        )
        .add(torus(noseRadius * 1.05, 0.03), 0x9fb0cc, 0, noseY + 0.03, 0);
    if (nose === 2)
      kit
        .add(
          roundedBox(
            noseRadius * 2.3,
            noseRadius * 0.22,
            noseRadius * 2.3,
            noseRadius * 0.08,
          ),
          0x3a3550,
          0,
          noseY + noseRadius * 0.1,
          0,
        )
        .add(
          roundedCylinder(
            noseRadius * 0.92,
            noseRadius * 2.4,
            noseRadius * 0.14,
            0.05,
          ),
          0xff7a2e,
          0,
          noseY + noseRadius * 0.18,
          0,
        )
        .add(
          roundedCylinder(
            noseRadius * 0.76,
            noseRadius * 0.5,
            noseRadius * 0.6,
            0.02,
          ),
          WHITE,
          0,
          noseY + noseRadius * 0.8,
          0,
        )
        .add(
          roundedCylinder(
            noseRadius * 0.45,
            noseRadius * 0.35,
            noseRadius * 0.34,
            0.02,
          ),
          WHITE,
          0,
          noseY + noseRadius * 1.75,
          0,
        );
    if (nose === 3)
      kit
        .add(
          roundedCylinder(
            noseRadius,
            noseRadius * 1.5,
            noseRadius * 0.45,
            noseRadius * 0.12,
            36,
          ),
          0x4a4f6e,
          0,
          noseY,
          0,
        )
        .add(torus(noseRadius * 1.0, 0.07, 36), METAL, 0, noseY + 0.06, 0)
        .add(
          ball(noseRadius * 0.45, 1, 0.7, 1),
          0xf2f4fa,
          0,
          noseY + noseRadius * 1.45,
          0,
        )
        .add(
          ball(noseRadius * 0.3, 1, 0.85, 0.35),
          0x7fdcff,
          0,
          noseY + noseRadius * 0.75,
          noseRadius * 0.72,
          -0.35,
        )
        .add(
          roundedCylinder(0.05, noseRadius * 0.9),
          METAL,
          0,
          noseY + noseRadius * 1.6,
          0,
        )
        .add(ball(0.1), RED, 0, noseY + noseRadius * 2.55, 0);
    if (nose === 4)
      kit
        .add(
          lathe(
            [
              [noseRadius, 0],
              [noseRadius * 0.97, noseRadius * 0.6],
              [noseRadius * 0.7, noseRadius * 1.8],
              [noseRadius * 0.25, noseRadius * 2.8],
              [0, noseRadius * 3.05],
            ],
            40,
          ),
          0x5a4fd8,
          0,
          noseY,
          0,
        )
        .add(
          ball(noseRadius * 0.72, 0.9, 1.5, 0.75),
          0x7fe6ff,
          0,
          noseY + noseRadius * 1.05,
          noseRadius * 0.34,
          -0.16,
        )
        .add(torus(noseRadius * 1.0, 0.07, 40), YELLOW, 0, noseY + 0.05, 0)
        .add(
          roundedCylinder(0.05, noseRadius * 0.9),
          YELLOW,
          0,
          noseY + noseRadius * 2.95,
          0,
        );
  }
  const flames = [];
  if (engine >= 0) {
    if (engine === 0)
      kit
        .add(
          roundedCylinder(radius * 0.32, 0.2, radius * 0.42, 0.03),
          YELLOW,
          0,
          y - 0.18,
          0,
        )
        .add(
          tube(
            [
              [radius * 0.3, y - 0.1, 0],
              [radius * 1.3, y - 0.18, 0.1],
              [radius * 1.7, y - 0.2, 0.1],
            ],
            0.035,
          ),
          DARK,
        )
        .add(roundedCylinder(0.05, 0.5), BLUE, radius * 1.75, y - 0.27, 0.1)
        .add(
          roundedBox(0.3, 0.05, 0.07, 0.02),
          DARK,
          radius * 1.75,
          y + 0.33,
          0.1,
        );
    if (engine === 1)
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * 6.283,
          color = [RED, YELLOW, BLUE, 0xff6fae, TEAL, 0x9a6bff][i];
        kit.add(
          roundedCylinder(0.11, 0.34),
          color,
          Math.cos(angle) * radius * 0.55,
          y - 0.32,
          Math.sin(angle) * radius * 0.55,
        );
      }
    if (engine === 1)
      kit.add(torus(radius * 0.82, 0.035), WOOD, 0, y - 0.14, 0);
    if (engine === 2)
      kit
        .add(roundedCylinder(radius * 0.55, 0.3), DARK, 0, y - 0.26, 0)
        .add(
          roundedCylinder(radius * 0.72, 0.42, radius * 0.34, 0.05),
          0xc77a3c,
          0,
          y - 0.66,
          0,
        )
        .add(
          tube(
            [
              [radius * 0.5, y - 0.15, 0],
              [radius * 0.95, y - 0.25, 0],
              [radius * 0.8, y + 0.1, 0],
            ],
            0.06,
          ),
          0xc77a3c,
        );
    if (engine === 3)
      kit
        .add(roundedCylinder(radius * 0.7, 0.4), DARK, 0, y - 0.36, 0)
        .add(
          lathe([
            [radius * 0.82, 0],
            [radius * 0.7, 0.35],
            [radius * 0.4, 0.75],
            [radius * 0.32, 0.95],
            [0, 0.95],
          ]),
          0x7d86a3,
          0,
          y - 1.2,
          0,
        )
        .add(torus(radius * 0.8, 0.06), 0xc77a3c, 0, y - 1.16, 0)
        .add(torus(radius * 0.62, 0.05), 0xc77a3c, 0, y - 0.8, 0);
    if (engine === 4)
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * 6.283 + 0.5,
          x = Math.cos(angle) * radius * 0.62,
          z = Math.sin(angle) * radius * 0.62;
        kit
          .add(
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
          .add(torus(0.44, 0.09), YELLOW, x, y - 1.4, z)
          .add(torus(0.53, 0.05), METAL, x, y - 0.75, z);
      }
    const flamePlaces =
      engine === 4
        ? [0, 1, 2].map((i) => [
            Math.cos((i / 3) * 6.283 + 0.5) * radius * 0.62,
            Math.sin((i / 3) * 6.283 + 0.5) * radius * 0.62,
            0.42,
          ])
        : [[0, 0, radius * [0.3, 0.7, 0.62, 0.75][engine]]];
    for (const [x, z, scale] of flamePlaces) {
      const engineFlame = flame([0, 1, 1, 2, 3][engine]);
      engineFlame.scale.setScalar(scale);
      engineFlame.position.set(x, y - [0.15, 0.3, 0.62, 1.15, 1.4][engine], z);
      group.add(engineFlame);
      flames.push(engineFlame);
    }
  }
  if (fit.fins >= 0) {
    const fin = finShape(fit.fins, radius),
      geometry = fin.geometry(),
      finCount = 4;
    for (let i = 0; i < finCount; i++) {
      const mesh = new THREE.Mesh(geometry, TOON_MATERIAL);
      mesh.castShadow = true;
      mesh.add(new THREE.Mesh(geometry, INK_MATERIAL));
      mesh.rotation.y = (i / finCount) * 6.283 + Math.PI / 4;
      mesh.position.set(
        Math.cos(-mesh.rotation.y) * -0 + 0,
        y + (tier === 0 ? 0.08 : 0.1),
        0,
      );
      const pivot = new THREE.Group();
      pivot.rotation.y = mesh.rotation.y;
      mesh.rotation.y = 0;
      mesh.position.x = radius * 0.92;
      pivot.add(mesh);
      group.add(pivot);
    }
  }
  const boosters = [];
  if (fit.boost >= 2)
    for (const side of [-1, 1]) {
      const boosterTier = fit.boost,
        boosterKit = new Kit(),
        boosterRadius = radius * [0, 0, 0.4, 0.42, 0.46][boosterTier],
        boosterHeight = body.height * 0.55,
        boosterGroup = new THREE.Group();
      if (boosterTier === 2)
        boosterKit
          .add(
            lathe([
              [0, 0],
              [boosterRadius, 0.05],
              [boosterRadius, boosterHeight * 0.75],
              [boosterRadius * 0.5, boosterHeight * 0.92],
              [boosterRadius * 0.35, boosterHeight],
              [0, boosterHeight],
            ]),
            RED,
          )
          .add(
            roundedCylinder(boosterRadius * 0.6, 0.18),
            DARK,
            0,
            boosterHeight - 0.02,
            0,
          )
          .add(
            roundedCylinder(
              boosterRadius * 1.02,
              boosterHeight * 0.25,
              boosterRadius * 1.02,
              0.02,
            ),
            WHITE,
            0,
            boosterHeight * 0.3,
            0,
          );
      if (boosterTier === 3)
        boosterKit
          .add(
            roundedCylinder(boosterRadius, boosterHeight, boosterRadius, 0.06),
            0xf2f4fa,
          )
          .add(
            new THREE.ConeGeometry(boosterRadius, boosterRadius * 2, 24),
            RED,
            0,
            boosterHeight + boosterRadius,
            0,
          )
          .add(
            roundedCylinder(
              boosterRadius * 1.03,
              0.4,
              boosterRadius * 1.03,
              0.03,
            ),
            YELLOW,
            0,
            boosterHeight * 0.2,
            0,
          )
          .add(
            roundedCylinder(
              boosterRadius * 0.95,
              0.4,
              boosterRadius * 0.5,
              0.04,
            ),
            DARK,
            0,
            -0.35,
            0,
          );
      if (boosterTier === 4)
        boosterKit
          .add(
            lathe(
              [
                [boosterRadius * 0.7, 0],
                [boosterRadius, 0.7],
                [boosterRadius * 1.05, boosterHeight * 0.6],
                [boosterRadius * 0.6, boosterHeight * 0.95],
                [0, boosterHeight * 1.15],
              ],
              32,
            ),
            0xff6fae,
          )
          .add(torus(boosterRadius * 0.75, 0.09), YELLOW, 0, 0.05, 0)
          .add(
            torus(boosterRadius * 1.03, 0.06),
            YELLOW,
            0,
            boosterHeight * 0.5,
            0,
          );
      boosterKit
        .add(
          roundedBox(radius * 0.4, 0.16, 0.2, 0.05),
          DARK,
          -side * boosterRadius,
          boosterHeight * 0.3,
          0,
        )
        .add(
          roundedBox(radius * 0.4, 0.16, 0.2, 0.05),
          DARK,
          -side * boosterRadius,
          boosterHeight * 0.7,
          0,
        );
      boosterGroup.add(boosterKit.mesh());
      const boosterFlame = flame(boosterTier === 4 ? 3 : 1);
      boosterFlame.scale.setScalar(boosterRadius * 0.85);
      boosterFlame.position.y = boosterTier === 3 ? -0.3 : 0;
      boosterGroup.add(boosterFlame);
      boosterGroup.position.set(
        side * (radius * 1.06 + boosterRadius),
        y + 0.1,
        0,
      );
      group.add(boosterGroup);
      boosters.push({ model: boosterGroup, flame: boosterFlame, side });
    }
  if (kit.parts.length) group.add(kit.mesh());
  if (clear.length) group.add(...clear);
  const height = top + 0.6 + (fit.nose >= 0 ? shoulderRadius * 2.2 : 0);
  group.userData = { flames, boosters, radius, height, base: 0 };
  flames
    .concat(boosters.map((booster) => booster.flame))
    .forEach((flameMesh) => (flameMesh.visible = false));
  return group;
}
const FLAME_COLORS = [
  [0xbfefff, 0xffffff, 0x5fc4ff],
  [0xff8a1f, 0xffe25a, 0xff4a2e],
  [0xffa02e, 0xfff3a0, 0xff5a2e],
  [0x59c8ff, 0xffffff, 0x5a5fff],
];
const flameGeometry = lathe(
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
  const colors = FLAME_COLORS[kind],
    group = new THREE.Group();
  [
    [colors[2], 1],
    [colors[0], 0.76],
    [colors[1], 0.46],
  ].forEach(([color, scale], i) => {
    const mesh = new THREE.Mesh(
      flameGeometry,
      new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: i ? 1 : 0.8,
      }),
    );
    mesh.scale.set(scale, scale * (i ? 0.85 : 1), scale);
    mesh.renderOrder = 3 + i;
    mesh.material.depthWrite = false;
    group.add(mesh);
  });
  return group;
}

export function parachute() {
  const kit = new Kit(),
    panelCount = 10;
  for (let i = 0; i < panelCount; i++) {
    const panel = new THREE.SphereGeometry(
      1,
      6,
      10,
      (i / panelCount) * 6.283,
      6.283 / panelCount,
      0,
      1.45,
    );
    kit.add(panel, i % 2 ? WHITE : RED);
  }
  for (let i = 0; i < panelCount; i++) {
    const angle = (i / panelCount) * 6.283;
    kit.add(
      tube(
        [
          [Math.cos(angle) * 0.98, 0.12, Math.sin(angle) * 0.98],
          [Math.cos(angle) * 0.5, -0.8, Math.sin(angle) * 0.5],
          [0, -1.7, 0],
        ],
        0.012,
        4,
      ),
      DARK,
    );
  }
  const canopy = kit.mesh(
    true,
    toonMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  canopy.geometry.translate(0, 1.7, 0);
  return canopy;
}

// ---- First-person tools ----
export function tool(id) {
  const group = new THREE.Group(),
    kit = new Kit(),
    glove = (x, y, z) =>
      kit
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
        .add(torus(0.066, 0.02), WHITE, x + 0.012, y - 0.03, z + 0.1, 1.2);
  if (id === "shovel") {
    kit.add(roundedCylinder(0.024, 0.95), WOOD, 0, 0.12, 0.28, -1.15).add(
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
    kit
      .add(roundedCylinder(0.026, 0.85), WOOD, 0, 0.02, 0.1, -0.35)
      .add(roundedBox(0.1, 0.1, 0.13, 0.03), DARK, 0, 0.83, -0.19, -0.35);
    for (const side of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const along = i / 8,
          offset = side * along * 0.36;
        kit.add(
          ball(0.044 * (1 - along * 0.78), 1, 1, 1.9, 12),
          along > 0.8 ? WHITE : 0x8b97b5,
          0,
          0.83 - 0.12 * along * along + (side < 0 ? -0.1 : 0.06) * along,
          -0.19 + offset,
          side * along * 0.55,
        );
      }
    glove(0, 0.14, 0.06);
  }
  if (id === "drill") {
    kit
      .add(roundedBox(0.2, 0.22, 0.38, 0.06), YELLOW, 0, 0.18, 0)
      .add(roundedBox(0.21, 0.06, 0.24, 0.02), DARK, 0, 0.2, 0.02)
      .add(roundedCylinder(0.08, 0.12), DARK, 0, 0.18, -0.18, -Math.PI / 2)
      .add(roundedBox(0.07, 0.2, 0.09, 0.03), DARK, 0, 0.03, 0.1)
      .add(ball(0.03), RED, 0.09, 0.27, 0.1);
    glove(0, 0.02, 0.13);
  }
  if (id === "laser") {
    kit
      .add(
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
      .add(torus(0.12, 0.022), YELLOW, 0, 0.18, -0.03, Math.PI / 2)
      .add(torus(0.095, 0.022), YELLOW, 0, 0.18, -0.16, Math.PI / 2)
      .add(ball(0.05), 0x6ff5ff, 0, 0.18, -0.29)
      .add(roundedBox(0.07, 0.2, 0.09, 0.03), DARK, 0, 0.03, 0.1)
      .add(ball(0.06, 1, 0.6, 1.4), 0x6ff5ff, 0, 0.31, 0.02);
    glove(0, 0.02, 0.13);
  }
  group.add(kit.mesh(inkMaterial(1.6)));
  if (id === "drill") {
    const drillBit = new Kit().add(
      new THREE.ConeGeometry(0.095, 0.36, 20),
      0xc3cde0,
      0,
      0.18,
      0,
    );
    const groove = [];
    for (let i = 0; i < 30; i++) {
      const along = i / 29;
      groove.push([
        Math.cos(along * 18) * 0.095 * (1 - along),
        0.0 + along * 0.36,
        Math.sin(along * 18) * 0.095 * (1 - along),
      ]);
    }
    drillBit.add(tube(groove, 0.014, 70), 0x7f8bab);
    const drillMesh = drillBit.mesh(inkMaterial(1.6));
    drillMesh.rotation.x = -Math.PI / 2;
    drillMesh.position.set(0, 0.18, -0.29);
    group.add(drillMesh);
    group.userData.spin = drillMesh;
  }
  group.traverse((object) => {
    object.castShadow = false;
    object.receiveShadow = false;
  });
  return group;
}

// ---- Scenery (returned as geometries for instancing) ----
const segmentsFor = (segments, detail) =>
  Math.max(6, Math.round(segments * detail)); // segments at a given level of detail
export const scenery = {
  tree(detail = 1) {
    const kit = new Kit();
    kit.add(
      lathe(
        [
          [0, 0],
          [0.42, 0],
          [0.24, 0.5],
          [0.2, 1.6],
          [0.26, 2.4],
          [0, 2.4],
        ],
        segmentsFor(12, detail),
      ),
      0x9a5f38,
    );
    for (const [x, y, z, radius, color] of [
      [0, 3.1, 0, 1.25, 0x3fae3a],
      [0.85, 2.7, 0.25, 0.85, 0x369a38],
      [-0.8, 2.75, -0.2, 0.9, 0x44b83c],
      [0.1, 2.7, -0.85, 0.8, 0x369a38],
      [-0.1, 2.75, 0.85, 0.85, 0x4fc443],
      [0.15, 4.1, 0.1, 0.85, 0x5fd24b],
    ])
      kit.add(ball(radius, 1, 0.9, 1, segmentsFor(16, detail)), color, x, y, z);
    return kit.geometry();
  },
  pine(detail = 1) {
    const kit = new Kit();
    kit.add(
      roundedCylinder(0.2, 1, 0.2, 0.03, segmentsFor(12, detail)),
      0x8a5230,
    );
    [
      [1.35, 0.9, 1.5],
      [1.1, 1.8, 1.4],
      [0.78, 2.7, 1.4],
    ].forEach(([radius, y, height], i) =>
      kit.add(
        lathe(
          [
            [0, 0.12],
            [radius * 0.7, 0],
            [radius, 0.12],
            [radius * 0.6, height * 0.5],
            [0.08, height],
            [0, height],
          ],
          segmentsFor(18, detail),
        ),
        [0x23805a, 0x2a9464, 0x35ab70][i],
        0,
        y,
        0,
      ),
    );
    return kit.geometry();
  },
  palm(detail = 1) {
    const kit = new Kit();
    kit.add(
      tube(
        [
          [0, 0, 0],
          [0.2, 1.2, 0],
          [0.6, 2.4, 0],
          [1.2, 3.4, 0],
        ],
        0.17,
        segmentsFor(12, detail),
      ),
      0xc08a52,
    );
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * 6.283,
        cosAngle = Math.cos(angle),
        sinAngle = Math.sin(angle);
      for (let j = 1; j < 5; j++) {
        const along = j / 4;
        kit.add(
          ball(
            0.34 * (1.15 - along * 0.6),
            1.5,
            0.3,
            0.9,
            segmentsFor(9, detail),
          ),
          j % 2 ? 0x35b04f : 0x46c75c,
          1.2 + cosAngle * along * 1.7,
          3.55 + 0.35 * Math.sin(along * 2.2) - along * along * 0.9,
          sinAngle * along * 1.7,
          0,
          -angle,
          -along * 0.7,
        );
      }
    }
    for (const [x, z] of [
      [0.15, 0.1],
      [-0.15, 0.12],
      [0, -0.17],
    ])
      kit.add(
        ball(0.16, 1, 1, 1, segmentsFor(10, detail)),
        0x7d4a26,
        1.2 + x,
        3.3,
        z,
      );
    return kit.geometry();
  },
  bush(detail = 1) {
    const kit = new Kit();
    for (const [x, y, z, radius, color] of [
      [0, 0.35, 0, 0.6, 0x3fae3a],
      [0.5, 0.25, 0.1, 0.42, 0x4fc443],
      [-0.45, 0.25, 0.15, 0.45, 0x369a38],
      [0.05, 0.25, 0.45, 0.4, 0x5fd24b],
    ])
      kit.add(
        ball(radius, 1, 0.85, 1, segmentsFor(14, detail)),
        color,
        x,
        y,
        z,
      );
    for (let i = 0; i < 6; i++)
      kit.add(
        ball(0.07, 1, 1, 1, 6),
        RED,
        Math.cos(i * 1.9) * 0.55,
        0.45 + (i % 3) * 0.14,
        Math.sin(i * 1.9) * 0.5,
      );
    return kit.geometry();
  },
  rock(detail = 1) {
    const kit = new Kit();
    kit
      .add(
        ball(0.8, 1.2, 0.75, 1, segmentsFor(16, detail)),
        0x9a9fc0,
        0,
        0.3,
        0,
      )
      .add(
        ball(0.5, 1, 0.85, 1.1, segmentsFor(14, detail)),
        0x858ab0,
        0.75,
        0.2,
        0.25,
      )
      .add(
        ball(0.32, 1.1, 0.8, 1, segmentsFor(12, detail)),
        0xacb1cf,
        -0.7,
        0.15,
        0.4,
      );
    return kit.geometry();
  },
  flower(detail = 1) {
    const kit = new Kit();
    for (const [x, z, height, color] of [
      [0, 0, 0.42, 0xffffff],
      [0.24, 0.1, 0.32, 0xffc933],
      [-0.15, 0.2, 0.36, 0xff7ab8],
    ]) {
      kit.add(
        new THREE.CylinderGeometry(0.02, 0.022, height, 5, 1, true).translate(
          0,
          height / 2,
          0,
        ),
        0x3f9a35,
        x,
        0,
        z,
      );
      for (let i = 0; i < 5; i++)
        kit.add(
          ball(0.07, 1, 0.5, 1, 6),
          color,
          x + Math.cos(i * 1.257) * 0.085,
          height,
          z + Math.sin(i * 1.257) * 0.085,
        );
      kit.add(ball(0.055, 1, 0.8, 1, 6), 0xff9a2e, x, height + 0.02, z);
    }
    return kit.geometry();
  },
  tuft(detail = 1) {
    const kit = new Kit();
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.05,
        height = 0.3 + (i % 3) * 0.09,
        blade = new THREE.ConeGeometry(0.045, height, 3, 2, true);
      const positions = blade.attributes.position;
      for (let j = 0; j < positions.count; j++) {
        const along = (positions.getY(j) + height / 2) / height;
        positions.setXYZ(
          j,
          positions.getX(j) + along * along * 0.16,
          positions.getY(j) + height / 2,
          positions.getZ(j),
        );
      }
      const normals = blade.attributes.normal;
      for (let j = 0; j < normals.count; j++) normals.setXYZ(j, 0, 1, 0);
      kit.add(
        blade,
        i % 2 ? 0x57bd2c : 0x74d438,
        Math.cos(angle) * 0.07,
        0,
        Math.sin(angle) * 0.07,
        0,
        -angle,
      );
    }
    return kit.geometry();
  },
  cloud(detail = 1) {
    const kit = new Kit();
    for (const [x, y, z, radius] of [
      [0, 0, 0, 1],
      [1.05, -0.12, 0.1, 0.75],
      [-1.05, -0.1, 0, 0.8],
      [0.45, 0.42, -0.1, 0.72],
      [-0.4, 0.38, 0.15, 0.66],
      [1.75, -0.3, 0, 0.42],
      [-1.8, -0.3, 0, 0.45],
    ])
      kit.add(
        ball(radius, 1, 0.8, 0.9, segmentsFor(20, detail)),
        0xffffff,
        x,
        y,
        z,
      );
    return kit.geometry();
  },
};
