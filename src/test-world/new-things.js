// Your workbench. Everything here shows up in the test world (`pnpm test-world`) and nowhere else,
// so nothing in this file can break the real game. Save the file and the test world reloads.
//
// There is one example of each kind. Copy it, change it, or delete it.
// Docs/11-test-world.md explains the values, and how to move something into the real game.
import * as THREE from "three";
import {
  ball,
  Kit,
  roundedBox,
  roundedCylinder,
  torus,
} from "../graphics/shapes.js";

const WOOD = 0xb9743c,
  RED = 0xff5a4d,
  YELLOW = 0xffc933,
  BLUE = 0x3fa9f5,
  DARK = 0x4a4560,
  GLOWING = 0x6ff5ff;

// Press T, open Place, and it goes where you are looking. The front faces positive z.
export const NEW_BUILDINGS = [
  {
    name: "Telescope",
    solid: true, // false lets you walk through it
    model() {
      return new Kit()
        .add(roundedCylinder(1.6, 0.4), WOOD)
        .add(roundedCylinder(0.12, 1.2), DARK, 0, 0.4, 0)
        .add(roundedCylinder(0.2, 1.5, 0.28), BLUE, 0, 1.5, 0.5, -1.1)
        .add(torus(0.29, 0.05), YELLOW, 0, 2.18, -0.84, -1.1)
        .mesh();
    },
  },
];

// The same values as TOOLS in data.js, plus draw(), which builds what you hold.
export const NEW_TOOLS = [
  {
    id: "plasma",
    name: "Plasma Cutter",
    price: 12000,
    power: 4, // which layers it can dig, 1 to 4
    radius: 2.4, // size of the hole in metres
    rate: 0.12, // seconds between hits
    damage: 6, // to ore
    desc: "Cuts a tunnel you could drive through.",
    draw(kit, gripUpright) {
      kit
        .add(roundedBox(0.13, 0.13, 0.32, 0.04), RED, 0, 0.18, -0.06)
        .madeOf("steel")
        .add(roundedCylinder(0.035, 0.2), 0x8d9299, 0, 0.18, -0.2, -1.57)
        .madeOf("plain")
        .add(ball(0.055), GLOWING, 0, 0.18, -0.42)
        .madeOf()
        .add(roundedBox(0.055, 0.2, 0.08, 0.03), DARK, 0, 0.03, 0.05);
      gripUpright([0, 0.02, 0.05], 1); // the hand
    },
  },
];

// The same values as ITEMS in data.js.
export const NEW_ORES = {
  ruby: {
    name: "Ruby",
    price: 400,
    color: 0xe0284a,
    hp: 14, // how much damage it takes
    depth: [40, 54], // metres down, from and to
    veins: 90, // how many places it is found in
  },
};

// A whole ship. `fit` chooses the parts it flies like: 0 is the worst and 4 the best. -1 is none.
export const NEW_ROCKETS = [
  {
    name: "Flying Saucer",
    fit: { nose: 4, body: 4, engine: 4, fins: 4, boost: -1 },
    // where fire comes out: x, y, z, then its size
    flames: [
      [-1.1, 0.5, 0, 0.4],
      [1.1, 0.5, 0, 0.4],
    ],
    model() {
      const kit = new Kit()
        .madeOf("steel")
        .add(ball(2.4, 1, 0.28, 1), 0xb8c4d8, 0, 1.4, 0)
        .add(torus(2.35, 0.14), YELLOW, 0, 1.4, 0)
        .madeOf("plain")
        .add(ball(1.05, 1, 0.9, 1), GLOWING, 0, 1.9, 0)
        .madeOf();
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        kit.add(
          roundedCylinder(0.1, 1.2),
          DARK,
          Math.cos(angle) * 1.4,
          0,
          Math.sin(angle) * 1.4,
        );
      }
      return new THREE.Group().add(kit.mesh());
    },
  },
];
