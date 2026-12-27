// The shovels, picks and drills, and the hand that holds them.
import * as THREE from "three";
import { toonMaterial, inkMaterial } from "../graphics/materials.js";
import {
  roundedBox,
  ball,
  roundedCylinder,
  torus,
  tube,
  boulder,
  shard,
  Kit,
} from "../graphics/shapes.js";
import { seededRandom, lerp } from "../maths.js";
import { WHITE, WOOD, DARK_WOOD, bolts, limb } from "./shared-parts.js";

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

/** draw(kit, gripUpright) builds a tool that is not in this file. */
export function tool(id, draw) {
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
  draw?.(kit, gripUpright);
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
