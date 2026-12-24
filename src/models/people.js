// The shopkeepers.
import * as THREE from "three";
import { inkMaterial } from "../graphics/materials.js";
import {
  roundedBox,
  ball,
  lathe,
  roundedCylinder,
  torus,
  slab,
  Kit,
} from "../graphics/shapes.js";
import { seededRandom } from "../maths.js";
import { tinted, limb } from "./shared-parts.js";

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
