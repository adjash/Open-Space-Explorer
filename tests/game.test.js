// @vitest-environment happy-dom
// Plays the real game without a screen: walking, digging, trading, building, flying and saving.
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  SAVE_KEY,
  click,
  hold,
  keyDown,
  keyUp,
  press,
  run,
  startGame,
  text,
} from "./helpers/game.js";

let game, blankSave;

beforeAll(async () => {
  game = await startGame();
  run(game, 0.5);
  blankSave = JSON.stringify(game.state);
});

// Every test starts in town with an empty save.
beforeEach(() => {
  if (game.mode === "panel") game.ui.close();
  Object.assign(game.state, JSON.parse(blankSave));
  game.keys = {};
  game.mouse = false;
  game.setTool();
  game.setPad();
  game.setRocket();
  standAt(0, 5);
});

function standAt(x, z) {
  game.player.pos.set(x, game.terrain.height(x, z) + 0.05, z);
  game.player.vel.set(0, 0, 0);
  game.player.yaw = 0;
  game.player.pitch = 0;
  run(game, 0.3);
}
const position = () => game.player.pos.clone();
const distanceFrom = (start) =>
  Math.hypot(game.player.pos.x - start.x, game.player.pos.z - start.z);

describe("walking", () => {
  test("W walks forwards and Shift runs", () => {
    let start = position();
    hold(game, "KeyW", 1);
    const walked = distanceFrom(start);
    expect(game.player.pos.z).toBeLessThan(start.z);
    expect(walked).toBeGreaterThan(3);

    standAt(0, 5);
    start = position();
    keyDown("ShiftLeft");
    hold(game, "KeyW", 1);
    keyUp("ShiftLeft");
    expect(distanceFrom(start)).toBeGreaterThan(walked * 1.3);
  });
  test("turning changes which way is forwards", () => {
    const start = position();
    game.player.yaw = -Math.PI / 2;
    hold(game, "KeyW", 0.5);
    expect(game.player.pos.x).toBeGreaterThan(start.x + 1);
    expect(game.player.pos.z).toBeCloseTo(start.z, 1);
  });
  test("A and D step sideways", () => {
    hold(game, "KeyD", 0.5);
    expect(game.player.pos.x).toBeGreaterThan(1);
    standAt(0, 5);
    hold(game, "KeyA", 0.5);
    expect(game.player.pos.x).toBeLessThan(-1);
  });
  test("Space jumps, then the player lands again", () => {
    const { y } = position();
    keyDown("Space");
    run(game, 0.3);
    expect(game.player.pos.y).toBeGreaterThan(y + 1);
    run(game, 1.5);
    expect(game.player.pos.y).toBeCloseTo(y, 0);
    keyUp("Space");
  });
  test("a jetpack lifts the player higher than a jump", () => {
    const highest = () => {
      let top = -Infinity;
      keyDown("Space");
      run(game, 0.05);
      for (let i = 0; i < 90; i++) {
        run(game, 1 / 60);
        top = Math.max(top, game.player.pos.y);
      }
      keyUp("Space");
      return top;
    };
    const jump = highest();
    game.state.gear.jet = 2;
    standAt(0, 5);
    run(game, 1);
    expect(highest()).toBeGreaterThan(jump + 3);
  });
  test("the player floats in the sea and can't leave the map", () => {
    standAt(85, 0);
    run(game, 3);
    expect(game.player.pos.y).toBeGreaterThan(-2);
    game.player.yaw = -Math.PI / 2;
    hold(game, "KeyW", 8);
    expect(
      Math.hypot(game.player.pos.x, game.player.pos.z),
    ).toBeLessThanOrEqual(93.1);
  });
});

describe("shadows", () => {
  const redrawn = (action) => {
    const { shadowMap } = game.renderer;
    shadowMap.needsUpdate = false;
    action();
    return shadowMap.needsUpdate;
  };
  test("are only redrawn after a few steps, or when the ground changes", () => {
    run(game, 0.5);
    expect(redrawn(() => run(game, 1))).toBe(false);
    expect(redrawn(() => hold(game, "KeyW", 1.5))).toBe(true);
    run(game, 1);
    expect(
      redrawn(() => {
        const { x, z } = game.player.pos;
        game.terrain.carve(x + 3, game.terrain.height(x + 3, z), z, 1);
        game.terrain.flush();
        run(game, 0.1);
      }),
    ).toBe(true);
  });
});

describe("solid things", () => {
  test.each([
    ["the Forge", () => game.forge.position],
    ["the Rocket Shop", () => game.shop.position],
  ])("the player can't walk through %s", (name, getPosition) => {
    const target = getPosition();
    standAt(0, 0);
    game.player.yaw = Math.atan2(-target.x, -target.z);
    hold(game, "KeyW", 5);
    expect(distanceFrom(target)).toBeGreaterThan(2.5);
  });
  const walkAt = (target, angle, watch) => {
    const x = target.x + Math.cos(angle) * 3.5,
      z = target.z + Math.sin(angle) * 3.5;
    standAt(x, z);
    game.player.yaw = Math.atan2(x - target.x, z - target.z);
    for (let i = 0; i < 20; i++) {
      hold(game, "KeyW", 0.1);
      watch();
    }
  };
  test("the player never passes through a rock", () => {
    const rocks = game.plants.kinds.rock.items
      .filter(Boolean)
      .map((rock) => rock.solid)
      .sort((a, b) => b.scale - a.scale)
      .slice(0, 6);
    for (const rock of rocks)
      for (const angle of [0, 2, 4])
        walkAt(rock.position, angle, () => {
          const waist = position();
          waist.y += 0.9;
          expect(rock.touch(waist, waist.clone())).toBeLessThanOrEqual(0);
        });
  });
  test("a tall rock can be stood on", () => {
    const rock = game.plants.kinds.rock.items
      .filter(Boolean)
      .map((item) => item.solid)
      .sort((a, b) => b.scale - a.scale)[0];
    game.player.pos.copy(rock.position).y += 3;
    game.player.vel.set(0, 0, 0);
    run(game, 1.5);
    expect(game.player.ground).toBe(true);
    expect(game.player.pos.y).toBeGreaterThan(rock.position.y + 0.8);
  });
  test("the player never passes through a lump of ore, until it is mined", () => {
    const ore = game.ores.list.find((lump) => lump.onSurface && lump.hp > 0);
    walkAt(ore.pos, 1, () =>
      expect(position().distanceTo(ore.pos)).toBeGreaterThan(0.3),
    );
    expect(game.ores.lumpsNear(ore.pos, []).length).toBeGreaterThan(0);
    const { hp } = ore;
    ore.hp = 0;
    expect(game.ores.lumpsNear(ore.pos, [])).not.toContain(ore.solid);
    ore.hp = hp;
  });
  test("the ground holds the player up everywhere on land", () => {
    for (const [x, z] of [
      [35, -20],
      [-40, 10],
      [20, 45],
      [-30, -30],
    ]) {
      standAt(x, z);
      run(game, 1);
      expect(game.player.pos.y).toBeGreaterThan(game.terrain.height(x, z) - 1);
    }
  });
  test("the launch pad can be stood on", () => {
    game.state.pad = 2;
    game.setPad();
    standAt(3, 28);
    run(game, 0.5);
    expect(game.player.pos.y).toBeGreaterThan(game.terrain.height(3, 28) + 0.8);
  });
});

describe("digging", () => {
  const digDown = (seconds) => {
    game.player.pitch = -1.5;
    run(game, 0.1);
    game.mouse = true;
    run(game, seconds);
    game.mouse = false;
  };
  test("the shovel digs dirt, with sound and dust", () => {
    standAt(35, -20);
    const play = vi.spyOn(game.puffs, "burst");
    const { y } = position();
    digDown(5);
    run(game, 1);
    expect(game.player.pos.y).toBeLessThan(y - 1);
    expect(play).toHaveBeenCalled();
    play.mockRestore();
  });
  test("the shovel can't dig stone, but the pickaxe can", () => {
    const [x, z] = [36, 0];
    for (let depth = 0; depth < 8; depth++)
      game.terrain.carve(x, game.terrain.height(x, z) - depth, z, 1.5);
    game.terrain.flush();
    const standInHole = () => {
      standAt(x, z);
      game.player.pos.y = game.terrain.height(x, z) - 7;
      run(game, 1.5);
    };
    standInHole();
    const holes = () => game.terrain.edits.length;
    let before = holes();
    digDown(2);
    expect(holes()).toBe(before);
    game.state.gear.tool = 1;
    game.setTool();
    before = holes();
    digDown(2);
    expect(holes()).toBeGreaterThan(before);
  });
  test("the town can't be dug", () => {
    const before = game.terrain.edits.length;
    digDown(2);
    expect(game.terrain.edits.length).toBe(before);
  });
  test("breaking ore puts it in the bag", () => {
    const ore = game.ores.list.find((item) => item.onSurface && item.hp > 0);
    standAt(ore.pos.x, ore.pos.z + 1.6);
    const away = ore.pos.clone().sub(game.camera.position);
    game.player.yaw = Math.atan2(-away.x, -away.z);
    game.player.pitch = Math.atan2(away.y, Math.hypot(away.x, away.z));
    game.mouse = true;
    run(game, 4);
    game.mouse = false;
    run(game, 3);
    expect(ore.hp).toBeLessThanOrEqual(0);
    expect(game.state.bag[ore.type]).toBeGreaterThan(0);
    expect(game.state.stats.mined).toBeGreaterThan(0);
  });
  test("a full bag takes no more", () => {
    for (let i = 0; i < 40; i++) game.give("coal");
    expect(game.bagCount()).toBe(15);
  });
});

describe("the Forge", () => {
  const openForge = () => {
    standAt(-9, -1);
    expect(text("#prompt")).toMatch(/Rusty/);
    press("KeyE");
    expect(game.mode).toBe("panel");
  };
  test("sells everything in the bag", () => {
    game.state.bag = { copper: 2, coal: 3 };
    openForge();
    click("sell:all");
    expect(game.state.money).toBe(2 * 9 + 3 * 4);
    expect(game.bagCount()).toBe(0);
    press("Escape");
    expect(game.mode).toBe("walk");
    expect(text("#money")).toBe("$30");
  });
  test("sells one kind at a time", () => {
    game.state.bag = { copper: 2, coal: 3 };
    openForge();
    click("sell:copper");
    expect(game.state.money).toBe(18);
    expect(game.state.bag).toEqual({ coal: 3 });
  });
  test("sells upgrades only if the player can pay", () => {
    game.state.money = 100;
    openForge();
    click("forge:gear");
    expect(document.querySelector('[data-do="gear:bag"]').disabled).toBe(true);
    click("gear:tool");
    expect(game.state.gear.tool).toBe(1);
    expect(game.state.money).toBe(10);
  });
});

describe("rockets", () => {
  const buyBottleRocket = () => {
    for (const slot of ["nose", "body", "engine", "fins"])
      game.buyPart(slot, 0);
  };
  test("buying parts at the Rocket Shop fits them", () => {
    game.state.money = 36;
    standAt(8, -2);
    press("KeyE");
    for (const slot of ["nose", "body", "engine", "fins"]) {
      click(`builder:${slot}`);
      click(`part:${slot}:0`);
    }
    expect(game.state.money).toBe(0);
    expect(game.state.fit).toMatchObject({
      nose: 0,
      body: 0,
      engine: 0,
      fins: 0,
    });
    expect(game.rocket.visible).toBe(true);
  });
  test("holding B builds a launch pad", () => {
    game.state.money = 30;
    standAt(3, 25);
    hold(game, "KeyB", 1);
    expect(game.state.pad).toBe(0);
    hold(game, "KeyB", 2.5);
    expect(game.state.pad).toBe(1);
    expect(game.state.money).toBe(0);
  });
  test("a bottle rocket flies, pays prizes and comes home", () => {
    game.state.money = 36;
    game.state.pad = 1;
    game.setPad();
    buyBottleRocket();
    standAt(3, 25);
    press("KeyE");
    expect(text("#panel")).toContain("Should reach");
    click("launch");
    expect(game.mode).toBe("flight");
    run(game, 3.5);
    run(game, 2);
    expect(game.flight.altitude).toBeGreaterThan(20);
    expect(Number(text("#alt b").replace(",", ""))).toBeGreaterThan(20);
    for (let i = 0; i < 90 && game.mode === "flight"; i++) run(game, 1);
    expect(game.mode).toBe("landed");
    game.endFlight("Safe landing", false);
    expect(text("#panel")).toContain("Highest point");
    expect(game.state.best).toBeGreaterThan(50);
    expect(game.state.money).toBeGreaterThanOrEqual(25);
    expect(game.state.stats.launches).toBe(1);
    click("close");
    expect(game.mode).toBe("walk");
  });
  test("a steel tank needs the Launch Tower", () => {
    game.state.pad = 1;
    game.state.fit = { nose: 3, body: 3, engine: 3, fins: 3, boost: -1 };
    game.setPad();
    game.setRocket();
    standAt(3, 25);
    press("KeyE");
    expect(document.querySelector("[data-do=launch]").disabled).toBe(true);
    expect(text(".need")).toContain("Launch Tower");
  });
  test("the autopilot reaches orbit", () => {
    game.state.pad = 3;
    game.state.autopilot = true;
    game.state.fit = { nose: 4, body: 4, engine: 4, fins: 4, boost: 4 };
    game.setPad();
    game.setRocket();
    game.launch();
    run(game, 4);
    press("KeyG");
    keyDown("KeyT"); // speeds up time
    for (let i = 0; i < 300 && !game.orbited; i++) run(game, 1);
    keyUp("KeyT");
    expect(game.orbited).toBe(true);
    expect(game.state.orbits).toBe(1);
    game.endFlight("Rocket recovered", false);
    expect(text("#panel")).toContain("Home from orbit");
  });
});

describe("goals and menus", () => {
  test("finishing a goal moves on to the next", () => {
    expect(text("#goal")).toContain("Dig up some ore");
    game.state.stats.mined = 6;
    run(game, 0.5);
    expect(game.state.goal).toBe(1);
    expect(text("#goal")).toContain("Sell it to Rusty");
  });
  test("the field guide and star map open and close", () => {
    press("KeyH");
    expect(text("#panel")).toContain("Field guide");
    press("KeyH");
    expect(game.mode).toBe("walk");
    press("KeyM");
    expect(text("#panel")).toContain("Pebble");
    press("Escape");
    expect(game.mode).toBe("walk");
  });
});

describe("saving", () => {
  test("a saved game carries on where it left off", async () => {
    game.state.money = 123;
    game.state.gear.tool = 1;
    game.state.bag = { iron: 4 };
    standAt(35, -20);
    game.terrain.carve(35, game.terrain.height(35, -20) - 1, -20, 1.5);
    game.save();
    const save = JSON.parse(localStorage.getItem(SAVE_KEY));
    const ground = game.terrain.density(
      35,
      game.terrain.height(35, -20) - 1,
      -20,
    );
    const mined = [...game.ores.mined];

    const reloaded = await startGame(save);
    expect(reloaded.state.money).toBe(123);
    expect(reloaded.state.gear.tool).toBe(1);
    expect(reloaded.state.bag).toEqual({ iron: 4 });
    expect(reloaded.player.pos.x).toBeCloseTo(35, 0);
    expect([...reloaded.ores.mined]).toEqual(mined);
    expect(
      reloaded.terrain.density(35, reloaded.terrain.height(35, -20) - 1, -20),
    ).toBeCloseTo(ground, 1);
  });
  // This is a real save's shape. Players lose progress if these names change.
  test("saves keep the same names, so old saves still load", () => {
    expect(Object.keys(JSON.parse(blankSave)).sort()).toEqual(
      [
        "money",
        "bag",
        "gear",
        "fit",
        "owned",
        "pad",
        "autopilot",
        "goal",
        "best",
        "miles",
        "orbits",
        "stats",
        "hints",
        "vol",
        "sens",
        "gfx",
        "uiScale",
        "pos",
        "edits",
        "ore",
      ].sort(),
    );
  });
});
