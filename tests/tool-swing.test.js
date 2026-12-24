import { describe, expect, test } from "vitest";
import { canSwing, isCarrying, swingPose } from "../src/game/tool-swing.js";

const TIP_UP = 3;
const FORWARD = 2;

describe("swinging hand tools", () => {
  test("only the shovel and pickaxe swing", () => {
    expect(canSwing("shovel")).toBe(true);
    expect(canSwing("pick")).toBe(true);
    expect(canSwing("drill")).toBe(false);
  });
  test("the shovel rests with its blade pointing down", () => {
    expect(swingPose("shovel", 1, "miss", 0)[TIP_UP]).toBeLessThan(0);
  });
  test.each(["shovel", "pick"])("the %s moves without jumping", (tool) => {
    for (const result of ["dig", "clank", "miss"]) {
      let before = swingPose(tool, 0, result, 1);
      for (let progress = 0.01; progress <= 1; progress += 0.01) {
        const pose = swingPose(tool, progress, result, 1);
        pose.forEach((value, axis) => {
          expect(Number.isFinite(value)).toBe(true);
          expect(Math.abs(value - before[axis])).toBeLessThan(0.2);
        });
        before = pose;
      }
      // holding the button runs one stroke into the next
      swingPose(tool, 1, result, 1).forEach((value, axis) =>
        expect(value).toBeCloseTo(swingPose(tool, 0, result, 1)[axis]),
      );
    }
  });
  test("a stab goes forward, and a clank bounces back", () => {
    const start = swingPose("shovel", 0, "dig", 1)[FORWARD];
    expect(swingPose("shovel", 0.13, "dig", 1)[FORWARD]).toBeGreaterThan(start);
    const bounced = swingPose("shovel", 0.27, "clank", 1)[FORWARD];
    expect(bounced).toBeLessThan(
      swingPose("shovel", 0.27, "dig", 1)[FORWARD] - 0.2,
    );
  });
  test("soil sits on the blade only after digging, until the toss", () => {
    expect(isCarrying(0.4, "dig")).toBe(true);
    expect(isCarrying(0.05, "dig")).toBe(false);
    expect(isCarrying(0.9, "dig")).toBe(false);
    expect(isCarrying(0.4, "clank")).toBe(false);
  });
});
