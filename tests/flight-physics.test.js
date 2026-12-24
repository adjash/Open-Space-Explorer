import { beforeEach, describe, expect, test, vi } from "vitest";
import { Vector3 } from "three";
import { PARTS, PLANETS } from "../src/data.js";
import { Flight, estimate, specs } from "../src/game/flight-physics.js";

const planet = PLANETS.home;
const rocketOfTier = (tier, boost = -1) => ({
  nose: tier,
  body: tier,
  engine: tier,
  fins: tier,
  boost,
});
const launch = (parts) => new Flight(planet, parts, new Vector3(0, 6, 0));

// Wobble is random, so fix it to get the same flight every time.
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});

describe("specs", () => {
  test("adds up weight, fuel and thrust", () => {
    const result = specs(rocketOfTier(3, 3));
    const { nose, body, engine, fins, boost } = PARTS;
    const parts = [nose[3], body[3], engine[3], fins[3]];
    const empty = parts.reduce((sum, part) => sum + part.mass, 0);
    expect(result.dry).toBeCloseTo(empty);
    expect(result.fuel).toBe(body[3].fuel);
    expect(result.mass).toBeCloseTo(
      empty + body[3].fuel + boost[3].mass + boost[3].fuel,
    );
    expect(result.thrust).toBe(engine[3].thrust + boost[3].thrust);
  });
  test("is ready only with a nose, tank, engine and fins", () => {
    expect(specs(rocketOfTier(0)).ready).toBe(true);
    expect(specs({ ...rocketOfTier(0), fins: -1 }).ready).toBe(false);
  });
});

describe("estimated height", () => {
  test("better parts go higher", () => {
    const heights = [0, 1, 2, 3].map((tier) =>
      estimate(planet, rocketOfTier(tier)),
    );
    expect(heights[0]).toBeGreaterThan(100);
    expect(heights[1]).toBeGreaterThan(500);
    for (let i = 1; i < heights.length; i++)
      expect(heights[i]).toBeGreaterThan(heights[i - 1]);
  });
  test("boosters let the scrapyard rocket pass 2,000 m and steel reach space", () => {
    expect(estimate(planet, rocketOfTier(2, 2))).toBeGreaterThan(2000);
    expect(estimate(planet, rocketOfTier(3, 3))).toBeGreaterThan(
      planet.spaceAt,
    );
  });
  test("is zero when parts are missing or it is too heavy", () => {
    expect(estimate(planet, { ...rocketOfTier(0), engine: -1 })).toBe(0);
    expect(estimate(planet, { ...rocketOfTier(4), engine: 0 })).toBe(0);
  });
});

describe("flying", () => {
  test("climbs, burns its fuel, then falls", () => {
    const flight = launch(rocketOfTier(1));
    for (let i = 0; i < 60; i++) flight.step(1 / 60);
    expect(flight.altitude).toBeGreaterThan(5);
    expect(flight.fuel).toBeLessThan(PARTS.body[1].fuel);
    for (let i = 0; i < 60 * 25; i++) flight.step(1 / 60);
    expect(flight.fuel).toBe(0);
    expect(flight.climbSpeed).toBeLessThan(0);
    expect(flight.highest).toBeGreaterThan(flight.altitude);
  });
  test("stays on the pad with the engine off", () => {
    const flight = launch(rocketOfTier(1));
    flight.engine = false;
    for (let i = 0; i < 120; i++) flight.step(1 / 60);
    expect(flight.lift).toBe(false);
    expect(flight.altitude).toBeCloseTo(0);
  });
  test("steering tips the rocket over", () => {
    const flight = launch(rocketOfTier(4));
    flight.calm = true;
    for (let i = 0; i < 60; i++) flight.step(1 / 60, new Vector3(0, 0, -1));
    expect(flight.nose.x).toBeGreaterThan(0.2);
  });
  test("a parachute slows the fall", () => {
    const fall = (chute) => {
      const flight = launch(rocketOfTier(1));
      flight.pos.y += 500;
      flight.engine = false;
      flight.lift = true;
      flight.chute = chute;
      for (let i = 0; i < 300; i++) flight.step(1 / 60);
      return -flight.climbSpeed;
    };
    expect(fall(true)).toBeLessThan(12);
    expect(fall(false)).toBeGreaterThan(30);
  });
  test("dropping boosters makes it lighter, and only works once", () => {
    const flight = launch(rocketOfTier(3, 3));
    const before = flight.mass;
    expect(flight.drop()).toBe(true);
    const { mass, fuel } = PARTS.boost[3];
    expect(flight.mass).toBeCloseTo(before - mass - fuel);
    expect(flight.drop()).toBe(false);
  });
});

test("following the guide takes the best rocket to orbit", () => {
  const flight = launch(rocketOfTier(4, 4));
  let seconds = 0;
  while (!flight.orbit && seconds < 900) {
    const guide = flight.guide();
    flight.engine = guide.engine;
    flight.step(1 / 60, flight.autosteer(guide.dir));
    if (flight.boosters && flight.boosterFuel <= 0) flight.drop();
    seconds += 1 / 60;
  }
  expect(flight.orbit).toBe(true);
});
