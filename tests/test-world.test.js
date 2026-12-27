// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import {
  click,
  hold,
  press,
  run,
  SAVE_KEY,
  startGame,
} from "./helpers/game.js";

const TEST_KEY = "open-space-explorer-test-world";
const realSave = JSON.stringify({ money: 123, goal: 4 });
const start = (testSave) =>
  startGame(null, {
    mode: "test-world",
    saves: { [SAVE_KEY]: realSave, ...(testSave && { [TEST_KEY]: testSave }) },
  });
const choose = (tab, label) => {
  press("KeyT");
  click(`testMenu:${tab}`);
  const button = [...document.querySelectorAll(".picks button")].find(
    (button) => button.textContent.replace("New", "") === label,
  );
  button.click();
  if (game.ui.kind === "testMenu") press("KeyT");
};
const lookAround = (yaw) => {
  Object.assign(game.player, { yaw, pitch: -0.1 });
  run(game, 0.1);
};
let game;

afterAll(() => vi.unstubAllEnvs());

describe("the test world", () => {
  beforeAll(async () => (game = await start()));

  test("starts on a flat, empty map without a title screen", () => {
    expect(game.mode).toBe("walk");
    for (const [x, z] of [
      [0, 0],
      [60, 10],
      [-40, -50],
    ])
      expect(game.terrain.height(x, z)).toBeCloseTo(6);
    expect(game.plants.kinds.tree.items).toHaveLength(0);
    expect(game.ores.list.some((ore) => ore.onSurface)).toBe(false);
  });
  test("money, bag space and jetpack fuel never run out", () => {
    expect(game.pay(1e9)).toBe(true);
    expect(game.state.money).toBe(Infinity);
    choose("world", "Add 10 of every ore");
    choose("world", "Add 10 of every ore");
    expect(game.state.bag.ruby).toBe(20);
    game.give("gold");
    expect(game.state.bag.gold).toBe(21);
    hold(game, "Space", 12);
    expect(game.player.fuel).toBeGreaterThan(4);
    run(game, 10);
  });
  test("a new building can be placed, and is solid", () => {
    lookAround(1.5);
    const { x, z } = game.player.pos;
    choose("place", "Telescope");
    const [place] = game.state.placed,
      gap = () =>
        Math.hypot(game.player.pos.x - place.x, game.player.pos.z - place.z);
    expect(place.name).toBe("Telescope");
    expect(Math.hypot(x - place.x, z - place.z)).toBeGreaterThan(2);
    hold(game, "KeyW", 3);
    expect(gap()).toBeGreaterThan(1.4);
  });
  test("a new ore can be placed and mined", () => {
    lookAround(3.6);
    const before = game.ores.list.length;
    choose("place", "Ruby");
    const ore = game.ores.list[before];
    expect(ore.type).toBe("ruby");
    expect(ore.hp).toBe(14);
  });
  test("a new tool can be held", () => {
    choose("gear", "Plasma Cutter");
    expect(game.state.gear.tool).toBe(4);
    choose("gear", "Bent Shovel");
    expect(game.state.gear.tool).toBe(0);
  });
  test("a new rocket flies", () => {
    choose("rockets", "Flying Saucer");
    expect(game.rocket.userData.flames).toHaveLength(2);
    game.launch();
    run(game, 10);
    expect(game.flight.altitude).toBeGreaterThan(200);
    game.endFlight("Done", false);
    game.ui.close();
    choose("rockets", "Junk");
    expect(game.state.ship).toBeNull();
    expect(game.state.fit).toMatchObject({ body: 0, boost: -1 });
  });
  test("what was placed comes back, and the real save is untouched", async () => {
    game.save();
    const saved = localStorage.getItem(TEST_KEY);
    expect(localStorage.getItem(SAVE_KEY)).toBe(realSave);
    game = await start(saved);
    expect(game.state.placed.map(({ name }) => name)).toEqual([
      "Telescope",
      "Ruby",
    ]);
    expect(game.buildings).toHaveLength(3);
    expect(game.state.money).toBe(Infinity);
    press("KeyT");
    click("testMenu:place");
    click("clear");
    expect(game.state.placed).toHaveLength(0);
    expect(game.buildings).toHaveLength(2);
  });
  test("a save that mentions deleted things still loads", async () => {
    const saved = JSON.parse(localStorage.getItem(TEST_KEY));
    saved.placed = [{ name: "Gone", x: 0, z: 0, turn: 0 }];
    saved.ship = "Gone";
    saved.gear.tool = 99;
    saved.bag = { gone: 3 };
    game = await start(JSON.stringify(saved));
    expect(game.state).toMatchObject({ placed: [], ship: null, bag: {} });
    expect(game.state.gear.tool).toBe(4);
  });
});

test("the real game has nothing from the test world", async () => {
  game = await startGame();
  const { ITEMS, TOOLS } = await import("../src/data.js");
  expect(ITEMS.ruby).toBeUndefined();
  expect(TOOLS).toHaveLength(4);
  press("KeyT");
  expect(game.mode).toBe("walk");
});
