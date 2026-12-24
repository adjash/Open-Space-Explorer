import { beforeAll, describe, expect, test, vi } from "vitest";
import { Scene, Vector3 } from "three";
import { PLANETS } from "../src/data.js";
import { SITES, Terrain } from "../src/world/terrain.js";
import { Puffs } from "../src/world/particles.js";
import { Scenery } from "../src/world/scenery.js";
import { Sky } from "../src/world/sky.js";

describe("plants", () => {
  let plants, terrain;
  beforeAll(() => {
    const scene = new Scene();
    terrain = new Terrain(scene, PLANETS.home);
    for (const site of Object.values(SITES))
      site.y = terrain.height(site.x, site.z);
    plants = new Scenery(scene, terrain);
    plants.place(new Vector3(0, 7, 0));
  });
  const standing = (kind) => plants.kinds[kind].items.filter(Boolean);

  test.each(["tree", "pine", "palm", "bush", "rock", "flower", "tuft"])(
    "%s grows on the ground, clear of buildings",
    (kind) => {
      expect(standing(kind).length).toBeGreaterThan(10);
      for (const [x, y, z] of standing(kind)) {
        expect(y).toBeCloseTo(terrain.height(x, z));
        expect(y).toBeGreaterThan(0.9);
        expect(
          Math.hypot(x - SITES.forge.x, z - SITES.forge.z),
        ).toBeGreaterThan(5);
        expect(Math.hypot(x - SITES.pad.x, z - SITES.pad.z)).toBeGreaterThan(6);
      }
    },
  );
  test("trees are solid, but only close up", () => {
    const [x, y, z] = standing("tree")[0];
    const push = vi.fn();
    plants.solid(new Vector3(x + 0.2, y, z), 0.3, push);
    expect(push).toHaveBeenCalledWith(x, z, expect.closeTo(0.62));
    push.mockClear();
    plants.solid(new Vector3(x, y + 50, z), 0.3, push);
    expect(push).not.toHaveBeenCalled();
  });
  test("a tree falls after three hits", () => {
    const [x, y, z] = standing("tree")[0];
    const count = standing("tree").length;
    const eye = new Vector3(x, y + 1.5, z + 1.5);
    const chop = () => plants.chop(eye, new Vector3(0, 0, -1), 2.6);
    expect(chop().down).toBeFalsy();
    expect(chop().down).toBeFalsy();
    expect(chop().down).toBe(true);
    expect(standing("tree")).toHaveLength(count - 1);
  });
  test("plants go when the ground under them is dug", () => {
    const [x, y, z] = standing("bush")[0];
    const count = standing("bush").length;
    terrain.carve(x, y - 0.5, z, 1.5);
    plants.dug(new Vector3(x, y - 0.5, z), 2);
    expect(standing("bush").length).toBeLessThan(count);
  });
  test("grass is not drawn from high up", () => {
    plants.place(new Vector3(0, 500, 0), true);
    expect(plants.kinds.tuft.lods[0][0].count).toBe(0);
    expect(plants.kinds.tree.lods[1][0].count).toBeGreaterThan(0);
  });
  test("clouds drift", () => {
    const before = [...plants.cloud.instanceMatrix.array.slice(0, 16)];
    plants.update(1);
    expect([...plants.cloud.instanceMatrix.array.slice(0, 16)]).not.toEqual(
      before,
    );
  });
});

describe("particles", () => {
  const start = new Vector3(0, 10, 0);
  test("fade away when their time is up", () => {
    const puffs = new Puffs(new Scene());
    puffs.burst(start, 8, 0xffffff, 3, 0.1, 0.5);
    expect(puffs.particles).toHaveLength(8);
    puffs.update(0.1, start);
    expect(puffs.particles).toHaveLength(8);
    puffs.update(1, start);
    expect(puffs.particles).toHaveLength(0);
  });
  test("never go over the limit", () => {
    const puffs = new Puffs(new Scene(), 20);
    puffs.burst(start, 50, 0xffffff, 3, 0.1, 5);
    expect(puffs.particles).toHaveLength(20);
  });
  test("fall when given gravity", () => {
    const puffs = new Puffs(new Scene());
    puffs.add(start, new Vector3(), 0.1, 5, 0xffffff, { gravity: 9 });
    puffs.add(start, new Vector3(), 0.1, 5, 0xffffff);
    for (let i = 0; i < 30; i++) puffs.update(1 / 60, start);
    expect(puffs.particles[0].pos.y).toBeLessThan(9.8);
    expect(puffs.particles[1].pos.y).toBeCloseTo(10);
  });
  test("ore flies to the player and is collected once", () => {
    const puffs = new Puffs(new Scene());
    const collect = vi.fn();
    puffs.add(start, new Vector3(), 0.1, 9, 0xffffff, { home: collect });
    for (let i = 0; i < 240; i++) puffs.update(1 / 60, new Vector3(4, 10, 0));
    expect(collect).toHaveBeenCalledTimes(1);
  });
});

test("the sky knows how high the camera is", () => {
  const scene = new Scene();
  const sky = new Sky(scene, new Terrain(scene, PLANETS.home));
  sky.update({ position: new Vector3(0, 3000, 0) });
  expect(sky.uniforms.uAltitude.value).toBeCloseTo(3000);
  expect(sky.halo.visible).toBe(true);
  sky.update({ position: new Vector3(0, 10, 0) });
  expect(sky.halo.visible).toBe(false);
});
