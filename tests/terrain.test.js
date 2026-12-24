import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { Scene, Vector3 } from "three";
import { ITEMS, PLANETS } from "../src/data.js";
import { Ores } from "../src/world/ores.js";
import { SITES, Terrain } from "../src/world/terrain.js";

let scene, terrain;
const freshTerrain = () => new Terrain(new Scene(), PLANETS.home);
const field = new Vector3(35, 0, -20); // open ground away from town
const down = new Vector3(0, -1, 0);

beforeAll(() => {
  scene = new Scene();
  terrain = new Terrain(scene, PLANETS.home);
  field.y = terrain.height(field.x, field.z);
});

describe("the island", () => {
  test("is the same every time", () => {
    const other = freshTerrain();
    for (let x = -80; x <= 80; x += 10)
      expect(other.height(x, x / 2)).toBe(terrain.height(x, x / 2));
  });
  test("has flat ground in town and at the launch site", () => {
    expect(terrain.height(0, 0)).toBeCloseTo(6);
    expect(terrain.height(SITES.pad.x, SITES.pad.z)).toBeCloseTo(6);
  });
  test("is surrounded by sea", () => {
    for (const [x, z] of [
      [-95, 0],
      [95, 0],
      [0, -95],
      [0, 95],
    ])
      expect(terrain.height(x, z)).toBeLessThan(0);
  });
});

describe("solid ground and air", () => {
  test("density is positive below the surface and negative above", () => {
    expect(terrain.density(field.x, field.y - 1, field.z)).toBeGreaterThan(0);
    expect(terrain.density(field.x, field.y + 1, field.z)).toBeLessThan(0);
  });
  test("flat ground points up", () => {
    expect(terrain.normal(0, 6, 0).y).toBeCloseTo(1, 1);
  });
  test("a ray straight down finds the surface", () => {
    const from = new Vector3(field.x, field.y + 3, field.z);
    const hit = terrain.raycast(from, down, 10);
    expect(hit.distance).toBeCloseTo(3, 0);
    expect(hit.point.y).toBeCloseTo(field.y, 0);
    expect(terrain.raycast(from, down, 1)).toBeNull();
  });
});

test("layers change with depth", () => {
  const layerAt = (depth) =>
    terrain.layerAt(new Vector3(field.x, field.y - depth, field.z)).name;
  expect([2, 10, 25, 40].map(layerAt)).toEqual([
    "Dirt",
    "Stone",
    "Hardrock",
    "Glowcore",
  ]);
});

describe("where digging is allowed", () => {
  const canDig = (x, z, depth = 1) =>
    terrain.canDig(new Vector3(x, terrain.height(x, z) - depth, z));
  test("in the fields", () => expect(canDig(field.x, field.z)).toBe(true));
  test("not in town or at the launch site", () => {
    expect(canDig(0, 0)).toBe(false);
    expect(canDig(SITES.pad.x, SITES.pad.z)).toBe(false);
  });
  test("deep under town", () => expect(canDig(0, 0, 20)).toBe(true));
  test("not in the sea", () => expect(canDig(90, 0)).toBe(false));
  test("not through bedrock", () => expect(canDig(35, -20, 70)).toBe(false));
});

describe("digging", () => {
  let dug;
  beforeEach(() => {
    dug = freshTerrain();
  });
  test("makes a hole of the right size", () => {
    expect(dug.carve(field.x, field.y - 2, field.z, 1.5)).toBeGreaterThan(0);
    const density = (dx) => dug.density(field.x + dx, field.y - 2, field.z);
    expect(density(0)).toBeLessThan(0);
    expect(density(1)).toBeLessThan(0);
    expect(density(2.5)).toBeGreaterThan(0);
  });
  test("holes survive saving and loading", () => {
    dug.carve(field.x, field.y - 1, field.z, 1.2);
    dug.carve(field.x, field.y - 2.5, field.z, 1.2);
    const loaded = freshTerrain();
    loaded.load(dug.save());
    for (let depth = 0; depth < 6; depth += 0.5)
      expect(loaded.density(field.x, field.y - depth, field.z)).toBeCloseTo(
        dug.density(field.x, field.y - depth, field.z),
        1,
      );
  });
  test("a damaged save is ignored", () => {
    dug.load("%%%");
    expect(dug.edits).toEqual([]);
  });
});

test("the drawn ground matches the solid ground", () => {
  terrain.carve(field.x, field.y - 1, field.z, 1.5);
  terrain.flush();
  expect(terrain.chunks.size).toBeGreaterThan(0);
  for (const mesh of terrain.chunks.values()) {
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i += 7) {
      const density = terrain.density(
        position.getX(i),
        position.getY(i),
        position.getZ(i),
      );
      expect(Math.abs(density)).toBeLessThan(0.6);
    }
    const highest = Math.max(...mesh.geometry.index.array);
    expect(highest).toBeLessThan(position.count);
  }
});

describe("ore", () => {
  let ores;
  beforeAll(() => {
    ores = new Ores(scene, terrain);
  });
  test("every kind can be found, at its own depth", () => {
    for (const type of PLANETS.home.ores) {
      const buried = ores.list.filter(
        (ore) => ore.type === type && !ore.onSurface,
      );
      expect(buried.length).toBeGreaterThan(20);
      for (const ore of buried) {
        const depth = terrain.height(ore.pos.x, ore.pos.z) - ore.pos.y;
        expect(depth).toBeGreaterThan(ITEMS[type].depth[0] - 6);
        expect(depth).toBeLessThan(ITEMS[type].depth[1] + 6);
      }
    }
  });
  test("some copper and coal lies on the surface to start with", () => {
    const surface = ores.list.filter((ore) => ore.onSurface);
    const kinds = new Set(surface.map((ore) => ore.type));
    expect(kinds).toEqual(new Set(["coal", "copper"]));
  });
  test("none is in town", () => {
    for (const ore of ores.list.filter((ore) => ore.onSurface))
      expect(Math.hypot(ore.pos.x, ore.pos.z + 3)).toBeGreaterThan(18);
  });
  test("aiming at a lump finds it, until it is mined", () => {
    const ore = ores.list.find((ore) => ore.onSurface);
    const above = ore.pos.clone().add(new Vector3(0, 3, 0));
    expect(ores.raycast(above, down, 5).ore).toBe(ore);
    ores.mine(ore);
    expect(ores.raycast(above, down, 5)?.ore).not.toBe(ore);
  });
  test("mined ore stays mined after loading", () => {
    const loaded = new Ores(new Scene(), terrain);
    loaded.load([3, 5]);
    expect(loaded.list[3].hp).toBe(0);
    expect(loaded.list[4].hp).toBeGreaterThan(0);
    expect([...loaded.mined]).toEqual([3, 5]);
  });
});
