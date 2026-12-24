// The forge, the shop and the things standing around town.
import * as THREE from "three";
import { Vector3 } from "three";
import {
  roundedBox,
  ball,
  lathe,
  roundedCylinder,
  torus,
  tube,
  Kit,
  signTexture,
} from "../graphics/shapes.js";
import { seededRandom } from "../maths.js";
import { person } from "./people.js";
import {
  WOOD,
  DARK_WOOD,
  YELLOW,
  groupOf,
  glow,
  tinted,
  bolts,
  board,
  crate,
  corrugated,
  limb,
} from "./shared-parts.js";

export function sign(text, width, height, background, foreground, fontSize) {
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
