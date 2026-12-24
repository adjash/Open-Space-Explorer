// @vitest-environment happy-dom
// Checks that every model builds, has a sensible size and has no broken points.
import { beforeAll, describe, expect, test } from "vitest";
import { Box3, Vector3 } from "three";
import { PADS, PLANETS, TOOLS } from "../src/data.js";
import * as models from "../src/models/index.js";
import { oreGeometry } from "../src/world/ores.js";

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = () =>
    new Proxy({}, { get: (target, name) => target[name] ?? (() => {}) });
});

function sizeOf(model) {
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  for (const length of size.toArray()) {
    expect(Number.isFinite(length)).toBe(true);
    expect(length).toBeGreaterThan(0);
  }
  return size;
}
const fullRocket = (tier) => ({
  nose: tier,
  body: tier,
  engine: tier,
  fins: tier,
  boost: tier >= 2 ? tier : -1,
});

test("buildings are bigger than the player", () => {
  expect(sizeOf(models.forge()).y).toBeGreaterThan(4);
  expect(sizeOf(models.shop()).y).toBeGreaterThan(4);
});
test("shopkeepers can be found by the game", () => {
  expect(models.forge().userData.npc).toBeDefined();
  expect(models.shop().userData.npc).toBeDefined();
});
test.each(PADS.map((pad, level) => [pad.name, level]))("%s", (name, level) => {
  sizeOf(models.pad(level));
  expect(models.PAD_TOP[level]).toBeGreaterThan(0);
});
test.each(TOOLS.map((tool) => tool.id))("the %s has a model", (id) => {
  sizeOf(models.tool(id));
});
test("the parachute", () => sizeOf(models.parachute()));

describe("rockets", () => {
  test("get taller with each tier", () => {
    const heights = [0, 1, 2, 3, 4].map(
      (tier) => sizeOf(models.rocket(fullRocket(tier))).y,
    );
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
  });
  test("can be drawn with parts missing", () => {
    const empty = { nose: -1, body: -1, engine: -1, fins: -1, boost: -1 };
    for (const slot of ["nose", "body", "engine", "fins"])
      for (let tier = 0; tier < 5; tier++)
        sizeOf(models.rocket({ ...empty, [slot]: tier }));
  });
  test("start with flames off, and only have boosters when fitted", () => {
    const { flames, boosters } = models.rocket(fullRocket(3)).userData;
    expect(flames.every((flame) => !flame.visible)).toBe(true);
    expect(boosters).toHaveLength(2);
    expect(models.rocket(fullRocket(1)).userData.boosters).toHaveLength(0);
  });
});

describe("small models", () => {
  const check = (geometry) => {
    expect(geometry.attributes.position.count).toBeGreaterThan(0);
    expect(geometry.attributes.smoothNormal).toBeDefined();
    geometry.computeBoundingBox();
    const size = geometry.boundingBox.getSize(new Vector3());
    expect(size.length()).toBeGreaterThan(0.1);
    return geometry.attributes.position.count;
  };
  test.each(Object.keys(models.scenery))("%s has a lighter version", (name) => {
    const detailed = check(models.scenery[name](1));
    expect(check(models.scenery[name](0.5))).toBeLessThanOrEqual(detailed);
  });
  test.each(PLANETS.home.ores)("%s", (type) => {
    check(oreGeometry(type));
  });
});
