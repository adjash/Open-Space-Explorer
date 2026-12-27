// HTML panels and HUD. Everything here reads game state and calls back into game/game.js.
import {
  ITEMS,
  GEAR,
  PARTS,
  SLOTS,
  PADS,
  PLANETS,
  TIER_NAMES,
  AUTOPILOT,
  GOALS,
} from "../data.js";
import { specs, estimate } from "../game/flight-physics.js";
import { audio } from "./sound.js";
import { input } from "./controller.js";

export const findElement = (selector) => document.querySelector(selector);
export const cash = (amount) =>
  "$" + Math.floor(amount).toLocaleString("en-GB");
export const metres = (distance) =>
  Math.floor(distance).toLocaleString("en-GB") + " m";
const cssColor = (color) => "#" + color.toString(16).padStart(6, "0");

export class UI {
  constructor(game) {
    this.game = game;
    this.panel = findElement("#panel");
    this.tab = "sell";
    this.slot = "nose";
    this.panel.addEventListener("click", (event) => {
      const button = event.target.closest("[data-do]");
      if (!button || button.disabled) return;
      const [action, ...details] = button.dataset.do.split(":");
      this[action](...details);
    });
    this.panel.addEventListener("input", (event) => {
      if (event.target.id === "vol") {
        audio.set(+event.target.value);
        this.game.state.vol = +event.target.value;
      }
      if (event.target.id === "sens")
        this.game.state.sens = +event.target.value;
      if (event.target.id === "gfx") this.game.setGfx(event.target.value);
      if (event.target.id === "uiScale")
        this.game.setUiScale(+event.target.value);
    });
  }
  tip(title, text, time = 9) {
    const element = document.createElement("div");
    element.className = "tip";
    element.innerHTML = `<b>${title}</b>${input.text(text)}`;
    const box = findElement("#tips");
    box.append(element);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => {
      element.classList.add("out");
      setTimeout(() => element.remove(), 450);
    }, time * 1000);
  }
  once(id, title, text) {
    const hints = this.game.state.hints;
    if (hints[id]) return;
    hints[id] = 1;
    this.tip(title, text, 11);
    audio.play("pop2", 0.5);
  }
  big(title, subtitle = "", seconds = 2.4) {
    findElement("#big").innerHTML =
      `<div>${title}${subtitle ? `<span>${subtitle}</span>` : ""}</div>`;
    clearTimeout(this.bigTimer);
    this.bigTimer = setTimeout(
      () => (findElement("#big").innerHTML = ""),
      seconds * 1000,
    );
  }

  goal(pulse) {
    const state = this.game.state,
      number = state.goal,
      goal = GOALS[number],
      element = findElement("#goal");
    if (!goal) {
      element.innerHTML = `<small>All goals done</small><h2>You made it to space</h2><p>Keep digging, or see how much fuel you can bring home. New planets are coming next.</p>`;
      return;
    }
    let progress = goal.progress
      ? goal.progress(state)
      : goal.cash && state.money < goal.cash
        ? [Math.floor(state.money), goal.cash, "$"]
        : null;
    const label = progress
      ? progress[2] === "$"
        ? `${cash(progress[0])} of ${cash(progress[1])} saved`
        : `${progress[0].toLocaleString("en-GB")} of ${progress[1].toLocaleString("en-GB")}${progress[2] ? " " + progress[2] : ""}`
      : "";
    const html = `<small>Goal ${number + 1} of ${GOALS.length}</small><h2>${goal.title}</h2><p>${goal.tip}</p>${progress ? `<div class="bar"><i style="width:${(progress[0] / progress[1]) * 100}%"></i></div><small>${label}</small>` : ""}`;
    if (this.goalHtml !== html + input.pad) {
      element.innerHTML = input.text(html);
      this.goalHtml = html + input.pad;
    }
    if (pulse) {
      element.classList.remove("pulse");
      void element.offsetWidth;
      element.classList.add("pulse");
    }
  }
  hud() {
    const { state } = this.game,
      count = this.game.bagCount(),
      capacity = this.game.bagSize();
    findElement("#money").textContent = cash(state.money);
    findElement("#bagText").textContent =
      count >= capacity
        ? `Bag full, ${count} of ${capacity}`
        : `Bag ${count} of ${capacity}`;
    findElement("#bag").classList.toggle("full", count >= capacity);
    findElement("#bag .bar i").style.width = (count / capacity) * 100 + "%";
    findElement("#bagItems").innerHTML = Object.entries(state.bag)
      .filter((entry) => entry[1])
      .map(
        ([type, count]) =>
          `<span>${count} ${ITEMS[type].name.toLowerCase()}<i style="background:${cssColor(ITEMS[type].color)}"></i></span>`,
      )
      .join("");
    this.goal();
  }

  show(html, className, color) {
    this.panel.className = className;
    this.panel.style.setProperty("--c", color);
    const oldMain = this.panel.querySelector("main"),
      scrollTop = oldMain ? oldMain.scrollTop : 0;
    const fresh = this.panel.hidden;
    this.panel.innerHTML = input.text(html);
    this.panel.hidden = false;
    const newMain = this.panel.querySelector("main");
    if (newMain) newMain.scrollTop = scrollTop;
    this.game.gamepad.refocus(fresh);
  }
  close() {
    this.panel.hidden = true;
    this.kind = null;
    this.game.closed();
  }
  head(title) {
    return `<header><h2>${title}</h2><b>${cash(this.game.state.money)}</b><button data-do="close" aria-label="Close">Close</button></header>`;
  }

  forge(tab = this.tab) {
    this.kind = "forge";
    this.tab = tab;
    const { state } = this.game,
      items = Object.entries(state.bag).filter((entry) => entry[1]),
      total = items.reduce(
        (sum, [type, count]) => sum + count * ITEMS[type].price,
        0,
      );
    const body =
      tab === "sell"
        ? items.length
          ? items
              .map(
                ([type, count]) =>
                  `<div class="row"><div><h3><i class="dot" style="background:${cssColor(ITEMS[type].color)}"></i>${ITEMS[type].name}</h3><p>${count} at ${cash(ITEMS[type].price)} each</p></div><button data-do="sell:${type}">Sell for ${cash(count * ITEMS[type].price)}</button></div>`,
              )
              .join("")
          : `<p>Your bag is empty. Look for glints in the ground, dig them out, and bring them here.</p>`
        : Object.entries(GEAR)
            .map(([kind, levels]) => {
              const level = state.gear[kind],
                current = levels[level],
                next = levels[level + 1];
              const label = {
                tool: "Digging tool",
                bag: "Bag",
                jet: "Jetpack",
                lamp: "Light",
                scanner: "Ore finder",
              }[kind];
              return next
                ? `<div class="row"><div><em>${label}, you have: ${current.name}</em><h3>${next.name}</h3><p>${next.desc}</p></div><button data-do="gear:${kind}" ${state.money < next.price ? "disabled" : ""}>${cash(next.price)}</button></div>`
                : `<div class="row on"><div><em>${label}</em><h3>${current.name}</h3><p>${current.desc}</p></div><em>Best one</em></div>`;
            })
            .join("");
    this.show(
      `${this.head("Rusty's Forge")}<p class="say">${tab === "sell" ? (items.length ? "“Ooh, shiny. Put it on the counter.”" : "“No ore, no money. Them’s the rules.”") : "“Better gear digs deeper. Deeper pays better.”"}</p><div class="tabs"><button class="${tab === "sell" ? "on" : ""}" data-do="forge:sell">Sell ore</button><button class="${tab === "gear" ? "on" : ""}" data-do="forge:gear">Gear</button></div><main>${body}</main>${tab === "sell" ? `<footer><button class="go" data-do="sell:all" ${total ? "" : "disabled"}>Sell everything for ${cash(total)}</button></footer>` : ""}`,
      "mid",
      "#ef6a50",
    );
  }
  sell(type) {
    this.game.sell(type);
    this.forge("sell");
  }
  gear(kind) {
    this.game.buyGear(kind);
    this.forge("gear");
  }

  builder(slot = this.slot) {
    this.kind = "builder";
    this.slot = slot;
    const { state } = this.game,
      rocketSpecs = specs(state.fit),
      reach = rocketSpecs.ready ? estimate(this.game.planet, state.fit) : 0,
      atPad = this.game.at === "pad" && state.pad > 0;
    const missing = SLOTS.filter(
        (slotInfo) => slotInfo.id !== "boost" && state.fit[slotInfo.id] < 0,
      ).map((slotInfo) => slotInfo.name.toLowerCase()),
      padNeeded = rocketSpecs.parts.body?.pad || 0,
      liftRatio =
        rocketSpecs.thrust / rocketSpecs.mass / this.game.planet.gravity;
    const problem = missing.length
      ? `Still needs: ${missing.join(", ")}.`
      : state.pad < 1
        ? "Build a launch pad first, just south of town."
        : padNeeded > state.pad
          ? `The ${rocketSpecs.parts.body.name} needs a ${PADS[padNeeded].name}. Hold {build} at the launch site to upgrade.`
          : liftRatio < 1.1
            ? "Too heavy to lift off. Fit a stronger engine or a lighter tank."
            : "";
    const ownedTiers = state.owned[slot];
    const cards = PARTS[slot]
      .map((part, tier) => {
        if (!part) return "";
        const isOwned = ownedTiers.includes(tier),
          isFitted = state.fit[slot] === tier;
        const info =
          slot === "body"
            ? `Fuel ${part.fuel}, weight ${part.mass}`
            : slot === "engine"
              ? `Thrust ${part.thrust.toLocaleString("en-GB")}, weight ${part.mass}`
              : slot === "boost"
                ? `Extra thrust ${part.thrust.toLocaleString("en-GB")}, fuel ${part.fuel}`
                : slot === "fins"
                  ? `Steadiness ${Math.round(part.stability * 100)}%, weight ${part.mass}`
                  : `Weight ${part.mass}${part.guide ? ", shows steering guide" : ""}`;
        return `<div class="row ${isFitted ? "on" : ""}"><div><em>${TIER_NAMES[tier]}</em><h3>${part.name}</h3><p>${part.desc}<br>${info}</p></div>${isFitted ? (slot === "boost" ? `<button data-do="fit:${slot}:-1">Remove</button>` : "<em>Fitted</em>") : isOwned ? `<button data-do="fit:${slot}:${tier}">Fit</button>` : `<button data-do="part:${slot}:${tier}" ${state.money < part.price ? "disabled" : ""}>${cash(part.price)}</button>`}</div>`;
      })
      .join("");
    const autopilotCard =
      slot === "nose"
        ? `<div class="row ${state.autopilot ? "on" : ""}"><div><em>Gadget</em><h3>${AUTOPILOT.name}</h3><p>${AUTOPILOT.desc}</p></div>${state.autopilot ? "<em>Fitted</em>" : `<button data-do="auto" ${state.money < AUTOPILOT.price ? "disabled" : ""}>${cash(AUTOPILOT.price)}</button>`}</div>`
        : "";
    this.show(
      `${this.head(atPad ? "Launch pad" : "Rocket Shop")}<div class="tabs">${SLOTS.map((slotInfo) => `<button class="${slotInfo.id === slot ? "on" : ""} ${state.fit[slotInfo.id] < 0 && slotInfo.id !== "boost" ? "new" : ""}" data-do="builder:${slotInfo.id}">${slotInfo.name}</button>`).join("")}</div><main>${slot === "boost" ? '<p style="margin:0">Optional. Boosters add thrust, then you drop them with {drop} when they run dry.</p>' : ""}${cards}${autopilotCard}</main>
      <footer><div class="stats"><div class="${reach ? "" : "bad"}">Should reach<b>${reach === Infinity ? "Deep space" : reach ? "~" + metres(reach * 0.92) : "Nowhere"}</b></div><div class="${liftRatio < 1.1 ? "bad" : ""}">Lift<b>${rocketSpecs.ready ? liftRatio.toFixed(1) + "×" : "None"}</b></div><div class="${rocketSpecs.stability < 0.6 ? "bad" : ""}">Steadiness<b>${Math.round(rocketSpecs.stability * 100)}%</b></div></div>${problem ? `<p class="need">${problem}</p>` : ""}${atPad ? `<button class="go" data-do="launch" ${problem ? "disabled" : ""}>Launch</button><button class="soft" data-do="map">Star map</button>` : problem ? "" : '<p style="margin:0">Ready to fly. Walk to the launch pad south of town.</p>'}</footer>`,
      "side",
      "#2f8fd8",
    );
  }
  part(slot, tier) {
    this.game.buyPart(slot, +tier);
    const nextEmpty = SLOTS.find(
      (slotInfo) =>
        slotInfo.id !== "boost" && this.game.state.fit[slotInfo.id] < 0,
    );
    this.builder(nextEmpty ? nextEmpty.id : slot);
  }
  fit(slot, tier) {
    this.game.fitPart(slot, +tier);
    this.builder(slot);
  }
  auto() {
    this.game.buyAuto();
    this.builder("nose");
  }
  launch() {
    this.panel.hidden = true;
    this.kind = null;
    this.game.launch();
  }

  map() {
    this.kind = "map";
    this.show(
      `${this.head("Star map")}<main><div class="planets">${Object.values(
        PLANETS,
      )
        .map(
          (planet) =>
            `<div><i style="background:${planet.soon ? cssColor(planet.color) : "linear-gradient(160deg,#5fcf4a 40%,#2f9be0 41%)"}"></i><h3>${planet.name}</h3>${planet.soon ? planet.blurb + "<br><em>Coming in a later update</em>" : "You are here."}</div>`,
        )
        .join("")}</div></main>`,
      "mid",
      "#6a5acd",
    );
  }
  help() {
    this.kind = "help";
    const state = this.game.state;
    this.show(
      `${this.head("Field guide")}<main><dl class="guide">
      <dt>{move}</dt><dd>Walk. Hold {run} to run, {jump} to jump or use a jetpack.</dd><dt>${input.pad ? "{dig}" : "Left mouse"}</dt><dd>Dig. Coloured glints are ore hidden in the ground nearby.</dd><dt>{use}</dt><dd>Talk to Rusty, open the Rocket Shop, or use the launch pad.</dd><dt>{build}</dt><dd>Hold at the launch site to build or upgrade the pad.</dd><dt>{taxi}</dt><dd>Hold to call the Mole Taxi back to town. It keeps 15% of your bag.</dd></dl>
      <h3 style="margin:8px 0 0">Controller</h3>
      <p id="controller-status" style="margin:0"></p>
      <h3 style="margin:8px 0 0">What is down there</h3>
      ${Object.values(ITEMS)
        .filter((item) => item.depth)
        .map(
          (item) =>
            `<div class="row"><div><h3><i class="dot" style="background:${cssColor(item.color)}"></i>${item.name}</h3><p>${item.depth[0] ? `${item.depth[0]} to ${item.depth[1]} m down` : `Surface to ${item.depth[1]} m down`}</p></div><b>${cash(item.price)}</b></div>`,
        )
        .join("")}
      <label>UI Scale</label>
      <label>UI size <select id="uiScale">${[
        [0.8, "Small"],
        [1, "Normal"],
        [1.25, "Large"],
        [1.5, "Largest"],
      ]
        .map(
          ([value, label]) =>
            `<option value="${value}" ${state.uiScale === value ? "selected" : ""}>${label}</option>`,
        )
        .join("")}</select></label>
      <label>Volume<input id="vol" type="range" min="0" max="1" step=".05" value="${state.vol}"></label>
      <label>Look speed<input id="sens" type="range" min=".3" max="2.5" step=".1" value="${state.sens}"></label>
      <label>Graphics <select id="gfx">${[
        ["auto", "Automatic"],
        ["sharp", "Sharpest"],
        ["fast", "Fastest"],
      ]
        .map(
          ([value, label]) =>
            `<option value="${value}" ${state.gfx === value ? "selected" : ""}>${label}</option>`,
        )
        .join("")}</select></label></main>`,
      "mid",
      "#2fae9c",
    );
  }
  results(result) {
    this.kind = "results";
    this.show(
      `<header><h2>${result.title}</h2></header><main class="result"><div>Highest point<strong>${metres(result.highest)}</strong>${result.record ? "New record!" : `Your record is ${metres(result.best)}`}</div>${result.rewards.length ? `<ul>${result.rewards.map(([name, amount]) => `<li>${name}: ${cash(amount)}</li>`).join("")}</ul>` : ""}<p style="margin:0">${result.note}</p></main><footer><button class="go" data-do="close">Back to town</button></footer>`,
      "mid",
      result.crash ? "#ff5a4d" : "#2fc7b0",
    );
  }
}
