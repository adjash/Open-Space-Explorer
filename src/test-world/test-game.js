// The test world: the real game on an empty map, with everything unlocked and nothing running out.
// It has its own save, so your real progress is never touched.
import { GEAR, GOALS, ITEMS, PADS, PARTS } from "../data.js";
import { Game } from "../game/game.js";
import {
  CONTROL_NAMES,
  input,
  padButton,
  WALK_BUTTONS,
} from "../interface/controller.js";
import { findElement } from "../interface/menus.js";
import { audio } from "../interface/sound.js";
import { flame, rocket } from "../models/index.js";
import { NEW_ROCKETS, TEST_PLANET } from "./catalogue.js";
import { measure, restorePlaced } from "./placing.js";
import { TestMenus } from "./test-menus.js";

WALK_BUTTONS[6] = "KeyT"; // LT
CONTROL_NAMES.test = ["<kbd>T</kbd>", padButton("LT", "wide")];

export class TestGame extends Game {
  constructor() {
    super({
      planet: TEST_PLANET,
      saveKey: "open-space-explorer-test-world",
      Menus: TestMenus,
    });
    document.title = "Test world";
    unlockEverything(this.state);
  }
  async load() {
    await super.load();
    restorePlaced(this);
    this.begin(); // no title screen
  }

  // ---- nothing runs out ----
  pay() {
    audio.play("buy", 0.8);
    return true;
  }
  bagSize() {
    return Infinity;
  }
  frame(dt, draw) {
    this.player.fuel = GEAR.jet[this.state.gear.jet].fuel;
    if (this.flight && this.state.endlessFuel)
      this.flight.fuel = this.flight.specs.fuel;
    super.frame(dt, draw);
  }

  // ---- the test menu ----
  press(code) {
    if (code === "KeyT" && this.mode === "walk") {
      this.panelMode();
      this.ui.testMenu();
    } else if (code === "KeyT" && this.ui.kind === "testMenu") this.ui.close();
    else super.press(code);
  }
  keyHelp() {
    findElement("#keys").innerHTML = input.text(
      "<span>Test menu {test}</span><span>Field guide {guide}</span>",
    );
  }

  // ---- rockets ----
  fitPart(slot, tier) {
    this.state.ship = null;
    super.fitPart(slot, tier);
  }
  useShip(name) {
    const ship = NEW_ROCKETS.find((ship) => ship.name === name);
    this.state.ship = name;
    this.state.fit = { ...ship.fit };
    this.setRocket(true);
  }
  makeRocket(fit) {
    const ship = NEW_ROCKETS.find((ship) => ship.name === this.state.ship);
    return ship ? buildShip(ship) : rocket(fit);
  }
}

function unlockEverything(state) {
  const isFirstTime = !state.placed,
    best = (levels) => levels.length - 1;
  state.money = Infinity; // a save can't hold this, so it is set every time
  state.goal = GOALS.length;
  state.autopilot = true;
  state.pad = Math.max(1, state.pad);
  for (const slot in PARTS)
    state.owned[slot] = [...PARTS[slot].keys()].filter(
      (tier) => PARTS[slot][tier],
    );
  if (isFirstTime) {
    state.placed = [];
    state.ship = null;
    state.pad = best(PADS);
    for (const kind in GEAR) state.gear[kind] = best(GEAR[kind]);
    for (const slot in PARTS) state.fit[slot] = best(PARTS[slot]);
  }
  // something you have since deleted from new-things.js may still be in the save
  for (const type in state.bag) if (!ITEMS[type]) delete state.bag[type];
  for (const kind in GEAR)
    state.gear[kind] = Math.min(state.gear[kind], best(GEAR[kind]));
  if (!NEW_ROCKETS.some((ship) => ship.name === state.ship)) state.ship = null;
}

/** Adds what a flight needs to know to a ship from new-things.js. */
function buildShip({ model, flames = [[0, 0.3, 0, 0.5]] }) {
  const ship = model(),
    { halfWidth, height } = measure(ship);
  ship.userData = {
    height,
    radius: halfWidth * 0.5,
    boosters: [],
    flames: flames.map(([x, y, z, size]) => {
      const fire = flame(3);
      fire.position.set(x, y, z);
      fire.scale.setScalar(size);
      fire.visible = false;
      ship.add(fire);
      return fire;
    }),
  };
  return ship;
}
