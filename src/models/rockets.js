// Every part a rocket can have, and putting them together.
import * as THREE from "three";
import {
  INK,
  toonMaterial,
  TOON_MATERIAL,
  INK_MATERIAL,
} from "../graphics/materials.js";
import {
  addSmoothNormals,
  roundedBox,
  ball,
  lathe,
  roundedCylinder,
  torus,
  tube,
  slab,
  Kit,
} from "../graphics/shapes.js";
import { seededRandom } from "../maths.js";
import {
  WHITE,
  WOOD,
  METAL,
  DARK,
  RED,
  YELLOW,
  BLUE,
  TEAL,
  CREAM,
  tinted,
  bolts,
  limb,
} from "./shared-parts.js";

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
