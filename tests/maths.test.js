import { describe, expect, test } from "vitest";
import {
  clamp,
  lerp,
  makeNoise,
  seededRandom,
  smoothstep,
} from "../src/maths.js";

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
