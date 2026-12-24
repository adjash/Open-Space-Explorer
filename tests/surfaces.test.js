import { existsSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import * as THREE from "three";
import { SURFACES } from "../src/graphics/surfaces.js";
import {
  Kit,
  ball,
  boulder,
  shard,
  surfaceForColor,
} from "../src/graphics/shapes.js";
import { seededRandom } from "../src/maths.js";

const surfaceOf = (hex) => surfaceForColor(new THREE.Color(hex));

describe("surfaces", () => {
  test("are picked from the colour", () => {
    expect(surfaceOf(0xb9743c)).toBe("wood");
    expect(surfaceOf(0x4fa83a)).toBe("leaf");
    expect(surfaceOf(0x8a857d)).toBe("stone");
    expect(surfaceOf(0xc9432f)).toBe("metal");
    expect(surfaceOf(0xffffff)).toBe("metal");
  });
  test("can be chosen for each shape", () => {
    const { surface } = new Kit("cloth")
      .add(ball(1), 0xb9743c)
      .madeOf("steel")
      .add(ball(1), 0xb9743c)
      .geometry().attributes;
    expect(surface.getX(0)).toBe(SURFACES.cloth);
    expect(surface.getX(surface.count - 1)).toBe(SURFACES.steel);
  });
  test("every picture is in the project", () => {
    const source = readFileSync("src/graphics/surfaces.js", "utf8"),
      names = source.match(/TEXTURE_NAMES = \[([^\]]+)/)[1].match(/\w+/g);
    expect(names.length).toBe(10);
    for (const name of names)
      expect(existsSync(`public/textures/${name}.jpg`)).toBe(true);
    expect(existsSync("public/textures/leaf-cluster.png")).toBe(true);
  });
});

test("boulders are lumpy but have no gaps", () => {
  const { position } = boulder(1, seededRandom(1)).attributes,
    corners = new Map();
  for (let i = 0; i < position.count; i++) {
    const point = new THREE.Vector3().fromBufferAttribute(position, i);
    expect(point.length()).toBeGreaterThan(0.7);
    expect(point.length()).toBeLessThan(1.2);
    const key = point
      .toArray()
      .map((value) => value.toFixed(3))
      .join();
    corners.set(key, (corners.get(key) || 0) + 1);
  }
  // each corner is shared by several faces
  expect(Math.min(...corners.values())).toBeGreaterThanOrEqual(5);
});
test("crystals stand on the ground", () => {
  const geometry = shard(0.1, 0.8);
  geometry.computeBoundingBox();
  expect(geometry.boundingBox.min.y).toBeCloseTo(0);
  expect(geometry.boundingBox.max.y).toBeCloseTo(0.8);
});
