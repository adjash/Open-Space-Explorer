// HTML panels and HUD. Everything here reads game state and calls back into main.js.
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
} from "./data.js";
import { specs, estimate } from "./flight.js";
import { audio } from "./audio.js";
import { input } from "./gamepad.js";

export const $ = (s) => document.querySelector(s);
export const cash = (n) => "$" + Math.floor(n).toLocaleString("en-GB");
export const metres = (n) => Math.floor(n).toLocaleString("en-GB") + " m";
const hex = (c) => "#" + c.toString(16).padStart(6, "0");

export class UI {
  constructor(game) {
    this.g = game;
    this.panel = $("#panel");
    this.tab = "sell";
    this.slot = "nose";
    this.panel.addEventListener("click", (e) => {
      const b = e.target.closest("[data-do]");
      if (!b || b.disabled) return;
      const [f, ...a] = b.dataset.do.split(":");
      this[f](...a);
    });
    this.panel.addEventListener("input", (e) => {
      if (e.target.id === "vol") {
        audio.set(+e.target.value);
        this.g.s.vol = +e.target.value;
      }
      if (e.target.id === "sens") this.g.s.sens = +e.target.value;
      if (e.target.id === "gfx") this.g.setGfx(e.target.value);
    });
  }
  tip(title, text, time = 9) {
    const d = document.createElement("div");
    d.className = "tip";
    d.innerHTML = `<b>${title}</b>${input.text(text)}`;
    const box = $("#tips");
    box.append(d);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => {
      d.classList.add("out");
      setTimeout(() => d.remove(), 450);
    }, time * 1000);
  }
  once(id, title, text) {
    const h = this.g.s.hints;
    if (h[id]) return;
    h[id] = 1;
    this.tip(title, text, 11);
    audio.play("pop2", 0.5);
  }
  big(a, b = "", t = 2.4) {
    $("#big").innerHTML = `<div>${a}${b ? `<span>${b}</span>` : ""}</div>`;
    clearTimeout(this.bt);
    this.bt = setTimeout(() => ($("#big").innerHTML = ""), t * 1000);
  }

  goal(pulse) {
    const s = this.g.s,
      i = s.goal,
      o = GOALS[i],
      el = $("#goal");
    if (!o) {
      el.innerHTML = `<small>All goals done</small><h2>You made it to space</h2><p>Keep digging, or see how much fuel you can bring home. New planets are coming next.</p>`;
      return;
    }
    let p = o.prog
      ? o.prog(s)
      : o.cash && s.money < o.cash
        ? [Math.floor(s.money), o.cash, "$"]
        : null;
    const lab = p
      ? p[2] === "$"
        ? `${cash(p[0])} of ${cash(p[1])} saved`
        : `${p[0].toLocaleString("en-GB")} of ${p[1].toLocaleString("en-GB")}${p[2] ? " " + p[2] : ""}`
      : "";
    const html = `<small>Goal ${i + 1} of ${GOALS.length}</small><h2>${o.title}</h2><p>${o.tip}</p>${p ? `<div class="bar"><i style="width:${(p[0] / p[1]) * 100}%"></i></div><small>${lab}</small>` : ""}`;
    if (this.gh !== html + input.pad) {
      el.innerHTML = input.text(html);
      this.gh = html + input.pad;
    }
    if (pulse) {
      el.classList.remove("pulse");
      void el.offsetWidth;
      el.classList.add("pulse");
    }
  }
  hud() {
    const { s } = this.g,
      n = this.g.bagCount(),
      max = GEAR.bag[s.gear.bag].size;
    $("#money").textContent = cash(s.money);
    $("#bagText").textContent =
      n >= max ? `Bag full, ${n} of ${max}` : `Bag ${n} of ${max}`;
    $("#bag").classList.toggle("full", n >= max);
    $("#bag .bar i").style.width = (n / max) * 100 + "%";
    $("#bagItems").innerHTML = Object.entries(s.bag)
      .filter((e) => e[1])
      .map(
        ([k, v]) =>
          `<span>${v} ${ITEMS[k].name.toLowerCase()}<i style="background:${hex(ITEMS[k].color)}"></i></span>`,
      )
      .join("");
    this.goal();
  }

  show(html, cls, col) {
    this.panel.className = cls;
    this.panel.style.setProperty("--c", col);
    const m = this.panel.querySelector("main"),
      y = m ? m.scrollTop : 0;
    const fresh = this.panel.hidden;
    this.panel.innerHTML = input.text(html);
    this.panel.hidden = false;
    const m2 = this.panel.querySelector("main");
    if (m2) m2.scrollTop = y;
    this.g.gp.refocus(fresh);
  }
  close() {
    this.panel.hidden = true;
    this.kind = null;
    this.g.closed();
  }
  head(t) {
    return `<header><h2>${t}</h2><b>${cash(this.g.s.money)}</b><button data-do="close" aria-label="Close">Close</button></header>`;
  }

  forge(tab = this.tab) {
    this.kind = "forge";
    this.tab = tab;
    const { s } = this.g,
      items = Object.entries(s.bag).filter((e) => e[1]),
      total = items.reduce((a, [k, v]) => a + v * ITEMS[k].price, 0);
    const body =
      tab === "sell"
        ? items.length
          ? items
              .map(
                ([k, v]) =>
                  `<div class="row"><div><h3><i class="dot" style="background:${hex(ITEMS[k].color)}"></i>${ITEMS[k].name}</h3><p>${v} at ${cash(ITEMS[k].price)} each</p></div><button data-do="sell:${k}">Sell for ${cash(v * ITEMS[k].price)}</button></div>`,
              )
              .join("")
          : `<p>Your bag is empty. Look for glints in the ground, dig them out, and bring them here.</p>`
        : Object.entries(GEAR)
            .map(([k, list]) => {
              const c = s.gear[k],
                cur = list[c],
                nx = list[c + 1];
              const label = {
                tool: "Digging tool",
                bag: "Bag",
                jet: "Jetpack",
                lamp: "Light",
                scanner: "Ore finder",
              }[k];
              return nx
                ? `<div class="row"><div><em>${label}, you have: ${cur.name}</em><h3>${nx.name}</h3><p>${nx.desc}</p></div><button data-do="gear:${k}" ${s.money < nx.price ? "disabled" : ""}>${cash(nx.price)}</button></div>`
                : `<div class="row on"><div><em>${label}</em><h3>${cur.name}</h3><p>${cur.desc}</p></div><em>Best one</em></div>`;
            })
            .join("");
    this.show(
      `${this.head("Rusty's Forge")}<p class="say">${tab === "sell" ? (items.length ? "“Ooh, shiny. Put it on the counter.”" : "“No ore, no money. Them’s the rules.”") : "“Better gear digs deeper. Deeper pays better.”"}</p><div class="tabs"><button class="${tab === "sell" ? "on" : ""}" data-do="forge:sell">Sell ore</button><button class="${tab === "gear" ? "on" : ""}" data-do="forge:gear">Gear</button></div><main>${body}</main>${tab === "sell" ? `<footer><button class="go" data-do="sell:all" ${total ? "" : "disabled"}>Sell everything for ${cash(total)}</button></footer>` : ""}`,
      "mid",
      "#ef6a50",
    );
  }
  sell(k) {
    this.g.sell(k);
    this.forge("sell");
  }
  gear(k) {
    this.g.buyGear(k);
    this.forge("gear");
  }

  builder(slot = this.slot) {
    this.kind = "builder";
    this.slot = slot;
    const { s } = this.g,
      sp = specs(s.fit),
      est = sp.ready ? estimate(this.g.planet, s.fit) : 0,
      atPad = this.g.at === "pad" && s.pad > 0;
    const missing = SLOTS.filter(
        (x) => x.id !== "boost" && s.fit[x.id] < 0,
      ).map((x) => x.name.toLowerCase()),
      need = sp.P.body?.pad || 0,
      twr = sp.thrust / sp.mass / this.g.planet.gravity;
    const why = missing.length
      ? `Still needs: ${missing.join(", ")}.`
      : s.pad < 1
        ? "Build a launch pad first, just south of town."
        : need > s.pad
          ? `The ${sp.P.body.name} needs a ${PADS[need].name}. Hold {build} at the launch site to upgrade.`
          : twr < 1.1
            ? "Too heavy to lift off. Fit a stronger engine or a lighter tank."
            : "";
    const have = s.owned[slot],
      first = have.length ? Math.max(...have) : -1;
    const cards = PARTS[slot]
      .map((p, i) => {
        if (!p) return "";
        const own = have.includes(i),
          on = s.fit[slot] === i;
        const info =
          slot === "body"
            ? `Fuel ${p.fuel}, weight ${p.mass}`
            : slot === "engine"
              ? `Thrust ${p.thrust.toLocaleString("en-GB")}, weight ${p.mass}`
              : slot === "boost"
                ? `Extra thrust ${p.thrust.toLocaleString("en-GB")}, fuel ${p.fuel}`
                : slot === "fins"
                  ? `Steadiness ${Math.round(p.stab * 100)}%, weight ${p.mass}`
                  : `Weight ${p.mass}${p.guide ? ", shows steering guide" : ""}`;
        return `<div class="row ${on ? "on" : ""}"><div><em>${TIER_NAMES[i]}</em><h3>${p.name}</h3><p>${p.desc}<br>${info}</p></div>${on ? (slot === "boost" ? `<button data-do="fit:${slot}:-1">Remove</button>` : "<em>Fitted</em>") : own ? `<button data-do="fit:${slot}:${i}">Fit</button>` : `<button data-do="part:${slot}:${i}" ${s.money < p.price ? "disabled" : ""}>${cash(p.price)}</button>`}</div>`;
      })
      .join("");
    const auto =
      slot === "nose"
        ? `<div class="row ${s.autopilot ? "on" : ""}"><div><em>Gadget</em><h3>${AUTOPILOT.name}</h3><p>${AUTOPILOT.desc}</p></div>${s.autopilot ? "<em>Fitted</em>" : `<button data-do="auto" ${s.money < AUTOPILOT.price ? "disabled" : ""}>${cash(AUTOPILOT.price)}</button>`}</div>`
        : "";
    this.show(
      `${this.head(atPad ? "Launch pad" : "Rocket Shop")}<div class="tabs">${SLOTS.map((x) => `<button class="${x.id === slot ? "on" : ""} ${s.fit[x.id] < 0 && x.id !== "boost" ? "new" : ""}" data-do="builder:${x.id}">${x.name}</button>`).join("")}</div><main>${slot === "boost" ? '<p style="margin:0">Optional. Boosters add thrust, then you drop them with {drop} when they run dry.</p>' : ""}${cards}${auto}</main>
      <footer><div class="stats"><div class="${est ? "" : "bad"}">Should reach<b>${est === Infinity ? "Deep space" : est ? "~" + metres(est * 0.92) : "Nowhere"}</b></div><div class="${twr < 1.1 ? "bad" : ""}">Lift<b>${sp.ready ? twr.toFixed(1) + "×" : "None"}</b></div><div class="${sp.stab < 0.6 ? "bad" : ""}">Steadiness<b>${Math.round(sp.stab * 100)}%</b></div></div>${why ? `<p class="need">${why}</p>` : ""}${atPad ? `<button class="go" data-do="launch" ${why ? "disabled" : ""}>Launch</button><button class="soft" data-do="map">Star map</button>` : why ? "" : '<p style="margin:0">Ready to fly. Walk to the launch pad south of town.</p>'}</footer>`,
      "side",
      "#2f8fd8",
    );
  }
  part(slot, i) {
    this.g.buyPart(slot, +i);
    const nx = SLOTS.find((x) => x.id !== "boost" && this.g.s.fit[x.id] < 0);
    this.builder(nx ? nx.id : slot);
  }
  fit(slot, i) {
    this.g.fitPart(slot, +i);
    this.builder(slot);
  }
  auto() {
    this.g.buyAuto();
    this.builder("nose");
  }
  launch() {
    this.panel.hidden = true;
    this.kind = null;
    this.g.launch();
  }

  map() {
    this.kind = "map";
    this.show(
      `${this.head("Star map")}<main><div class="planets">${Object.values(
        PLANETS,
      )
        .map(
          (p) =>
            `<div><i style="background:${p.soon ? hex(p.color) : "linear-gradient(160deg,#5fcf4a 40%,#2f9be0 41%)"}"></i><h3>${p.name}</h3>${p.soon ? p.blurb + "<br><em>Coming in a later update</em>" : "You are here."}</div>`,
        )
        .join("")}</div></main>`,
      "mid",
      "#6a5acd",
    );
  }
  help() {
    this.kind = "help";
    const s = this.g.s;
    this.show(
      `${this.head("Field guide")}<main><dl class="guide">
      <dt>{move}</dt><dd>Walk. Hold {run} to run, {jump} to jump or use a jetpack.</dd><dt>${input.pad ? "{dig}" : "Left mouse"}</dt><dd>Dig. Coloured glints are ore hidden in the ground nearby.</dd><dt>{use}</dt><dd>Talk to Rusty, open the Rocket Shop, or use the launch pad.</dd><dt>{build}</dt><dd>Hold at the launch site to build or upgrade the pad.</dd><dt>{taxi}</dt><dd>Hold to call the Mole Taxi back to town. It keeps 15% of your bag.</dd></dl>
      <h3 style="margin:8px 0 0">What is down there</h3>${Object.values(ITEMS)
        .filter((i) => i.depth)
        .map(
          (i) =>
            `<div class="row"><div><h3><i class="dot" style="background:${hex(i.color)}"></i>${i.name}</h3><p>${i.depth[0] ? `${i.depth[0]} to ${i.depth[1]} m down` : `Surface to ${i.depth[1]} m down`}</p></div><b>${cash(i.price)}</b></div>`,
        )
        .join("")}
      <label>Volume<input id="vol" type="range" min="0" max="1" step=".05" value="${s.vol}"></label><label>Look speed<input id="sens" type="range" min=".3" max="2.5" step=".1" value="${s.sens}"></label><label>Graphics <select id="gfx">${[
        ["auto", "Automatic"],
        ["sharp", "Sharpest"],
        ["fast", "Fastest"],
      ]
        .map(
          ([v, t]) =>
            `<option value="${v}" ${s.gfx === v ? "selected" : ""}>${t}</option>`,
        )
        .join("")}</select></label></main>`,
      "mid",
      "#2fae9c",
    );
  }
  results(r) {
    this.kind = "results";
    this.show(
      `<header><h2>${r.title}</h2></header><main class="result"><div>Highest point<strong>${metres(r.max)}</strong>${r.record ? "New record!" : `Your record is ${metres(r.best)}`}</div>${r.rewards.length ? `<ul>${r.rewards.map(([a, b]) => `<li>${a}: ${cash(b)}</li>`).join("")}</ul>` : ""}<p style="margin:0">${r.note}</p></main><footer><button class="go" data-do="close">Back to town</button></footer>`,
      "mid",
      r.crash ? "#ff5a4d" : "#2fc7b0",
    );
  }
}
