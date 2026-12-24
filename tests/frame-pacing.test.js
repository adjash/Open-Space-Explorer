import { describe, expect, test } from "vitest";
import { Pacer } from "../src/graphics/frame-pacing.js";

/** Plays a list of refresh times over and over, and returns the gaps between drawn frames. */
const gapsBetweenFrames = (pacer, refreshTimes, count = 600) => {
  let now = 1000,
    last = null;
  const gaps = [];
  for (let i = 0; i < count; i++) {
    now += refreshTimes[i % refreshTimes.length];
    if (pacer.skip(now)) continue;
    if (last !== null) gaps.push(now - last);
    last = now;
  }
  return gaps;
};

describe("frame pacing", () => {
  test("a 60 Hz screen draws on every refresh, even with late frames", () => {
    expect(gapsBetweenFrames(new Pacer(), [16.7])).toHaveLength(599);
    expect(gapsBetweenFrames(new Pacer(), [16.7, 16.7, 33.4])).toHaveLength(
      599,
    );
  });
  test("a 120 Hz screen keeps its full speed when frames are on time", () => {
    const gaps = gapsBetweenFrames(new Pacer(), [8.3]);
    expect(gaps).toHaveLength(599);
  });
  test("one long frame now and then changes nothing", () => {
    const pacer = new Pacer();
    gapsBetweenFrames(pacer, [...Array(30).fill(8.3), 60]);
    expect(pacer.halved).toBe(false);
  });
  test("a 120 Hz screen that keeps missing frames settles on an even 60", () => {
    const pacer = new Pacer();
    gapsBetweenFrames(pacer, [8.3, 16.6, 8.3]);
    expect(pacer.halved).toBe(true);
    for (const gap of gapsBetweenFrames(pacer, [8.3]).slice(2))
      expect(gap).toBeCloseTo(16.6);
  });
  test("choosing a graphics setting starts afresh", () => {
    const pacer = new Pacer();
    gapsBetweenFrames(pacer, [8.3, 16.6, 8.3]);
    pacer.reset();
    expect(gapsBetweenFrames(pacer, [8.3], 50)).toHaveLength(49);
  });
});
