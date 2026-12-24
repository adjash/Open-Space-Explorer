import { describe, expect, test } from "vitest";
import * as THREE from "three";
import {
  Kit,
  addSmoothNormals,
  ball,
  roundedCylinder,
  lathe,
  roundedBox,
  slab,
  torus,
  tube,
} from "../src/graphics/shapes.js";

function sizeOf(geometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox.getSize(new THREE.Vector3());
}
function lowestPoint(geometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox.min.y;
}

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
