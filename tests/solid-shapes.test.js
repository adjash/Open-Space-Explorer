import { describe, expect, test } from "vitest";
import { Matrix4, Quaternion, Vector3 } from "three";
import { rockLumps } from "../src/models/index.js";
import { Lump, SolidBall, SolidModel } from "../src/world/solid-shapes.js";

const normal = new Vector3();

describe("solid rocks", () => {
  const [{ geometry, centre }] = rockLumps();
  const lump = new Lump(geometry, centre),
    middle = new Vector3(...centre),
    positions = geometry.attributes.position;
  const corner = (i) => new Vector3().fromBufferAttribute(positions, i);

  test("the solid shape matches the rock you see", () => {
    for (let i = 0; i < positions.count; i += 3) {
      const onFace = corner(i)
        .add(corner(i + 1))
        .add(corner(i + 2))
        .divideScalar(3);
      const at = (share) => onFace.clone().multiplyScalar(share).add(middle);
      expect(Math.abs(lump.touch(at(1), normal))).toBeLessThan(0.05);
      expect(lump.touch(at(0.8), normal)).toBeGreaterThan(0);
      expect(lump.touch(at(1.2), normal)).toBeLessThan(0);
    }
  });
  test("moves, turns and grows with the model", () => {
    const place = new Vector3(10, 5, -3);
    const rock = new SolidModel(
      [lump],
      new Matrix4().compose(
        place,
        new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2),
        new Vector3(2, 2, 2),
      ),
    );
    expect(rock.touch(place, normal)).toBeGreaterThan(0.2);
    expect(rock.touch(new Vector3(10, 9, -3), normal)).toBeLessThan(0);
    // turned a quarter, so its top now points along -x
    rock.touch(new Vector3(8.5, 5, -3), normal);
    expect(normal.x).toBeLessThan(-0.7);
  });
});

test("a solid ball pushes straight out from its middle", () => {
  const ball = new SolidBall(new Vector3(1, 2, 3), 0.5);
  expect(ball.touch(new Vector3(1.3, 2, 3), normal)).toBeCloseTo(0.2);
  expect(normal.toArray()).toEqual([1, 0, 0]);
  expect(ball.touch(new Vector3(1, 3, 3), normal)).toBeCloseTo(-0.5);
});
