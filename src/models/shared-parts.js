// Bits that several models use.
import * as THREE from "three";
import { roundedBox, ball, tube, Kit } from "../graphics/shapes.js";

export const WHITE = 0xffffff,
  WOOD = 0xb9743c,
  DARK_WOOD = 0x8f5429,
  METAL = 0xb8c4d8,
  DARK = 0x4a4560,
  RED = 0xff5a4d,
  YELLOW = 0xffc933,
  BLUE = 0x3fa9f5,
  TEAL = 0x2fc7b0,
  CREAM = 0xfff1d6;
export const groupOf = (...children) => {
  const group = new THREE.Group();
  group.add(...children);
  return group;
};
export const glow = (color) => new THREE.MeshBasicMaterial({ color: color });
export const tinted = (color, random, spread = 0.25) =>
  new THREE.Color(color).multiplyScalar(1 - spread / 2 + random() * spread);

export function bolts(kit, points, size = 0.03) {
  kit.madeOf("steel");
  for (const point of points)
    kit.add(ball(size, 1, 1, 1, 6), 0x777a80, ...point);
}
// A board that was cut and nailed by hand, so it never sits quite straight.
export function board(
  kit,
  size,
  color,
  position,
  random,
  rotation = [0, 0, 0],
) {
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
export function crate(kit, size, [x, y, z], turn, random) {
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
export function corrugated(width, length, thickness = 0.03) {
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
export function limb(kit, points, thickness, color) {
  kit.add(tube(points, thickness, 10), color);
  for (const end of [points[0], points[points.length - 1]])
    kit.add(ball(thickness, 1, 1, 1, 10), color, ...end);
}
