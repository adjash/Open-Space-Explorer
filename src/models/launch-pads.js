// The launch pads.
import * as THREE from "three";
import { INK } from "../graphics/materials.js";
import {
  roundedBox,
  ball,
  roundedCylinder,
  torus,
  tube,
  slab,
  Kit,
} from "../graphics/shapes.js";
import { sign } from "./buildings.js";
import {
  WHITE,
  WOOD,
  DARK_WOOD,
  METAL,
  DARK,
  RED,
  YELLOW,
  CREAM,
  groupOf,
} from "./shared-parts.js";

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
