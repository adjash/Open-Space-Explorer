// Every model in the game is built here from simple shapes, then textured and inked by toon.js.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SOLID_CORNER } from "./surfaces.js";
import {
  boulder,
  Vector3,
  Kit,
  TOON_MATERIAL,
  INK_MATERIAL,
  INK,
  toonMaterial,
  lerp,
  inkMaterial,
  roundedBox,
  ball,
  roundedCylinder,
  lathe,
  torus,
  tube,
  slab,
  shard,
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

// ---- Rugged building blocks ----
const tinted = (color, random, spread = 0.25) =>
  new THREE.Color(color).multiplyScalar(1 - spread / 2 + random() * spread);

function bolts(kit, points, size = 0.03) {
  kit.madeOf("steel");
  for (const point of points)
    kit.add(ball(size, 1, 1, 1, 6), 0x777a80, ...point);
}
// A board that was cut and nailed by hand, so it never sits quite straight.
function board(kit, size, color, position, random, rotation = [0, 0, 0]) {
  const wobble = () => (random() - 0.5) * 0.035;
  kit
    .madeOf("wood")
    .add(
      roundedBox(...size, 0.04),
      tinted(color, random, 0.4),
      ...position,
      rotation[0] + wobble(),
      rotation[1] + wobble(),
      rotation[2] + wobble(),
    );
}
function crate(kit, size, [x, y, z], turn, random) {
  const half = size / 2,
    crateKit = new Kit();
  crateKit
    .madeOf("wood")
    .add(roundedBox(size * 0.9, size * 0.9, size * 0.9, 0.02), 0x5a3a22);
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const across = -half + (i + 0.5) * (size / 4),
        width = size / 4 - 0.02;
      board(
        crateKit,
        [width, size * 0.92, 0.05],
        WOOD,
        [across, 0, side * half * 0.93],
        random,
      );
      board(
        crateKit,
        [0.05, size * 0.92, width],
        WOOD,
        [side * half * 0.93, 0, across],
        random,
      );
      if (side > 0)
        board(
          crateKit,
          [width, 0.05, size * 0.96],
          WOOD,
          [across, half * 0.93, 0],
          random,
        );
    }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      board(
        crateKit,
        [0.12, size, 0.12],
        DARK_WOOD,
        [x * half * 0.95, 0, z * half * 0.95],
        random,
      );
      bolts(
        crateKit,
        [
          [x * half * 0.95, half * 0.75, z * half * 1.09],
          [x * half * 0.95, -half * 0.75, z * half * 1.09],
        ],
        0.022,
      );
    }
  for (const side of [-1, 1])
    for (const level of [-1, 1])
      board(
        crateKit,
        [size, 0.12, 0.06],
        DARK_WOOD,
        [0, level * half * 0.9, side * half],
        random,
      );
  for (const part of crateKit.parts)
    kit.parts.push(part.rotateY(turn).translate(x, y, z));
}
// A sheet of wavy roofing iron lying flat, with the waves running along z.
function corrugated(width, length, thickness = 0.03) {
  const waves = Math.round(width / 0.17),
    sheet = new THREE.BoxGeometry(width, thickness, length, waves * 4, 1, 1),
    positions = sheet.attributes.position;
  for (let i = 0; i < positions.count; i++)
    positions.setY(
      i,
      positions.getY(i) +
        Math.sin((positions.getX(i) / width + 0.5) * waves * 6.283) * 0.04,
    );
  sheet.computeVertexNormals();
  return sheet;
}
// A rounded arm, leg or pipe with closed ends.
function limb(kit, points, thickness, color) {
  kit.add(tube(points, thickness, 10), color);
  for (const end of [points[0], points[points.length - 1]])
    kit.add(ball(thickness, 1, 1, 1, 10), color, ...end);
}

export function person(look) {
  // a weathered shopkeeper, feet at y=0 and facing +z
  const kit = new Kit("cloth"),
    random = seededRandom(look.beard ? 5 : 6),
    build = look.beard ? 1.18 : 1,
    shade = (color, amount) => new THREE.Color(color).multiplyScalar(amount),
    trousers = look.trousers ?? 0x4b4a4f;
  for (const side of [-1, 1]) {
    // boots with thick soles
    kit
      .add(roundedBox(0.19, 0.06, 0.4, 0.03), 0x1f1b1a, side * 0.17, 0.03, 0.06)
      .add(ball(0.12, 0.8, 0.75, 1.6, 12), 0x4a3324, side * 0.17, 0.11, 0.09)
      .add(
        roundedCylinder(0.115, 0.3, 0.125, 0.03, 12),
        0x4a3324,
        side * 0.17,
        0.08,
        0,
      )
      .add(torus(0.118, 0.018, 12), 0x2b1e16, side * 0.17, 0.32, 0);
    limb(
      kit,
      [
        [side * 0.17, 0.34, 0],
        [side * 0.18, 0.62, 0.035],
        [side * 0.12, 0.98, 0],
      ],
      0.115,
      trousers,
    );
    // patched knees
    kit.add(
      roundedBox(0.13, 0.15, 0.05, 0.03),
      shade(trousers, 0.65),
      side * 0.18,
      0.62,
      0.135,
      -0.1,
    );
  }
  kit
    .add(
      lathe(
        [
          [0, 0.9],
          [0.2, 0.92],
          [0.235 * build, 1.08],
          [0.25 * build, 1.22],
          [0.31, 1.46],
          [0.25, 1.6],
          [0.1, 1.67],
          [0, 1.68],
        ],
        18,
      ).scale(1, 1, 0.72),
      look.shirt,
    )
    .add(torus(0.232, 0.032, 20).scale(1, 1, 0.76), 0x3a2618, 0, 1.0, 0)
    .add(roundedCylinder(0.085, 0.2, 0.08, 0.02, 12), look.skin, 0, 1.58, 0.01);
  if (look.apron) {
    kit
      .add(
        slab(
          [
            [-0.2, 0.42],
            [0.2, 0.42],
            [0.23, 0.98],
            [0.15, 1.45],
            [-0.15, 1.45],
            [-0.23, 0.98],
          ],
          0.02,
          0.015,
        ),
        look.apron,
        0,
        0,
        0.225,
        -0.02,
      )
      .add(
        roundedBox(0.24, 0.16, 0.03, 0.02),
        shade(look.apron, 0.75),
        0,
        1.0,
        0.25,
      );
    for (const side of [-1, 1])
      limb(
        kit,
        [
          [side * 0.14, 1.42, 0.22],
          [side * 0.15, 1.62, 0.08],
          [side * 0.1, 1.6, -0.12],
        ],
        0.018,
        0x3a2618,
      );
  } else {
    // open work jacket, tool belt and scarf
    kit
      .add(roundedBox(0.03, 0.55, 0.03, 0.01), 0x2a2523, 0, 1.28, 0.2, 0.05)
      .add(
        roundedBox(0.13, 0.12, 0.04, 0.02),
        shade(look.shirt, 0.72),
        -0.14,
        1.38,
        0.205,
      )
      .add(torus(0.13, 0.055, 16), look.scarf ?? 0xb2492f, 0, 1.64, 0.015, 0.15)
      .add(roundedBox(0.1, 0.17, 0.09, 0.02), 0x4a3324, 0.22, 0.96, 0.1);
  }
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.32 * build, 1.5, 0],
      elbow = [side * 0.42 * build, 1.2, 0.02],
      wrist = [side * 0.33, 1.02, 0.27];
    kit.add(ball(0.105, 1, 0.95, 1, 12), look.shirt, ...shoulder);
    limb(
      kit,
      [shoulder, [side * 0.4 * build, 1.36, -0.01], elbow],
      0.088,
      look.shirt,
    );
    kit.add(ball(0.098, 1, 0.6, 1, 12), shade(look.shirt, 0.8), ...elbow);
    limb(kit, [elbow, wrist], 0.064, look.skin);
    // big working hands
    const glove = look.glove || look.skin;
    kit
      .add(
        roundedCylinder(0.078, 0.07, 0.085, 0.015, 12),
        shade(glove, 0.7),
        wrist[0],
        wrist[1] - 0.03,
        wrist[2] - 0.02,
        1.1,
      )
      .add(
        ball(0.08, 0.8, 0.65, 1.1, 12),
        glove,
        wrist[0],
        wrist[1] - 0.02,
        wrist[2] + 0.07,
      );
    for (let finger = 0; finger < 4; finger++)
      limb(
        kit,
        [
          [wrist[0] - 0.05 + finger * 0.033, wrist[1] - 0.01, wrist[2] + 0.12],
          [wrist[0] - 0.05 + finger * 0.033, wrist[1] - 0.03, wrist[2] + 0.18],
          [wrist[0] - 0.045 + finger * 0.03, wrist[1] - 0.075, wrist[2] + 0.19],
        ],
        0.019,
        glove,
      );
  }

  // head: skull, heavy jaw, cheekbones, brow, nose and ears
  kit
    .add(ball(0.175, 0.9, 1.08, 1.02, 18), look.skin, 0, 1.92, 0)
    .add(roundedBox(0.2, 0.15, 0.2, 0.12), look.skin, 0, 1.8, 0.055)
    .add(ball(0.06, 1.1, 0.8, 0.8, 10), look.skin, 0, 1.735, 0.14)
    .add(
      slab(
        [
          [0, 0],
          [0.075, 0.015],
          [0.018, 0.12],
          [0, 0.12],
        ],
        0.026,
        0.014,
      ),
      shade(look.skin, 0.92),
      0,
      1.845,
      0.165,
      0,
      -Math.PI / 2,
    )
    .add(roundedBox(0.1, 0.014, 0.02, 0.006), 0x4a211b, 0, 1.79, 0.166);
  for (const side of [-1, 1]) {
    kit
      .add(ball(0.05, 1.1, 0.7, 0.7, 10), look.skin, side * 0.095, 1.865, 0.125)
      .add(
        ball(0.044, 1.15, 0.75, 0.5, 10),
        shade(look.skin, 0.4),
        side * 0.068,
        1.925,
        0.152,
      )
      .add(
        ball(0.031, 1.15, 0.72, 0.6, 10),
        0xe9e2d4,
        side * 0.068,
        1.923,
        0.164,
      )
      .add(ball(0.013, 1, 1, 0.6, 8), 0x120d0b, side * 0.064, 1.923, 0.182)
      .add(
        roundedBox(0.1, 0.03, 0.055, 0.02),
        shade(look.skin, 0.85),
        side * 0.068,
        1.968,
        0.155,
        0,
        0,
        side * -0.18,
      )
      .add(
        roundedBox(0.09, 0.024, 0.03, 0.01),
        look.hair,
        side * 0.07,
        1.978,
        0.178,
        0,
        0,
        side * -0.22,
      )
      .add(ball(0.045, 0.5, 1.1, 0.8, 10), look.skin, side * 0.165, 1.9, 0);
  }
  const lock = (x, y, z, length, thick, pitch, roll) =>
    kit.add(
      new THREE.ConeGeometry(thick, length, 5).translate(0, length / 2, 0),
      tinted(look.hair, random, 0.45),
      x,
      y,
      z,
      pitch,
      0,
      roll,
    );
  if (look.beard) {
    // shaggy beard and moustache, balding on top
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 9 - row; i++) {
        const angle = (i / (8 - row) - 0.5) * (2.7 - row * 0.45);
        lock(
          Math.sin(angle) * 0.15,
          1.83 - row * 0.035,
          0.03 + Math.cos(angle) * 0.13,
          0.2 + random() * 0.1 + row * 0.035,
          0.045,
          Math.PI - 0.32 * Math.cos(angle) + random() * 0.2,
          Math.sin(angle) * 0.3,
        );
      }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        lock(
          side * 0.012,
          1.835 - i * 0.008,
          0.185,
          0.15,
          0.026,
          0.3,
          side * -(1.75 + i * 0.22),
        );
      for (let i = 0; i < 5; i++)
        lock(
          side * 0.16,
          1.97 - i * 0.025,
          0.02 - i * 0.035,
          0.12,
          0.04,
          Math.PI + 0.3,
          side * 0.3,
        );
    }
    // welding goggles pushed up
    kit.add(torus(0.166, 0.016, 20), 0x2b1e16, 0, 2.03, 0, 0.18);
  }
  if (look.goggles)
    // a messy mop, swept back
    for (let i = 0; i < 34; i++) {
      const angle = i * 2.4,
        height = 1 - (i / 34) * 0.95,
        around = Math.sqrt(1 - height * height) * 0.155;
      if (Math.sin(angle) > 0.35 && height < 0.55) continue;
      lock(
        Math.cos(angle) * around,
        1.95 + height * 0.15,
        Math.sin(angle) * around - 0.01,
        0.13 + random() * 0.1,
        0.052,
        -0.75 + Math.sin(angle) * 0.5,
        -Math.cos(angle) * 0.9,
      );
    }
  for (const side of [-1, 1])
    kit
      .madeOf("steel")
      .add(torus(0.05, 0.015, 14), 0x8a7a55, side * 0.062, 2.045, 0.155, 1.25)
      .madeOf("crystal")
      .add(
        ball(0.045, 1, 1, 0.35, 10),
        look.goggles ? 0x7fd0d8 : 0x2f3a3f,
        side * 0.062,
        2.045,
        0.155,
        -0.3,
      );
  if (look.goggles)
    kit.madeOf("cloth").add(torus(0.17, 0.016, 20), 0x2b1e16, 0, 2.03, 0, 0.18);
  return kit.mesh(inkMaterial(1.5));
}

export function forge() {
  const kit = new Kit(),
    random = seededRandom(4),
    STONE = 0x9a9086,
    IRON = 0x5c5f66;
  kit.madeOf("stone").add(roundedBox(7.4, 0.5, 6.4, 0.2), 0x6f675f, 0, 0.1, 0);
  for (let i = 0; i < 14; i++)
    // worn paving
    kit.add(
      roundedBox(1.1 + random() * 0.5, 0.1, 0.9 + random() * 0.4, 0.05),
      tinted(0x857c72, random, 0.4),
      -2.8 + (i % 5) * 1.4,
      0.34,
      -0.6 + Math.floor(i / 5) * 1.25,
      0,
      (random() - 0.5) * 0.3,
    );
  // rough stone walls, with mortar behind
  kit
    .add(roundedBox(6.5, 3.2, 0.4, 0.05), 0x4d4640, 0, 1.9, -2.6)
    .add(roundedBox(0.4, 3.2, 4.9, 0.05), 0x4d4640, -3.1, 1.9, -0.1)
    .add(roundedBox(0.4, 3.2, 4.9, 0.05), 0x4d4640, 3.1, 1.9, -0.1);
  for (let row = 0; row < 6; row++)
    for (const [length, place] of [
      [6.8, (along) => [along, -2.6, 0]],
      [5, (along) => [-3.1, along - 0.1, 1]],
      [5, (along) => [3.1, along - 0.1, 1]],
    ]) {
      let along = -length / 2;
      while (along < length / 2 - 0.2) {
        const width = Math.min(0.55 + random() * 0.8, length / 2 - along),
          [x, z, onSide] = place(along + width / 2),
          depth = 0.62 + random() * 0.2;
        kit.add(
          roundedBox(
            onSide ? depth : width - 0.05,
            0.5 + random() * 0.05,
            onSide ? width - 0.05 : depth,
            0.16,
          ),
          tinted(STONE, random, 0.5),
          x,
          0.6 + row * 0.54,
          z,
          (random() - 0.5) * 0.05,
          (random() - 0.5) * 0.06,
          (random() - 0.5) * 0.05,
        );
        along += width;
      }
    }
  // timber frame with iron straps and braces
  for (const x of [-3, 3]) {
    board(kit, [0.44, 3.3, 0.44], DARK_WOOD, [x, 1.95, 2.5], random);
    board(kit, [0.2, 1.3, 0.2], WOOD, [x * 0.86, 3.05, 2.5], random, [
      0,
      0,
      Math.sign(x) * -0.75,
    ]);
    kit
      .madeOf("stone")
      .add(roundedBox(0.7, 0.4, 0.7, 0.1), 0x7b7269, x, 0.45, 2.5);
    kit.madeOf("steel");
    for (const y of [0.95, 2.6]) {
      kit
        .madeOf("steel")
        .add(roundedBox(0.5, 0.12, 0.5, 0.02), IRON, x, y, 2.5);
      bolts(kit, [
        [x - 0.13, y, 2.76],
        [x + 0.13, y, 2.76],
      ]);
    }
  }
  board(kit, [7.2, 0.42, 0.42], DARK_WOOD, [0, 3.62, 2.5], random);
  for (let i = 0; i < 6; i++)
    // beam ends poking out under the roof
    for (const side of [-1, 1])
      board(
        kit,
        [0.18, 0.22, 4.2],
        DARK_WOOD,
        [-3.6 + i * 1.44, 4.45, side * 1.75],
        random,
        [side * 0.5, 0, 0],
      );
  // patched iron roof
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++)
      for (let row = 0; row < 2; row++) {
        const patched = random() < 0.2,
          along = row ? 1.15 : 2.85;
        kit
          .madeOf("metal")
          .add(
            corrugated(1.55, 2.2),
            tinted(patched ? 0x8d8f88 : 0xc9432f, random, 0.35),
            -3.6 + i * 1.44,
            5.68 - along * 0.55 + row * 0.05,
            side * along,
            side * 0.5 + (random() - 0.5) * 0.04,
            (random() - 0.5) * 0.05,
            (random() - 0.5) * 0.03,
          );
      }
  kit
    .madeOf("metal")
    .add(
      roundedCylinder(0.2, 8.7, 0.2, 0.04, 10),
      0x8a2f24,
      4.35,
      5.62,
      0,
      0,
      0,
      Math.PI / 2,
    );
  // chimney
  for (let row = 0; row < 11; row++)
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + (row % 2) * 0.12;
      kit
        .madeOf("stone")
        .add(
          roundedBox(1.15 - row * 0.025, 0.54, 0.7, 0.14),
          tinted(STONE, random, 0.5),
          1.9 + Math.sin(angle) * (0.5 - row * 0.014),
          0.5 + row * 0.56,
          -1.7 + Math.cos(angle) * (0.5 - row * 0.014),
          0,
          angle + (random() - 0.5) * 0.08,
        );
    }
  kit
    .add(roundedBox(1.75, 0.3, 1.75, 0.1), 0x6f675f, 1.9, 6.7, -1.7)
    .madeOf("steel")
    .add(roundedCylinder(0.45, 0.5, 0.4, 0.03, 14), IRON, 1.9, 6.8, -1.7);
  // hearth with an iron hood
  kit
    .madeOf("stone")
    .add(roundedBox(2.6, 0.9, 1.5, 0.16), 0x857c72, 1.6, 0.75, -1.5)
    .add(roundedBox(0.4, 1, 1.5, 0.12), 0x7b7269, 0.5, 1.6, -1.5)
    .add(roundedBox(0.4, 1, 1.5, 0.12), 0x7b7269, 2.7, 1.6, -1.5)
    .madeOf("steel")
    .add(
      roundedCylinder(1.35, 1.2, 0.6, 0.05, 4).rotateY(Math.PI / 4),
      IRON,
      1.6,
      2.1,
      -1.5,
    )
    .madeOf("plain")
    .add(ball(0.75, 1.2, 0.4, 0.6), 0x14100e, 1.6, 1.32, -0.85);
  // anvil on a stump
  kit
    .madeOf("wood")
    .add(roundedCylinder(0.42, 0.75, 0.36, 0.04, 11), WOOD, -0.9, 0.35, 1.1)
    .madeOf("steel")
    .add(torus(0.4, 0.03, 12), IRON, -0.9, 0.9, 1.1)
    .add(roundedBox(0.62, 0.12, 0.42, 0.08), IRON, -0.9, 1.14, 1.1)
    .add(roundedBox(0.34, 0.2, 0.24, 0.05), IRON, -0.9, 1.28, 1.1)
    .add(roundedBox(0.95, 0.2, 0.34, 0.06), 0x7c8088, -0.8, 1.45, 1.1)
    .add(
      new THREE.ConeGeometry(0.13, 0.55, 10),
      0x7c8088,
      -1.53,
      1.47,
      1.1,
      0,
      0,
      Math.PI / 2,
    )
    // hammer resting on top
    .add(roundedBox(0.12, 0.12, 0.28, 0.02), 0x44474d, -0.6, 1.62, 1.1, 0, 0.5)
    .madeOf("wood")
    .add(
      roundedCylinder(0.022, 0.5, 0.022, 0.005, 8),
      WOOD,
      -0.6,
      1.62,
      1.1,
      0,
      0.5,
      -Math.PI / 2,
    );
  // barrels
  for (const [x, z] of [
    [4.2, 1.6],
    [4.5, 0.5],
  ]) {
    kit.madeOf("wood").add(
      lathe(
        [
          [0, 0],
          [0.42, 0],
          [0.54, 0.55],
          [0.42, 1.1],
          [0.36, 1.1],
          [0.36, 1.03],
          [0, 1.03],
        ],
        13,
      ),
      WOOD,
      x,
      0,
      z,
    );
    kit.madeOf("steel");
    for (const [y, size] of [
      [0.14, 0.47],
      [0.36, 0.535],
      [0.74, 0.535],
      [0.96, 0.47],
    ])
      kit.add(roundedCylinder(size, 0.08, size, 0.01, 13), IRON, x, y, z);
  }
  // sign made of old planks, hung on chains
  for (let i = 0; i < 3; i++)
    board(
      kit,
      [4.7 + random() * 0.3, 0.4, 0.14],
      DARK_WOOD,
      [-1, 5.62 + i * 0.4, 2.62],
      random,
    );
  for (const x of [-3, 1]) {
    board(kit, [0.18, 1.7, 0.18], DARK_WOOD, [x, 5.4, 2.45], random);
    bolts(
      kit,
      [
        [x, 5.65, 2.72],
        [x, 6.0, 2.72],
        [x, 6.4, 2.72],
      ],
      0.045,
    );
  }
  // lantern on a hook
  kit
    .madeOf("steel")
    .add(
      tube(
        [
          [2.6, 3.4, 2.7],
          [2.6, 3.35, 3.05],
          [2.6, 3.1, 3.1],
        ],
        0.025,
        8,
      ),
      IRON,
    )
    .add(roundedCylinder(0.13, 0.06, 0.13, 0.01, 8), IRON, 2.6, 2.7, 3.1)
    .add(roundedCylinder(0.15, 0.12, 0.05, 0.01, 8), IRON, 2.6, 3.0, 3.1);
  // tools hung on the wall outside
  for (const [z, length] of [
    [0.9, 1.3],
    [0.3, 1.1],
    [-0.4, 1.4],
  ])
    kit
      .madeOf("wood")
      .add(
        roundedCylinder(0.03, length, 0.03, 0.005, 8),
        WOOD,
        -3.58,
        1.2,
        z,
        0.06,
      )
      .madeOf("steel")
      .add(
        roundedBox(0.1, 0.16, 0.36, 0.03),
        IRON,
        -3.58,
        1.2 + length,
        z + 0.06,
      );
  const group = groupOf(kit.mesh());
  const nameSign = sign("RUSTY'S FORGE", 4.3, 0.9, "#5a3620", "#e8b84a", 62);
  nameSign.position.set(-1, 6.02, 2.72);
  group.add(nameSign);
  const fire = new THREE.Mesh(ball(0.6, 1.2, 0.42, 0.5), glow(0xff8a22));
  fire.position.set(1.6, 1.34, -0.75);
  const core = new THREE.Mesh(ball(0.36, 1.2, 0.42, 0.5), glow(0xffd65b));
  core.position.set(1.6, 1.34, -0.55);
  const lanternGlow = new THREE.Mesh(ball(0.1, 1, 1.3, 1, 10), glow(0xffc35a));
  lanternGlow.position.set(2.6, 2.88, 3.1);
  group.add(fire, core, lanternGlow);
  const light = new THREE.PointLight(0xff8a3a, 30, 9);
  light.position.set(-0.4, 2.7, 3.1);
  group.add(light);
  group.userData = {
    fire: [fire, core],
    light: light,
    chimney: new Vector3(1.9, 7.4, -1.7),
  };
  const npc = person({
    shirt: 0x8c4a34,
    apron: 0x8a6a48,
    skin: 0xd99a72,
    hair: 0xa84e22,
    beard: true,
    glove: 0x4a3a30,
  });
  npc.scale.setScalar(1.08);
  npc.position.set(0.5, 0.38, 1.9);
  group.add(npc);
  group.userData.npc = npc;
  return group;
}

export function shop() {
  const kit = new Kit(),
    random = seededRandom(9),
    panelCount = 9,
    IRON = 0x6c7076;
  kit.madeOf("stone").add(roundedBox(8.2, 0.5, 7, 0.2), 0x8a857d, 0, 0.1, 0);
  // old aircraft hangar: bent iron sheets over ribs
  for (let i = 0; i < panelCount; i++) {
    const angle = (i / (panelCount - 1)) * Math.PI,
      lean = Math.PI / 2 - angle;
    for (let row = 0; row < 3; row++)
      kit
        .madeOf("metal")
        .add(
          corrugated(1.62, 2.1, 0.05),
          tinted(random() < 0.16 ? 0xb9b2a2 : 0x4f9fb0, random, 0.35),
          -Math.cos(angle) * (3.72 + (row % 2) * 0.05),
          0.4 + Math.sin(angle) * (3.92 + (row % 2) * 0.05),
          -2.4 + row * 2,
          0,
          (random() - 0.5) * 0.03,
          lean,
        );
  }
  for (const z of [-3.3, -1.4, 0.6, 2.6]) {
    const rib = [];
    for (let i = 0; i <= 12; i++) {
      const angle = (i / 12) * Math.PI;
      rib.push([-Math.cos(angle) * 3.84, 0.4 + Math.sin(angle) * 4.04, z]);
    }
    kit.madeOf("steel").add(tube(rib, 0.08, 36), IRON);
    bolts(
      kit,
      rib.slice(1, -1).map(([x, y]) => [x * 1.02, y * 1.02, z]),
      0.05,
    );
  }
  const backWall = new THREE.Shape();
  backWall.absarc(0, 0, 3.7, 0, Math.PI);
  kit.madeOf("metal").add(
    new THREE.ExtrudeGeometry(backWall, {
      depth: 0.2,
      bevelEnabled: false,
      curveSegments: 24,
    }).scale(1, 1.05, 1),
    0xb9b6a8,
    0,
    0.3,
    -3.3,
  );
  // shelves of spare parts
  for (const y of [1.5, 2.4]) {
    board(kit, [4.6, 0.09, 0.6], WOOD, [0, y, -2.75], random);
    for (let i = 0; i < 7; i++)
      kit
        .madeOf(i % 3 ? "metal" : "steel")
        .add(
          i % 2
            ? roundedCylinder(
                0.13 + random() * 0.08,
                0.3 + random() * 0.25,
                undefined,
                0.02,
                12,
              )
            : roundedBox(0.34, 0.3, 0.3, 0.03),
          [0xc0452f, 0xd0a02e, 0x4f7f96, 0x8a8d90][i % 4],
          -2 + i * 0.65,
          y + (i % 2 ? 0.05 : 0.2),
          -2.75,
        );
  }
  // counter made of planks, with a steel top
  for (let i = 0; i < 9; i++)
    board(kit, [0.53, 1, 0.14], WOOD, [-2.22 + i * 0.555, 0.85, 2.55], random);
  for (const x of [-2.4, 0, 2.4])
    board(kit, [0.18, 1, 0.7], DARK_WOOD, [x, 0.85, 2.2], random);
  kit
    .madeOf("steel")
    .add(roundedBox(5.3, 0.1, 1.05, 0.05), 0x9a9fa3, 0, 1.4, 2.2);
  bolts(
    kit,
    [-2.4, -1.2, 0, 1.2, 2.4].map((x) => [x, 1.4, 2.73]),
    0.035,
  );
  // sagging canvas awning
  for (let i = 0; i < 8; i++) {
    const stripe = new THREE.BoxGeometry(0.73, 0.04, 1.9, 4, 1, 8),
      positions = stripe.attributes.position;
    for (let j = 0; j < positions.count; j++) {
      const along = positions.getZ(j) / 1.9 + 0.5,
        across = positions.getX(j) / 0.73;
      positions.setY(
        j,
        positions.getY(j) -
          Math.sin(along * Math.PI) * 0.14 -
          (0.25 - across * across) * 0.12,
      );
      if (along > 0.95)
        positions.setY(j, positions.getY(j) - 0.26 - random() * 0.05);
    }
    stripe.computeVertexNormals();
    kit
      .madeOf("cloth")
      .add(
        stripe,
        tinted(i % 2 ? 0xd8cdb4 : 0xb03526, random, 0.2),
        -2.55 + i * 0.73,
        3.3,
        3,
        0.42,
      );
  }
  for (const x of [-2.8, 2.8]) {
    kit
      .madeOf("steel")
      .add(roundedCylinder(0.085, 2.65, 0.085, 0.01, 10), IRON, x, 0.3, 3.7)
      .add(roundedBox(0.4, 0.08, 0.4, 0.02), IRON, x, 0.38, 3.7);
    limb(
      kit,
      [
        [x, 2.3, 3.7],
        [x, 3.5, 2.4],
      ],
      0.045,
      IRON,
    );
  }
  kit
    .madeOf("steel")
    .add(
      roundedCylinder(0.05, 5.9, 0.05, 0.01, 8),
      IRON,
      2.95,
      2.94,
      3.74,
      0,
      0,
      Math.PI / 2,
    );
  // crates, fuel drums and a gas bottle out front
  crate(kit, 1.1, [4.75, 0.55, 1.1], 0.3, random);
  crate(kit, 0.8, [4.7, 1.5, 1.1], -0.2, random);
  crate(kit, 0.95, [5.3, 0.48, 2.5], 0.7, random);
  for (const [x, z, color] of [
    [-4.75, 2.2, 0xb03526],
    [-5.0, 1.1, 0x3f7f8c],
  ]) {
    kit
      .madeOf("metal")
      .add(roundedCylinder(0.4, 1.15, 0.4, 0.03, 18), color, x, 0, z);
    for (const y of [0.05, 0.4, 0.76, 1.1])
      kit.add(
        torus(0.405, 0.028, 18),
        new THREE.Color(color).multiplyScalar(0.7),
        x,
        y,
        z,
      );
  }
  // ringed planet ornament welded from plates
  kit
    .madeOf("steel")
    .add(roundedCylinder(0.12, 1.7, 0.09, 0.02, 10), IRON, 0, 4.2, 0)
    .madeOf("metal")
    .add(ball(0.85, 1, 1, 1, 20), 0xd9a02c, 0, 6.3, 0)
    .add(
      new THREE.TorusGeometry(1.36, 0.17, 6, 36)
        .scale(1, 1, 0.35)
        .rotateX(Math.PI / 2),
      0xc2557a,
      0,
      6.3,
      0,
      0.35,
      0,
      0.25,
    );
  for (const tilt of [0, 1.05, 2.1])
    kit
      .madeOf("steel")
      .add(
        new THREE.TorusGeometry(0.855, 0.016, 6, 36),
        0x4a4238,
        0,
        6.3,
        0,
        0,
        tilt,
      );
  // radio dish
  kit
    .madeOf("steel")
    .add(roundedCylinder(0.05, 1.5, 0.05, 0.01, 8), IRON, -2.4, 3.3, -1.2)
    .madeOf("metal")
    .add(
      lathe(
        [
          [0, 0],
          [0.4, 0.07],
          [0.75, 0.3],
          [0.71, 0.33],
          [0.38, 0.12],
          [0, 0.05],
        ],
        20,
      ),
      0xc9c3b2,
      -2.4,
      4.75,
      -1.2,
      0.8,
      0,
      0.5,
    );
  // name board on a steel frame
  kit
    .madeOf("metal")
    .add(roundedBox(4.9, 1.15, 0.16, 0.05), 0x27507a, 0, 4.25, 2.85);
  for (const x of [-2.3, 2.3])
    limb(
      kit.madeOf("steel"),
      [
        [x, 3.5, 2.6],
        [x, 4.8, 2.72],
      ],
      0.05,
      IRON,
    );
  bolts(
    kit,
    [
      [-2.33, 3.8, 2.95],
      [2.33, 3.8, 2.95],
      [-2.33, 4.7, 2.95],
      [2.33, 4.7, 2.95],
    ],
    0.05,
  );
  const group = groupOf(kit.mesh());
  const nameSign = sign("ROCKET SHOP", 4.5, 0.84, "#2a5a8a", "#efe6d0", 70);
  nameSign.position.set(0, 4.25, 2.96);
  group.add(nameSign);
  const npc = person({
    shirt: 0x5b7a78,
    skin: 0x8a5436,
    hair: 0x51338c,
    goggles: true,
    glove: 0x9c5a2c,
    trousers: 0x5a4a38,
  });
  npc.scale.setScalar(1.08);
  npc.position.set(-0.6, 0.35, 1.2);
  group.add(npc);
  const lampBulb = new THREE.Mesh(ball(0.09, 1, 1.2, 1, 10), glow(0xffd98a));
  lampBulb.position.set(0.6, 3.05, 1.7);
  const lampLight = new THREE.PointLight(0xffc98a, 14, 8);
  lampLight.position.set(0.3, 2.7, 2.9);
  group.add(lampBulb, lampLight);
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
// Welded seams, mismatched patches and bolts around a straight part of the hull.
function plating(kit, radius, bottom, height, rows, columns, color, random) {
  const around = (angle, y, out = 1) => [
    Math.cos(angle) * radius * out,
    y,
    Math.sin(angle) * radius * out,
  ];
  for (let row = 0; row <= rows; row++) {
    const y = bottom + (row / rows) * height;
    kit
      .madeOf("steel")
      .add(torus(radius * 1.002, 0.014, 40), 0x3a3634, 0, y, 0);
    if (row === rows) break;
    for (let column = 0; column < columns; column++) {
      const angle = ((column + (row % 2) / 2) / columns) * 6.283,
        rowHeight = height / rows;
      kit
        .madeOf("steel")
        .add(
          roundedBox(0.026, rowHeight, 0.026, 0.01),
          0x3a3634,
          ...around(angle, y + rowHeight / 2),
          0,
          -angle,
        );
      bolts(
        kit,
        [0.12, 0.38, 0.62, 0.88].flatMap((up) =>
          [-0.07, 0.07].map((beside) =>
            around(angle + beside / radius, y + up * rowHeight, 1.004),
          ),
        ),
        0.022 + radius * 0.008,
      );
      if (random() < 0.4) {
        // CylinderGeometry measures its angle from +z, so turn it to line up
        const wide = 6.283 / columns,
          patch = new THREE.CylinderGeometry(
            radius * 1.006,
            radius * 1.006,
            rowHeight * 0.94,
            8,
            1,
            true,
            Math.PI / 2 - angle - wide * 0.94,
            wide * 0.88,
          );
        kit
          .madeOf("metal")
          .add(
            patch,
            tinted(random() < 0.3 ? 0xb0a48c : color, random, 0.5),
            0,
            y + rowHeight / 2,
            0,
          );
      }
    }
  }
}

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
  if (tier >= 2) {
    // strengthening ribs and bolts along the root
    kit
      .madeOf("steel")
      .add(
        roundedBox(0.09, height * 0.8, 0.13 + tier * 0.02, 0.02),
        0x5c5f66,
        0.05,
        height * 0.4,
        0,
      );
    for (const side of [-1, 1])
      bolts(
        kit,
        [0.1, 0.3, 0.5, 0.7].map((up) => [
          0.05,
          height * up,
          side * (0.075 + tier * 0.012),
        ]),
        0.022 + tier * 0.004,
      );
    kit.madeOf();
  }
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
    plating(
      kit,
      radius,
      y + 1.55,
      body.height - 2.5,
      3,
      6,
      0xf2f4fa,
      seededRandom(21),
    );
    kit
      .madeOf()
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
      .add(torus(radius * 1.1, 0.07, 44), YELLOW, 0, y + 2.52, 0);
    plating(
      kit,
      radius * 1.085,
      y + 2.6,
      1.9,
      2,
      7,
      0xf7f9ff,
      seededRandom(22),
    );
    kit.madeOf().add(torus(radius * 1.0, 0.07, 44), YELLOW, 0, y + 6.6, 0);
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
    if (engine >= 3)
      for (let i = 0; i < 5; i++) {
        // fuel pipes and struts down to the bell
        const angle = i * 1.257 + 0.3,
          at = (out, height) => [
            Math.cos(angle) * radius * out,
            y + height,
            Math.sin(angle) * radius * out,
          ];
        limb(
          kit.madeOf(i % 2 ? "steel" : "metal"),
          [at(0.85, 0.02), at(0.95, -0.25), at(0.52, -0.62)],
          0.04,
          i % 2 ? 0x6c7076 : 0xb5652c,
        );
        kit.madeOf();
      }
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
const GLOVE = 0x6b4a30,
  SLEEVE = 0x3b5f7d;

// A gloved hand closed around a handle that runs along z. wrist and elbow say where the arm goes.
function gripHand(kit, [x, y, z], side, wrist, elbow) {
  const at = ([alongX, alongY, alongZ]) => [x + alongX, y + alongY, z + alongZ];
  kit.madeOf("cloth");
  kit.add(ball(0.052, 0.85, 1, 1.15, 14), GLOVE, x + side * 0.03, y - 0.02, z);
  for (let finger = 0; finger < 4; finger++) {
    const along = -0.045 + finger * 0.03;
    kit.add(
      tube(
        [
          at([side * 0.045, -0.02, along]),
          at([side * 0.02, 0.042, along]),
          at([-side * 0.03, 0.032, along]),
          at([-side * 0.036, -0.012, along]),
        ],
        0.0165,
        8,
      ),
      GLOVE,
    );
  }
  kit.add(
    tube(
      [
        at([side * 0.03, 0.01, 0.05]),
        at([side * 0.002, 0.05, 0.035]),
        at([-side * 0.03, 0.045, -0.02]),
      ],
      0.018,
      8,
    ),
    0x5c3f28,
  );
  kit
    .add(tube([at([side * 0.035, -0.03, 0.01]), at(wrist)], 0.04, 6), GLOVE)
    .add(tube([at(wrist), at(elbow)], 0.062, 8), SLEEVE)
    .add(ball(0.066, 1, 1, 1, 12), 0x2c485f, ...at(wrist));
}

// A dished shovel blade lying along -z, with the scooped side up.
function shovelBlade(width, length) {
  const blade = new THREE.BoxGeometry(1, 1, 1, 10, 1, 12),
    positions = blade.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const across = positions.getX(i) * 2,
      along = 0.5 - positions.getZ(i),
      // square shoulders, then a rounded point
      half =
        (width / 2) *
        Math.min(1, 0.8 + along * 2) *
        Math.sqrt(Math.max(0.004, 1 - Math.max(0, (along - 0.5) / 0.5) ** 2.4));
    positions.setXYZ(
      i,
      across * half,
      positions.getY(i) * 0.012 +
        0.045 * across * across * (1 - along * 0.75) +
        0.07 * (along - 0.35) ** 2,
      -along * length,
    );
  }
  blade.computeVertexNormals();
  return blade;
}

export function tool(id) {
  const group = new THREE.Group(),
    kit = new Kit(),
    // hands wrap an upright handle, so build them lying down and stand them up
    gripUpright = ([x, y, z], side) => {
      const hand = new Kit();
      gripHand(
        hand,
        [0, 0, 0],
        side,
        [side * 0.06, 0.02, 0.1],
        [side * 0.1, 0.24, 0.42],
      );
      for (const part of hand.parts)
        kit.parts.push(part.rotateX(Math.PI / 2).translate(x, y, z));
    };
  if (id === "shovel") {
    // The handle runs along z with the front hand at 0, 0, 0 and the blade pointing away.
    const alongHandle = Math.PI / 2;
    kit
      .madeOf("wood")
      .add(
        roundedCylinder(0.021, 0.86, 0.019),
        0x9c7a55,
        0,
        0,
        -0.42,
        alongHandle,
      )
      .madeOf("steel")
      .add(
        roundedCylinder(0.027, 0.2, 0.024),
        0x8d9299,
        0,
        0,
        -0.5,
        alongHandle,
      )
      .add(shovelBlade(0.27, 0.36), 0xa3a8ae, 0, -0.012, -0.47)
      .add(roundedBox(0.05, 0.03, 0.14, 0.012), 0x8d9299, 0, 0.004, -0.52)
      .add(roundedCylinder(0.026, 0.05), 0x6d7278, 0, 0, 0.4, alongHandle);
    for (const z of [-0.36, -0.42])
      kit.add(ball(0.009, 1, 1, 1, 8), 0x55585c, 0, 0.027, z);
    // D-shaped grip
    kit
      .madeOf("wood")
      .add(
        tube(
          [
            [0, 0, 0.44],
            [-0.055, 0, 0.48],
            [-0.06, 0, 0.55],
          ],
          0.014,
          10,
        ),
        DARK_WOOD,
      )
      .add(
        tube(
          [
            [0, 0, 0.44],
            [0.055, 0, 0.48],
            [0.06, 0, 0.55],
          ],
          0.014,
          10,
        ),
        DARK_WOOD,
      )
      .add(
        roundedCylinder(0.018, 0.14),
        DARK_WOOD,
        -0.07,
        0,
        0.55,
        0,
        0,
        -Math.PI / 2,
      );
    gripHand(kit, [0, 0, 0], -1, [-0.07, -0.07, 0.09], [-0.2, -0.3, 0.42]);
    gripHand(kit, [0, 0, 0.36], 1, [0.06, -0.06, 0.1], [0.16, -0.24, 0.42]);
    // the soil it lifts, shown by the game while scooping
    const random = seededRandom(8),
      soil = new Kit("stone");
    for (let i = 0; i < 7; i++)
      soil.add(
        boulder(0.045 + random() * 0.035, random),
        WHITE,
        (random() - 0.5) * 0.13,
        0.035 + random() * 0.03,
        -0.57 - random() * 0.17,
      );
    const load = soil.mesh(
      inkMaterial(1.6),
      toonMaterial({ vertexColors: true }),
    );
    load.visible = false;
    group.add(load);
    group.userData.load = load;
  }
  if (id === "pick") {
    kit
      .madeOf("wood")
      .add(roundedCylinder(0.024, 0.92, 0.027), WOOD, 0, -0.06, 0)
      .madeOf("steel")
      .add(roundedBox(0.075, 0.1, 0.12, 0.015), 0x6d7278, 0, 0.8, 0);
    // a forged point at the front and a flat chisel at the back
    for (const [direction, tipWidth] of [
      [-1, 0.012],
      [1, 0.075],
    ]) {
      const arm = new THREE.BoxGeometry(1, 1, 1, 1, 1, 8),
        positions = arm.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const along = positions.getZ(i) + 0.5;
        positions.setXYZ(
          i,
          positions.getX(i) * lerp(0.055, tipWidth, along),
          positions.getY(i) * lerp(0.075, 0.012, along) - 0.13 * along * along,
          direction * (0.04 + along * 0.38),
        );
      }
      if (direction < 0) arm.index.array.reverse();
      arm.computeVertexNormals();
      kit.add(arm, 0x9a9fa6, 0, 0.8, 0);
    }
    gripUpright([0, 0.12, 0], 1);
    gripUpright([0, -0.02, 0], -1);
  }
  if (id === "drill") {
    kit
      .madeOf("metal")
      .add(roundedBox(0.19, 0.2, 0.36, 0.06), 0xd9962a, 0, 0.18, 0)
      .add(roundedBox(0.2, 0.05, 0.38, 0.02), 0x2f2c2b, 0, 0.12, 0)
      .madeOf("steel")
      .add(
        roundedCylinder(0.085, 0.14, 0.07, 0.01, 14),
        0x5c5f66,
        0,
        0.18,
        -0.17,
        -Math.PI / 2,
      )
      .add(torus(0.088, 0.012, 14), 0x8d9299, 0, 0.18, -0.2, Math.PI / 2)
      .add(roundedBox(0.03, 0.03, 0.26, 0.01), 0x5c5f66, 0, 0.32, 0)
      .add(roundedBox(0.03, 0.05, 0.03, 0.01), 0x5c5f66, 0, 0.3, 0.12)
      .add(roundedBox(0.03, 0.05, 0.03, 0.01), 0x5c5f66, 0, 0.3, -0.12)
      .madeOf("cloth")
      .add(roundedBox(0.065, 0.24, 0.08, 0.03), 0x2f2c2b, 0, 0.0, 0.1)
      .add(roundedBox(0.09, 0.09, 0.17, 0.02), 0x3d3a38, 0, -0.13, 0.1);
    for (let i = 0; i < 4; i++)
      // cooling slots
      kit.add(
        roundedBox(0.205, 0.075, 0.012, 0.004),
        0x1c1a19,
        0,
        0.21,
        0.02 + i * 0.03,
      );
    limb(
      kit,
      [
        [-0.08, 0.1, 0.17],
        [-0.15, 0.0, 0.2],
        [-0.05, -0.12, 0.17],
      ],
      0.014,
      0x8a2f24,
    );
    bolts(
      kit,
      [-0.13, 0.15].flatMap((z) => [-0.097, 0.097].map((x) => [x, 0.25, z])),
      0.012,
    );
    gripUpright([0, 0.02, 0.1], 1);
  }
  if (id === "laser") {
    kit
      .madeOf("metal")
      .add(roundedBox(0.15, 0.17, 0.42, 0.05), 0x5a4f8c, 0, 0.18, 0.02)
      .madeOf("steel")
      .add(
        roundedCylinder(0.05, 0.34, 0.035, 0.01, 14),
        0x5c5f66,
        0,
        0.18,
        -0.12,
        -Math.PI / 2,
      );
    for (let i = 0; i < 4; i++)
      // copper coils around the barrel
      kit.add(
        torus(0.075 - i * 0.006, 0.016, 16),
        0xc07a3a,
        0,
        0.18,
        -0.2 - i * 0.055,
        Math.PI / 2,
      );
    for (let i = 0; i < 6; i++)
      // cooling fins
      kit.add(
        roundedBox(0.2, 0.08, 0.012, 0.004),
        0x777a80,
        0,
        0.24,
        0.2 - i * 0.035,
      );
    kit
      .madeOf("crystal")
      .add(shard(0.045, 0.2), 0x6ff5ff, 0, 0.25, 0.02, 0.35)
      .add(ball(0.032, 1, 1, 1, 10), 0x6ff5ff, 0, 0.18, -0.47)
      .madeOf("cloth")
      .add(roundedBox(0.065, 0.24, 0.08, 0.03), 0x2f2c2b, 0, 0.0, 0.1);
    for (const side of [-1, 1])
      limb(
        kit,
        [
          [side * 0.07, 0.13, 0.16],
          [side * 0.14, 0.12, -0.04],
          [side * 0.05, 0.17, -0.22],
        ],
        0.013,
        side > 0 ? 0xb03526 : 0x2f2c2b,
      );
    gripUpright([0, 0.02, 0.1], 1);
  }
  group.add(kit.mesh(inkMaterial(1.6)));
  if (id === "drill") {
    const drillBit = new Kit("steel").add(
      new THREE.ConeGeometry(0.095, 0.36, 9),
      0xa3a8ae,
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
    drillBit.add(tube(groove, 0.014, 70), 0x6d7278);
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
// Covers round clumps with cards showing a cluster of leaves. Each clump is [x, y, z, radius, squash].
function withLeaves(kit, clumps, count, size, color, random) {
  const solid = kit.madeOf("plain");
  // a dark middle, so you can't see straight through
  for (const [x, y, z, radius, squash = 0.9] of clumps)
    solid.add(ball(radius * 0.8, 1, squash, 1, 7), 0x2c3a16, x, y, z);
  const wood = solid.geometry(),
    corner = new Float32Array(wood.attributes.position.count * 2).map(
      (_, i) => SOLID_CORNER[i % 2],
    );
  wood.setAttribute("uv", new THREE.BufferAttribute(corner, 2));

  const cards = [],
    outward = new Vector3(),
    front = new Vector3(0, 0, 1),
    area = clumps.reduce((sum, clump) => sum + clump[3] ** 2, 0);
  for (const [x, y, z, radius, squash = 0.9] of clumps)
    for (let i = 0; i < (count * radius ** 2) / area; i++) {
      outward
        .set(random() * 2 - 1, random() * 1.7 - 0.6, random() * 2 - 1)
        .normalize();
      const card = new THREE.PlaneGeometry(1, 1),
        cardSize = size * (0.7 + random() * 0.6),
        spin = new THREE.Quaternion().setFromAxisAngle(front, random() * 6.28),
        lean = new Vector3(random() - 0.5, random() - 0.3, random() - 0.5)
          .multiplyScalar(0.9)
          .add(outward)
          .normalize(),
        depth = radius * (0.85 + random() * 0.2);
      card.applyMatrix4(
        new THREE.Matrix4().compose(
          new Vector3(
            x + outward.x * depth,
            y + outward.y * depth * squash,
            z + outward.z * depth,
          ),
          new THREE.Quaternion().setFromUnitVectors(front, lean).multiply(spin),
          new Vector3(cardSize, cardSize, cardSize),
        ),
      );
      // keep clear of the picture's edge, where the solid corner is
      const corners = card.attributes.uv;
      for (let j = 0; j < corners.count; j++)
        corners.setXY(
          j,
          0.05 + corners.getX(j) * 0.9,
          0.05 + corners.getY(j) * 0.9,
        );
      const flat = card.toNonIndexed(),
        points = flat.attributes.position.count,
        shade = new THREE.Color(color).multiplyScalar(0.7 + random() * 0.5),
        fill = (values) =>
          new THREE.BufferAttribute(
            new Float32Array(points * 3).map((_, j) => values[j % 3]),
            3,
          );
      // light the whole card as part of the round clump
      flat.setAttribute("normal", fill(outward.toArray()));
      flat.setAttribute("smoothNormal", fill(outward.toArray()));
      flat.setAttribute("color", fill(shade.toArray()));
      flat.setAttribute(
        "surface",
        new THREE.BufferAttribute(new Float32Array(points), 1),
      );
      cards.push(flat);
    }
  return mergeGeometries([wood, ...cards]);
}
// The boulders that make up a rock. They are also what you bump into.
export function rockLumps(detail = 1) {
  const random = seededRandom(34),
    faces = detail === 1 ? 2 : 1;
  return [
    [0, 0.3, 0, 0.95, 0x9c948c],
    [0.8, 0.15, 0.25, 0.55, 0x877f78],
    [-0.75, 0.1, 0.4, 0.4, 0xa89f94],
  ].map(([x, y, z, radius, color]) => ({
    geometry: boulder(radius, random, faces).scale(1.15, 0.85, 1),
    color,
    centre: [x, y, z],
  }));
}

export const scenery = {
  tree(detail = 1) {
    const kit = new Kit("wood"),
      random = seededRandom(31);
    kit.add(
      lathe(
        [
          [0, 0],
          [0.46, 0],
          [0.24, 0.45],
          [0.19, 1.6],
          [0.24, 2.5],
          [0, 2.5],
        ],
        segmentsFor(9, detail),
      ),
      0x8a5a38,
    );
    // branches
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.7 + 0.4;
      kit.add(
        tube(
          [
            [0, 1.5 + i * 0.16, 0],
            [Math.cos(angle) * 0.45, 2.1 + i * 0.1, Math.sin(angle) * 0.45],
            [Math.cos(angle) * 0.8, 2.7, Math.sin(angle) * 0.8],
          ],
          0.075,
          segmentsFor(6, detail),
        ),
        0x8a5a38,
      );
    }
    const crown = [
      [0, 3.1, 0, 1.2],
      [0.95, 2.75, 0.25, 0.8],
      [-0.85, 2.85, -0.3, 0.85],
      [0.1, 2.7, -0.95, 0.75],
      [-0.2, 2.65, 0.95, 0.8],
      [0.2, 4.05, 0.1, 0.85],
    ];
    return withLeaves(
      kit,
      crown,
      330 * detail ** 2,
      0.92 / detail ** 0.7,
      0xa9b83c,
      random,
    );
  },
  pine(detail = 1) {
    const kit = new Kit("wood"),
      random = seededRandom(32);
    kit.add(
      roundedCylinder(0.2, 2.2, 0.12, 0.03, segmentsFor(9, detail)),
      0x7a4a2c,
    );
    const crown = [];
    for (let i = 0; i < 9; i++) {
      const height = i / 8;
      crown.push([0, 1.2 + height * 2.7, 0, 1.15 * (1 - height) + 0.14, 0.42]);
    }
    return withLeaves(
      kit,
      crown,
      250 * detail ** 2,
      0.78 / detail ** 0.7,
      0x6f9a52,
      random,
    );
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
    const kit = new Kit("cloth"),
      random = seededRandom(33);
    for (let i = 0; i < 6; i++)
      kit.add(
        ball(0.06, 1, 1, 1, 6),
        0xc23b2c,
        Math.cos(i * 1.9) * 0.6,
        0.5 + (i % 3) * 0.14,
        Math.sin(i * 1.9) * 0.55,
      );
    const crown = [
      [0, 0.35, 0, 0.55],
      [0.5, 0.25, 0.1, 0.4],
      [-0.45, 0.25, 0.15, 0.42],
      [0.05, 0.25, 0.45, 0.38],
    ];
    return withLeaves(
      kit,
      crown,
      90 * detail ** 2,
      0.62 / detail ** 0.7,
      0x9fb040,
      random,
    );
  },
  rock(detail = 1) {
    const kit = new Kit("stone");
    for (const { geometry, color, centre } of rockLumps(detail))
      kit.add(geometry, color, ...centre);
    return kit.geometry();
  },
  flower(detail = 1) {
    const kit = new Kit("plain");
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
          new THREE.OctahedronGeometry(0.078).scale(1, 0.4, 1),
          color,
          x + Math.cos(i * 1.257) * 0.085,
          height,
          z + Math.sin(i * 1.257) * 0.085,
        );
      kit.add(
        new THREE.OctahedronGeometry(0.06),
        0xff9a2e,
        x,
        height + 0.02,
        z,
      );
    }
    return kit.geometry();
  },
  // clumps of flat, curved grass blades
  tuft(detail = 1, blades = 6) {
    const kit = new Kit("plain");
    for (let i = 0; i < blades; i++) {
      const angle = (i / blades) * 6.283,
        height = 0.3 + (i % 3) * 0.09,
        // two sides make a flat blade that can be seen from both front and back
        blade = new THREE.ConeGeometry(0.045, height, 2, 2, true),
        positions = blade.attributes.position;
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
        i % 2 ? 0x6d8a2c : 0x88a03a,
        Math.cos(angle) * 0.07,
        0,
        Math.sin(angle) * 0.07,
        0,
        -angle,
      );
    }
    return kit.geometry();
  },
  grass(detail = 1) {
    return scenery.tuft(detail, 5);
  },
  cloud(detail = 1) {
    const kit = new Kit("plain");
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
