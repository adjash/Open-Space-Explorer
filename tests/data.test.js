// Catches mistakes when adding ores, tools, parts or goals.
import { describe, expect, test } from "vitest";
import {
  GEAR,
  GOALS,
  ITEMS,
  MILESTONES,
  PADS,
  PARTS,
  PLANETS,
  SLOTS,
  TIER_NAMES,
  TOOLS,
} from "../src/data.js";

const newSave = () => ({
  money: 0,
  gear: { tool: 0, bag: 0, jet: 0, lamp: 0, scanner: 0 },
  fit: { nose: -1, body: -1, engine: -1, fins: -1, boost: -1 },
  pad: 0,
  best: 0,
  orbits: 0,
  stats: { mined: 0, sold: 0, launches: 0, by: {} },
});

describe("ores", () => {
  test.each(PLANETS.home.ores)("%s has everything the game needs", (ore) => {
    const item = ITEMS[ore];
    expect(item.name).toBeTruthy();
    expect(item.price).toBeGreaterThan(0);
    expect(item.hp).toBeGreaterThan(0);
    expect(item.veins).toBeGreaterThan(0);
    expect(item.depth[1]).toBeGreaterThan(item.depth[0]);
  });
});

describe("ground layers", () => {
  const { layers } = PLANETS.home;
  test("get deeper in order", () => {
    const depths = layers.map((layer) => layer.to);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });
  test.each(layers)("$name can be dug by some tool", (layer) => {
    expect(TOOLS.some((tool) => tool.power >= layer.power)).toBe(true);
  });
});

describe("shop stock", () => {
  test.each(Object.entries(GEAR))(
    "%s upgrades are complete",
    (kind, levels) => {
      expect(levels[0].price).toBe(0);
      for (const level of levels.slice(1)) {
        expect(level.price).toBeGreaterThan(0);
        expect(level.name).toBeTruthy();
        expect(level.desc).toBeTruthy();
      }
    },
  );
  test.each(SLOTS.map((slot) => slot.id))("%s parts are complete", (slot) => {
    expect(PARTS[slot]).toHaveLength(TIER_NAMES.length);
    for (const part of PARTS[slot].filter(Boolean)) {
      expect(part.price).toBeGreaterThan(0);
      expect(part.mass).toBeGreaterThan(0);
    }
  });
  test("every tank can be launched from a pad that exists", () => {
    for (const tank of PARTS.body) expect(PADS[tank.pad]).toBeDefined();
  });
});

describe("goals", () => {
  test("have different ids", () => {
    expect(new Set(GOALS.map((goal) => goal.id)).size).toBe(GOALS.length);
  });
  test.each(GOALS)("$id is not already done in a new game", (goal) => {
    expect(goal.done(newSave())).toBe(false);
  });
  test.each(GOALS.filter((goal) => goal.progress))(
    "$id shows progress that starts at zero",
    (goal) => {
      const [now, target] = goal.progress(newSave());
      expect(now).toBe(0);
      expect(target).toBeGreaterThan(0);
    },
  );
});

test("height prizes go up", () => {
  for (let i = 1; i < MILESTONES.length; i++) {
    expect(MILESTONES[i][0]).toBeGreaterThan(MILESTONES[i - 1][0]);
    expect(MILESTONES[i][1]).toBeGreaterThan(MILESTONES[i - 1][1]);
  }
});
