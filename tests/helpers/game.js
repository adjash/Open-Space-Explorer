// Runs the whole game without a screen: the page is simulated and drawing does nothing.
import { readFileSync } from "node:fs";
import { vi } from "vitest";

export const SAVE_KEY = "open-space-explorer-1";

vi.mock("three", async (importOriginal) => {
  class FakeRenderer {
    info = { render: {} };
    shadowMap = {};
    setPixelRatio() {}
    setSize() {}
    compile() {}
    render() {}
  }
  return { ...(await importOriginal()), WebGLRenderer: FakeRenderer };
});

// Pictures don't load without a browser, and nothing is drawn.
vi.mock("../../src/graphics/surfaces.js", async (importOriginal) => ({
  ...(await importOriginal()),
  loadSurfaces: async () => {},
}));
vi.mock("../../src/graphics/picture.js", () => ({
  Picture: class {
    draw() {}
    setSimple() {}
    async warmUp() {}
  },
}));

// A stand-in for 2D canvas drawing that accepts any call.
const fakeCanvasContext = () =>
  new Proxy({}, { get: (target, name) => target[name] ?? (() => {}) });

/**
 * Starts a new copy of the game. Pass a save to continue from it.
 * mode "test-world" starts the test world. saves: anything else already in the browser's storage.
 */
export async function startGame(save, { mode = "test", saves } = {}) {
  vi.resetModules();
  vi.stubEnv("MODE", mode);
  const html = readFileSync("index.html", "utf8");
  document.body.className = "";
  document.body.innerHTML = html
    .match(/<body>([\s\S]*)<\/body>/)[1]
    .replace(/<script[\s\S]*?<\/script>/g, "");
  HTMLCanvasElement.prototype.getContext = fakeCanvasContext;
  vi.stubGlobal("AudioContext", undefined);
  vi.stubGlobal("requestAnimationFrame", () => 0);
  localStorage.clear();
  if (save) localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  for (const key in saves) localStorage.setItem(key, saves[key]);

  const { audio } = await import("../../src/interface/sound.js");
  audio.start = () => {};
  await import("../../src/main.js");
  const game = window.game;
  await vi.waitUntil(() => game.ready, { timeout: 40000 });
  document.querySelector("#play").click();
  return game;
}

/** Moves the game on by this many seconds, as if it were running at 60 frames a second. */
export function run(game, seconds) {
  for (let frame = 0; frame < seconds * 60; frame++) game.frame(1 / 60, false);
}

/** Holds a key down for a while, then lets go. */
export function hold(game, key, seconds) {
  keyDown(key);
  run(game, seconds);
  keyUp(key);
}
export const keyDown = (code) =>
  window.dispatchEvent(new KeyboardEvent("keydown", { code }));
export const keyUp = (code) =>
  window.dispatchEvent(new KeyboardEvent("keyup", { code }));
export function press(code) {
  keyDown(code);
  keyUp(code);
}

export const text = (selector) => document.querySelector(selector).textContent;
export const click = (action) =>
  document.querySelector(`[data-do="${action}"]`).click();
