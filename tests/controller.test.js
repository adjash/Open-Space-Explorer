// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Gamepad, input } from "../src/interface/controller.js";

const A = 0,
  B = 1,
  X = 2,
  RIGHT_TRIGGER = 7,
  DPAD_DOWN = 13;
let controller, game, gamepad;

beforeEach(() => {
  document.body.innerHTML = '<div id="panel" hidden></div>';
  input.pad = false;
  controller = {
    connected: true,
    mapping: "standard",
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  };
  navigator.getGamepads = () => [controller];
  game = {
    mode: "walk",
    keys: {},
    mouse: false,
    state: { sens: 1 },
    player: { yaw: 0, pitch: 0 },
    flightYaw: 0,
    flightPitch: 0,
    flightZoom: 1,
    press: vi.fn(),
    deviceChanged: vi.fn(),
    sound: vi.fn(),
  };
  gamepad = new Gamepad(game);
});
const button = (index, down) => {
  controller.buttons[index] = { pressed: down, value: down ? 1 : 0 };
  gamepad.poll(1 / 60);
};

describe("on foot", () => {
  test("the left stick walks, with a dead zone in the middle", () => {
    controller.axes = [0.1, -0.1, 0, 0];
    gamepad.poll(1 / 60);
    expect(gamepad.x).toBeCloseTo(0);
    expect(gamepad.y).toBeCloseTo(0);
    controller.axes = [1, -1, 0, 0];
    gamepad.poll(1 / 60);
    expect(gamepad.x).toBeCloseTo(1);
    expect(gamepad.y).toBeCloseTo(1);
  });
  test("the right stick looks around", () => {
    controller.axes = [0, 0, 1, 1];
    gamepad.poll(1);
    expect(game.player.yaw).toBeCloseTo(-3);
    expect(game.player.pitch).toBeCloseTo(-1.55);
  });
  test("buttons press keys, once per press, and let go", () => {
    button(X, true);
    button(X, true);
    expect(game.press).toHaveBeenCalledTimes(1);
    expect(game.press).toHaveBeenCalledWith("KeyE");
    expect(game.keys.KeyE).toBe(true);
    button(X, false);
    expect(game.keys.KeyE).toBe(false);
  });
  test("the right trigger digs", () => {
    button(RIGHT_TRIGGER, true);
    expect(game.mouse).toBe(true);
    button(RIGHT_TRIGGER, false);
    expect(game.mouse).toBe(false);
  });
});

test("buttons mean different things in flight", () => {
  game.mode = "flight";
  button(X, true);
  expect(game.press).toHaveBeenCalledWith("KeyX");
});

describe("menus", () => {
  beforeEach(() => {
    game.mode = "panel";
    document.body.innerHTML = `<div id="panel"><main>
      <button data-do="first">1</button><button data-do="second">2</button></main></div>`;
    // happy-dom does no layout, so give each button a place on screen.
    [...document.querySelectorAll("button")].forEach((element, row) => {
      element.getBoundingClientRect = () => new DOMRect(0, row * 50, 100, 40);
      Object.defineProperty(element, "offsetParent", { value: document.body });
      element.scrollIntoView = () => {};
    });
  });
  test("the D-pad moves the highlight and A clicks", () => {
    const clicked = vi.fn();
    document.querySelector("[data-do=second]").onclick = clicked;
    button(DPAD_DOWN, true);
    button(DPAD_DOWN, false);
    const highlighted = document.querySelector(".foc");
    if (highlighted.dataset.do !== "second") {
      button(DPAD_DOWN, true);
      button(DPAD_DOWN, false);
    }
    expect(document.querySelector(".foc").dataset.do).toBe("second");
    button(A, true);
    expect(clicked).toHaveBeenCalledTimes(1);
  });
  test("B closes the menu", () => {
    button(B, true);
    expect(game.press).toHaveBeenCalledWith("Escape");
  });
});

describe("button names on screen", () => {
  test("match what the player is using", () => {
    expect(input.text("Press {use}")).toContain(">E<");
    button(X, true);
    expect(input.text("Press {use}")).toContain(">X<");
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    expect(input.text("Press {use}")).toContain(">E<");
  });
  test("unknown names are left alone", () => {
    expect(input.text("{nothing}")).toBe("{nothing}");
  });
});
