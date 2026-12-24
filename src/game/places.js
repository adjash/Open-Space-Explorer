// What you can do where you stand: the prompt at the bottom of the screen, building the pad,
// calling the taxi, and hints when you are deep down.
import { Vector3 } from "three";
import { GEAR, PADS } from "../data.js";
import { input } from "../interface/controller.js";
import { cash, findElement } from "../interface/menus.js";
import { audio } from "../interface/sound.js";
import { SITES } from "../world/terrain.js";

const BUILD_TIME = 2.2, // seconds to hold the key
  TAXI_TIME = 1.4;

/** Runs on every frame while walking. */
export function updatePlaces(game, dt) {
  game.at = placeNearby(game);
  const lines = [
    needsClick(game) && line("Click to look around"),
    game.at && line(`{use} ${actionAt(game)}`),
    ...padLines(game, dt),
    game.hold > 0.15 &&
      line("Calling the Mole Taxi") + bar(game.hold / TAXI_TIME),
    game.warn?.[1] > game.time && line(game.warn[0]),
  ];
  const html = lines.filter(Boolean).join("");
  if (html !== game.promptHtml) {
    game.promptHtml = html;
    findElement("#prompt").innerHTML = input.text(html);
  }
  showDepth(game);
  showJetFuel(game);
  callTaxi(game, dt);
}

const line = (text) => `<span>${text}</span>`;
const bar = (share) =>
  `<div class="bar"><i style="width:${share * 100}%"></i></div>`;
const needsClick = (game) => !game.locked() && !game.free && !input.pad;

function isNear({ player }, site, range) {
  const { x, y, z } = player.pos;
  return Math.hypot(x - site.x, z - site.z) < range && Math.abs(y - site.y) < 4;
}
function placeNearby(game) {
  if (isNear(game, SITES.forge, 8.6)) return "forge";
  if (isNear(game, SITES.shop, 9)) return "shop";
  if (isNear(game, SITES.pad, 7.6) && game.state.pad) return "pad";
  return null;
}
function actionAt(game) {
  if (game.at === "shop") return "Open the Rocket Shop";
  if (game.at === "pad") return "Check rocket and launch";
  return game.bagCount() ? "Sell your ore to Rusty" : "Talk to Rusty";
}

// ---- Building a launch pad ----

function padLines(game, dt) {
  const next = PADS[game.state.pad + 1],
    { money } = game.state;
  if (!next || !isNear(game, SITES.pad, 7.6)) return [];
  if (money < next.price) {
    game.build = 0;
    return [
      line(`${next.name} costs ${cash(next.price)}. You have ${cash(money)}`),
    ];
  }
  const lines = [
    line(`{build} Hold to build the ${next.name}, ${cash(next.price)}`),
  ];
  if (!game.keys.KeyB) {
    game.build = 0;
    return lines;
  }
  game.build = (game.build || 0) + dt;
  hammer(game, dt);
  lines.push(bar(game.build / BUILD_TIME));
  if (game.build > BUILD_TIME) finishPad(game, next);
  return lines;
}
function hammer(game, dt) {
  game.hammerTimer = (game.hammerTimer || 0) + dt;
  if (game.hammerTimer < 0.3) return;
  game.hammerTimer = 0;
  audio.play("hammer", 0.7);
  const dustAt = new Vector3(
    (Math.random() - 0.5) * 6,
    0.8,
    (Math.random() - 0.5) * 6,
  ).add(SITES.pad);
  game.puffs.burst(dustAt, 7, [0xffffff, 0xe8dcc8], 3, 0.35, 0.7);
}
function finishPad(game, pad) {
  game.build = 0;
  game.keys.KeyB = false;
  if (!game.pay(pad.price)) return;
  game.state.pad++;
  game.setPad();
  game.setRocket(true);
  const { x, y, z } = SITES.pad,
    middle = new Vector3(x, y + 1, z);
  game.puffs.burst(middle, 30, [0xffffff, 0xffe9a8], 7, 0.3, 0.9);
  audio.play("goal");
  game.ui.big(pad.name + " built", pad.desc);
  // step back, so the new pad doesn't appear around you
  game.player.pos.set(x, y + 0.2, z - 6.8);
  game.player.yaw = Math.PI;
}

// ---- Under the ground ----

function showDepth({ player, terrain, state, ui }) {
  const { pos } = player,
    depth = terrain.height(pos.x, pos.z) - pos.y;
  findElement("#depth").textContent =
    depth > 1.5
      ? `${depth.toFixed(0)} m down in ${terrain.layerAt(pos).name.toLowerCase()}`
      : "";
  if (depth > 6)
    ui.once(
      "deep",
      "Getting back up",
      "Dig a sloping tunnel to walk out, buy a jetpack, or hold {taxi} for the Mole Taxi.",
    );
  if (depth > 4 && !state.gear.lamp)
    ui.once("dark", "Dark down here", "Rusty sells a Miner Headlamp for $70.");
}
function showJetFuel({ player, state }) {
  const tank = GEAR.jet[state.gear.jet].fuel;
  findElement("#jet").hidden = !tank || player.fuel >= tank;
  if (tank)
    findElement("#jet i").style.width = (player.fuel / tank) * 100 + "%";
}
function callTaxi(game, dt) {
  game.hold = game.keys.KeyR ? (game.hold || 0) + dt : 0;
  if (game.hold <= TAXI_TIME) return;
  game.hold = -99; // until the key is let go
  game.taxi();
}
