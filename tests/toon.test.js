import { describe, expect, test } from "vitest";
import * as THREE from "three";
import {
  Kit,
  addSmoothNormals,
  ball,
  roundedCylinder,
  clamp,
  lathe,
  lerp,
  makeNoise,
  roundedBox,
  seededRandom,
  slab,
  smoothstep,
  torus,
  tube,
} from "../src/toon.js";

function sizeOf(geometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox.getSize(new THREE.Vector3());
}
function lowestPoint(geometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox.min.y;
}

describe("maths helpers", () => {
  test("clamp keeps a number in range", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(50, 0, 10)).toBe(10);
  });
  test("lerp blends between two numbers", () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(lerp(10, 20, 1)).toBe(20);
  });
  test("smooth step eases from 0 to 1", () => {
    expect(smoothstep(2, 4, 1)).toBe(0);
    expect(smoothstep(2, 4, 3)).toBe(0.5);
    expect(smoothstep(2, 4, 2.5)).toBeCloseTo(0.15625);
    expect(smoothstep(2, 4, 9)).toBe(1);
  });
});

describe("random numbers", () => {
  const take = (random, count) => Array.from({ length: count }, random);
  test("are the same for the same seed", () => {
    expect(take(seededRandom(7), 5)).toEqual(take(seededRandom(7), 5));
    expect(take(seededRandom(7), 5)).not.toEqual(take(seededRandom(8), 5));
  });
  test("stay between 0 and 1 and are spread out", () => {
    const numbers = take(seededRandom(1), 2000);
    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...numbers)).toBeLessThan(1);
    const average =
      numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
    expect(average).toBeCloseTo(0.5, 1);
  });
});

describe("noise", () => {
  const noise = makeNoise(7);
  test("is the same for the same seed", () => {
    expect(noise.noise3D(1.2, 3.4, 5.6)).toBe(
      makeNoise(7).noise3D(1.2, 3.4, 5.6),
    );
    expect(noise.noise3D(1.2, 3.4, 5.6)).not.toBe(
      makeNoise(8).noise3D(1.2, 3.4, 5.6),
    );
  });
  test("is smooth, with no sudden jumps", () => {
    for (let x = -5; x < 5; x += 0.01) {
      const change =
        noise.noise3D(x + 0.01, 0.3, 0.7) - noise.noise3D(x, 0.3, 0.7);
      expect(Math.abs(change)).toBeLessThan(0.05);
    }
  });
  test("stays between -1 and 1", () => {
    for (let i = 0; i < 500; i++)
      expect(
        Math.abs(noise.layeredNoise(i * 0.37, i * 0.73)),
      ).toBeLessThanOrEqual(1);
  });
});

describe("shapes", () => {
  test("rounded box has the size asked for", () => {
    const size = sizeOf(roundedBox(2, 1, 3, 0.2));
    expect(size.x).toBeCloseTo(2);
    expect(size.y).toBeCloseTo(1);
    expect(size.z).toBeCloseTo(3);
  });
  test("ball can be stretched", () => {
    const size = sizeOf(ball(1, 1, 0.5, 1));
    expect(size.y).toBeCloseTo(1);
    expect(size.x).toBeCloseTo(2, 1);
  });
  test("can stands on the ground and can be wider at the top", () => {
    const shape = roundedCylinder(0.5, 2, 1);
    expect(lowestPoint(shape)).toBeCloseTo(0);
    expect(sizeOf(shape).y).toBeCloseTo(2);
    expect(sizeOf(shape).x).toBeCloseTo(2, 1);
  });
  test("torus lies flat", () => {
    const size = sizeOf(torus(1, 0.1));
    expect(size.y).toBeCloseTo(0.2, 1);
    expect(size.x).toBeCloseTo(2.2, 1);
  });
  test("tube, lathe and slab span their points", () => {
    expect(
      sizeOf(
        tube(
          [
            [0, 0, 0],
            [0, 3, 0],
          ],
          0.1,
        ),
      ).y,
    ).toBeCloseTo(3, 1);
    expect(
      sizeOf(
        lathe([
          [0, 0],
          [1, 1],
          [0, 2],
        ]),
      ).y,
    ).toBeCloseTo(2, 1);
    expect(
      sizeOf(
        slab(
          [
            [0, 0],
            [2, 0],
            [2, 1],
            [0, 1],
          ],
          0.1,
          0.01,
        ),
      ).x,
    ).toBeCloseTo(2.02, 1);
  });
});

describe("Kit", () => {
  test("joins shapes, moving and colouring each one", () => {
    const red = ball(1);
    const blue = ball(1);
    const geometry = new Kit()
      .add(red, 0xff0000)
      .add(blue, 0x0000ff, 5)
      .geometry();
    const { position, color } = geometry.attributes;
    expect(position.count).toBe(red.index.count + blue.index.count);
    expect([color.getX(0), color.getZ(0)]).toEqual([1, 0]);
    const last = position.count - 1;
    expect([color.getX(last), color.getZ(last)]).toEqual([0, 1]);
    expect(sizeOf(geometry).x).toBeCloseTo(7, 1);
  });
  test("adds an outline, which can be turned off", () => {
    const kit = new Kit().add(ball(1), 0xff0000);
    expect(kit.mesh().children).toHaveLength(1);
    expect(kit.mesh(false).children).toHaveLength(0);
  });
});

test("outline directions match where corners meet", () => {
  const box = addSmoothNormals(new THREE.BoxGeometry(1, 1, 1));
  const { position, smoothNormal } = box.attributes;
  for (let i = 0; i < position.count; i++) {
    const outward = Math.sign(position.getX(i)) / Math.sqrt(3);
    expect(smoothNormal.getX(i)).toBeCloseTo(outward);
  }
});
