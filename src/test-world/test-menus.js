// The test menu, opened with T. It is an extra menu next to the ones in the real game.
import { GEAR, ITEMS, PADS, PARTS, TIER_NAMES } from "../data.js";
import { findElement, UI } from "../interface/menus.js";
import { input } from "../interface/controller.js";
import { SITES } from "../world/terrain.js";
import { isNewTool, NEW_ROCKETS, PLACEABLE } from "./catalogue.js";
import { placeAhead, removeAll, removeLast } from "./placing.js";

const TABS = {
  place: "Place",
  gear: "Tools",
  rockets: "Rockets",
  world: "World",
};
const GEAR_NAMES = {
  tool: "Tool",
  jet: "Jetpack",
  lamp: "Light",
  scanner: "Ore finder",
};

/** action: a method below, with its values after colons. */
const button = (label, action, { isOn, isNew } = {}) =>
  `<button data-do="${action}" class="${isOn ? "on" : ""}">${label}${isNew ? "<em>New</em>" : ""}</button>`;
const group = (title, buttons) =>
  `<h3>${title}</h3><div class="picks">${buttons.join("")}</div>`;

export class TestMenus extends UI {
  testMenu(tab = this.testTab ?? "place") {
    this.kind = "testMenu";
    this.testTab = tab;
    const tabs = Object.entries(TABS).map(
      ([id, label]) =>
        `<button class="${id === tab ? "on" : ""}" data-do="testMenu:${id}">${label}</button>`,
    );
    this.show(
      `<header><h2>Test menu</h2><button data-do="close" aria-label="Close">Close</button></header>
      <div class="tabs">${tabs.join("")}</div><main>${this[tab + "Tab"]()}</main>`,
      "side",
      "#e08a1e",
    );
  }

  // ---- Place ----
  placeTab() {
    const groups = Object.entries(PLACEABLE).map(([kind, things]) =>
      group(
        kind,
        things.map((thing, i) =>
          button(thing.name, `place:${kind}:${i}`, thing),
        ),
      ),
    );
    const { length } = this.game.state.placed;
    return `<p>Pick something and it appears where you are looking.</p>${groups.join("")}${
      length
        ? group(`Placed so far: ${length}`, [
            button("Remove the last one", "undo"),
            button("Remove everything", "clear"),
          ])
        : ""
    }`;
  }
  place(kind, index) {
    placeAhead(this.game, PLACEABLE[kind][index]);
    this.close();
  }
  undo() {
    removeLast(this.game);
    this.testMenu();
  }
  clear() {
    removeAll(this.game);
    this.testMenu();
  }

  // ---- Tools ----
  gearTab() {
    const { gear } = this.game.state;
    return Object.entries(GEAR_NAMES)
      .map(([kind, title]) =>
        group(
          title,
          GEAR[kind].map((item, level) =>
            button(item.name, `use:${kind}:${level}`, {
              isOn: gear[kind] === level,
              isNew: isNewTool(item),
            }),
          ),
        ),
      )
      .join("");
  }
  use(kind, level) {
    const { game } = this;
    game.state.gear[kind] = +level;
    if (kind === "tool") game.setTool();
    game.ores.update(game.player.pos, game.sniff(), true);
    this.testMenu();
  }

  // ---- Rockets ----
  rocketsTab() {
    const { fit, ship, pad, endlessFuel } = this.game.state,
      isWholeTier = (tier) =>
        !ship &&
        ["nose", "body", "engine", "fins"].every((slot) => fit[slot] === tier);
    return [
      NEW_ROCKETS.length &&
        group(
          "Your rockets",
          NEW_ROCKETS.map(({ name }, i) =>
            button(name, `ship:${i}`, { isOn: ship === name, isNew: true }),
          ),
        ),
      group(
        "Rockets in the game",
        TIER_NAMES.map((name, tier) =>
          button(name, `tier:${tier}`, { isOn: isWholeTier(tier) }),
        ),
      ),
      group(
        "Launch pad",
        PADS.map(
          ({ name }, level) =>
            level && button(name, `pad:${level}`, { isOn: pad === level }),
        ).filter(Boolean),
      ),
      group("Fuel", [
        button("Normal", "fuel:", { isOn: !endlessFuel }),
        button("Endless", "fuel:on", { isOn: endlessFuel }),
      ]),
      group("Fly", [button("Go to the launch pad", "goTo:pad")]),
      "<p>To mix parts, open the Rocket Shop. Everything there is free.</p>",
    ]
      .filter(Boolean)
      .join("");
  }
  ship(index) {
    this.game.useShip(NEW_ROCKETS[index].name);
    this.testMenu();
  }
  tier(tier) {
    const { state } = this.game;
    state.ship = null;
    for (const slot in PARTS) state.fit[slot] = PARTS[slot][tier] ? +tier : -1;
    this.game.setRocket(true);
    this.testMenu();
  }
  pad(level) {
    this.game.state.pad = +level;
    this.game.setPad();
    this.game.setRocket();
    this.testMenu();
  }
  fuel(endless) {
    this.game.state.endlessFuel = Boolean(endless);
    this.testMenu();
  }

  // ---- World ----
  worldTab() {
    return [
      group("Go to", [
        button("Town", "goTo:spawn"),
        button("Launch pad", "goTo:pad"),
        button("Open field for digging", "goTo:field"),
      ]),
      group("Bag", [
        button("Add 10 of every ore", "fillBag"),
        button("Empty it", "emptyBag"),
      ]),
      group("Start again", [button("Reset the test world", "reset")]),
      "<p>A reset fills in every hole and removes everything you placed here. Your real game and new-things.js stay as they are.</p>",
    ].join("");
  }
  goTo(name) {
    const { player, terrain } = this.game,
      [x, z] = {
        spawn: [SITES.spawn.x, SITES.spawn.z],
        pad: [SITES.pad.x, SITES.pad.z - 7],
        field: [-40, 0],
      }[name];
    player.pos.set(x, terrain.height(x, z) + 0.1, z);
    player.vel.set(0, 0, 0);
    player.yaw = name === "pad" ? Math.PI : 0;
    player.pitch = 0;
    this.close();
  }
  fillBag() {
    const { bag } = this.game.state;
    for (const type in ITEMS) bag[type] = (bag[type] ?? 0) + 10;
    this.close();
  }
  emptyBag() {
    this.game.state.bag = {};
    this.close();
  }
  reset() {
    this.game.eraseSave();
  }

  // ---- changes to the real menus ----
  goal() {
    const html = input.text(
      "<small>Test world</small><h2>Try anything</h2><p>Press {test} to place things and switch tools and rockets.</p>",
    );
    if (html === this.goalHtml) return;
    this.goalHtml = html;
    findElement("#goal").innerHTML = html;
  }
  hud() {
    super.hud();
    findElement("#bagText").textContent = `Bag ${this.game.bagCount()}`;
  }
  once() {} // no beginner tips
}
