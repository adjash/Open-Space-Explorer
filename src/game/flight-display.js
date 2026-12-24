// The screen during a flight: height ladder, fuel, steering dial, messages and key help.
import { Vector3 } from "three";
import { MILESTONES } from "../data.js";
import { input } from "../interface/controller.js";
import { findElement, metres } from "../interface/menus.js";
import { clamp } from "../maths.js";
import { estimate } from "./flight-physics.js";

const INK = "#2a1f3d";
const DIAL_CENTRE = 150,
  DIAL_RADIUS = 112; // where the horizon is drawn

/** Sets up the height ladder for this rocket. Call it at launch. */
export function prepareFlightDisplay(game) {
  const { state, flight } = game,
    ladder = findElement("#ladder"),
    record = findElement("#rec");
  game.ladderTop = Math.max(
    150,
    Math.min(9000, estimate(game.planet, state.fit) * 1.15),
    Math.min(9000, state.best * 1.1),
  );
  for (const label of ladder.querySelectorAll("span")) label.remove();
  for (const [height] of MILESTONES) {
    // leave out the ones that would be squashed at the bottom
    if (height >= game.ladderTop || height <= game.ladderTop / 40) continue;
    const label = document.createElement("span");
    label.textContent = height === 5000 ? "Space" : metres(height);
    label.dataset.m = height;
    label.className = height <= state.best ? "got" : "";
    label.style.bottom = ladderPercent(game, height) + "%";
    ladder.append(label);
  }
  record.style.bottom = ladderPercent(game, state.best) + "%";
  record.hidden = !state.best;
  findElement("#bf").hidden = !flight.boosters;
  findElement("#flight").hidden = false;
}
const ladderPercent = (game, height) =>
  Math.sqrt(clamp(height / game.ladderTop, 0, 1)) * 97;

export function updateFlightDisplay(game) {
  const { flight } = game,
    guide = flight.guide(),
    isGuided = flight.specs.guide || game.auto;
  showHeight(game);
  showFuel(flight);
  drawDial(game, isGuided && guide.dir);
  findElement("#dial p").textContent = dialText(flight, isGuided, guide);

  const message = flightMessage(game, isGuided, guide);
  if (game.flightMessage !== message) {
    game.flightMessage = message;
    findElement("#fmsg").innerHTML = input.text(message);
  }
  const keyHelp = flightKeyHelp(game);
  if (game.flightKeysHtml !== keyHelp) {
    game.flightKeysHtml = keyHelp;
    findElement("#fkeys").innerHTML = input.text(keyHelp);
  }
}

function showHeight(game) {
  const { altitude, climbSpeed, lift } = game.flight,
    height = Math.max(0, Math.floor(altitude)),
    direction = climbSpeed >= 0 ? "up" : "down";
  findElement("#alt b").textContent = height.toLocaleString("en-GB");
  findElement("#alt em").textContent = lift
    ? `${Math.abs(climbSpeed).toFixed(0)} m/s ${direction}`
    : "";
  findElement("#me").style.bottom = ladderPercent(game, altitude) + "%";
}
function showFuel({ fuel, specs, boosters, boosterFuel }) {
  findElement("#fuel .bar i").style.width = (fuel / specs.fuel) * 100 + "%";
  if (!specs.boost) return;
  const left = boosters ? boosterFuel / specs.boost.fuel : 0;
  findElement("#bf .bar i").style.width = left * 100 + "%";
}

// The dial is the sky seen from below: straight up is the middle and the horizon is the outer ring.
function drawDial({ flight, cameraForward }, guideDirection) {
  const context = findElement("#dial canvas").getContext("2d"),
    { up } = flight,
    forward = cameraForward
      .clone()
      .addScaledVector(up, -cameraForward.dot(up))
      .normalize(),
    right = forward.clone().cross(up);
  const placeOnDial = (direction) => {
    const straightUp = direction.dot(up),
      angle = Math.acos(clamp(straightUp, -1, 1)) / (Math.PI / 2),
      flat = new Vector3().copy(direction).addScaledVector(up, -straightUp),
      length = flat.length() || 1,
      distance = Math.min(angle, 1.12) * DIAL_RADIUS;
    return [
      DIAL_CENTRE + (flat.dot(right) / length) * distance,
      DIAL_CENTRE - (flat.dot(forward) / length) * distance,
    ];
  };

  context.clearRect(0, 0, 300, 300);
  drawCircle(context, DIAL_CENTRE, DIAL_CENTRE, 138, 9, INK, "#ffffffdd");
  for (const radius of [37, 75, DIAL_RADIUS])
    drawCircle(context, DIAL_CENTRE, DIAL_CENTRE, radius, 4, "#b9c9e2");
  if (guideDirection) drawStar(context, ...placeOnDial(guideDirection));
  const [x, y] = placeOnDial(flight.nose);
  drawCircle(context, x, y, 15, 7, INK, "#ff5a4d");
}
function drawCircle(context, x, y, radius, lineWidth, line, fill) {
  context.lineWidth = lineWidth;
  context.strokeStyle = line;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  context.stroke();
}
function drawStar(context, x, y) {
  context.fillStyle = "#ffc933";
  context.strokeStyle = INK;
  context.lineWidth = 7;
  context.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? 13 : 29,
      angle = (i * Math.PI) / 5 - Math.PI / 2;
    context.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  context.closePath();
  context.stroke();
  context.fill();
}

function dialText(flight, isGuided, guide) {
  if (!isGuided) return "Red dot in the middle is straight up";
  if (flight.highest <= 1500) return guide.text;
  const { orbitHigh, orbitLow } = flight,
    peak = orbitHigh === Infinity ? "escape" : metres(orbitHigh),
    lowPoint = orbitLow < 0 ? "ground" : metres(orbitLow);
  return `Peak ${peak}, low point ${lowPoint}`;
}

function flightMessage(game, isGuided, guide) {
  const { flight } = game;
  if (game.count > 0) return "";
  if (game.orbited) return "In orbit. Press {recover} to fly home";
  if (flight.boosters && flight.boosterFuel <= 0)
    return "Boosters empty. Press {drop} to drop them";
  if (game.auto) return guide.text;
  const engineIsWrong =
    isGuided &&
    flight.altitude > 40 &&
    flight.phase !== "climb" &&
    flight.fuel > 0 &&
    flight.engine !== guide.engine;
  if (engineIsWrong)
    return `Press {engine} to turn the engine ${guide.engine ? "on" : "off"}`;
  if (flight.chute) return "Parachute out";
  if (flight.fuel > 0) return "";
  return flight.climbSpeed < 0
    ? "Coming down. Press {recover} to recover it now"
    : "Out of fuel, coasting up";
}

function flightKeyHelp({ flight, state, auto }) {
  return [
    "Tilt {tilt}",
    "Engine {engine}",
    flight.boosters && "Drop boosters {drop}",
    state.autopilot && `Autopilot ${auto ? "on" : "off"} {auto}`,
    "Speed up time {time}",
    "Recover rocket {recover}",
  ]
    .filter(Boolean)
    .map((text) => `<span>${text}</span>`)
    .join("");
}
