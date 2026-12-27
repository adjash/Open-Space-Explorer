// Xbox (and any standard) controller. Buttons act as the matching keys, sticks are analogue,
// and menus are driven by moving a highlight between buttons.
import { clamp } from "../maths.js";
import { controllerStatus, inStandardOrder } from "./controller-support.js";

export const WALK_BUTTONS = {
  0: "Space",
  2: "KeyE",
  3: "KeyB",
  4: "ShiftLeft",
  8: "KeyM",
  9: "KeyH",
  13: "KeyR",
};
const FLIGHT_BUTTONS = {
  0: "Space",
  1: "Enter",
  2: "KeyX",
  3: "KeyG",
  5: "KeyT",
};
export const padButton = (label, className = "") =>
    `<kbd class="pad ${className}">${label}</kbd>`,
  keyboardKeys = (...keys) => keys.map((key) => `<kbd>${key}</kbd>`).join("");
// Every control mentioned on screen, as [keyboard, controller].
export const CONTROL_NAMES = {
  move: [keyboardKeys("W", "A", "S", "D"), padButton("Left stick", "wide")],
  tilt: [keyboardKeys("W", "A", "S", "D"), padButton("Left stick", "wide")],
  look: ["the mouse", padButton("Right stick", "wide")],
  run: [keyboardKeys("Shift"), padButton("LB", "wide")],
  jump: [keyboardKeys("Space"), padButton("A", "a")],
  dig: ["the left mouse button", padButton("RT", "wide")],
  use: [keyboardKeys("E"), padButton("X", "x")],
  build: [keyboardKeys("B"), padButton("Y", "y")],
  taxi: [keyboardKeys("R"), padButton("D-pad down", "wide")],
  guide: [keyboardKeys("H"), padButton("Menu", "wide")],
  map: [keyboardKeys("M"), padButton("View", "wide")],
  drop: [keyboardKeys("Space"), padButton("A", "a")],
  engine: [keyboardKeys("X"), padButton("X", "x")],
  auto: [keyboardKeys("G"), padButton("Y", "y")],
  time: [keyboardKeys("T"), padButton("RB", "wide")],
  recover: [keyboardKeys("Enter"), padButton("B", "b")],
};
export const input = {
  pad: false,
  text: (message) =>
    message.replace(/\{(\w+)\}/g, (match, name) =>
      CONTROL_NAMES[name] ? CONTROL_NAMES[name][input.pad ? 1 : 0] : match,
    ),
};

const curve = (value) => {
  const size = Math.abs(value);
  return size < 0.15 ? 0 : Math.sign(value) * ((size - 0.15) / 0.85) ** 1.6;
};

export class Gamepad {
  constructor(game) {
    this.game = game;
    this.wasDown = [];
    this.heldKeys = {};
    this.x = this.y = 0;
    this.repeatDelay = 0;
    const keyboardUsed = () => this.device(false);
    addEventListener("keydown", keyboardUsed);
    addEventListener(
      "mousedown",
      (event) => event.isTrusted && event.detail !== 0 && keyboardUsed(),
    );
    addEventListener("gamepaddisconnected", () => {
      this.release();
      this.device(false);
    });
  }
  device(pad) {
    if (input.pad === pad) return;
    input.pad = pad;
    document.body.classList.toggle("usepad", pad);
    if (!pad) this.release();
    this.game.deviceChanged();
  }
  read() {
    try {
      const connected = [...navigator.getGamepads()].filter(
        (pad) => pad?.connected,
      );
      const pads = connected.map(inStandardOrder);
      return pads.find((pad) => pad.mapping === "standard") || pads[0];
    } catch {
      return null;
    }
  }
  /** Keeps the controller line in the field guide up to date. */
  showStatus(pad) {
    const line = document.querySelector("#controller-status"),
      status = line && controllerStatus(pad);
    if (line && line.textContent !== status) line.textContent = status;
  }
  release() {
    const game = this.game;
    for (const button in this.heldKeys)
      game.keys[this.heldKeys[button]] = false;
    if (this.dig) game.mouse = this.dig = false;
    this.heldKeys = {};
    this.wasDown = [];
    this.x = this.y = 0;
    this.run = false;
  }

  poll(dt) {
    const pad = this.read(),
      game = this.game;
    this.showStatus(pad);
    if (!pad) {
      this.x = this.y = 0;
      return;
    }
    const down = pad.buttons.map(
        (button) => button.pressed || button.value > 0.4,
      ),
      axes = pad.axes.map(curve),
      hit = (button) => down[button] && !this.wasDown[button];
    if (
      !input.pad &&
      (down.some((isDown, button) => isDown && !this.wasDown[button]) ||
        axes.some((value) => value))
    )
      this.device(true);
    if (!input.pad) {
      this.wasDown = down;
      return;
    }
    const [leftX = 0, leftY = 0, rightX = 0, rightY = 0] = axes,
      inMenu = game.mode === "panel" || game.mode === "title";
    // let go of keys this controller was holding
    down.forEach((isDown, button) => {
      if (!isDown && this.heldKeys[button]) {
        game.keys[this.heldKeys[button]] = false;
        delete this.heldKeys[button];
      }
    });
    if (inMenu) {
      this.x = this.y = 0;
      this.menu(dt, hit, down, pad, rightY);
    } else {
      const flying = game.mode === "flight",
        buttonKeys = flying ? FLIGHT_BUTTONS : WALK_BUTTONS;
      this.x = leftX;
      this.y = -leftY;
      down.forEach((isDown, button) => {
        if (
          hit(button) &&
          buttonKeys[button] &&
          ["walk", "flight"].includes(game.mode)
        ) {
          this.heldKeys[button] = buttonKeys[button];
          game.keys[buttonKeys[button]] = true;
          game.press(buttonKeys[button]);
        }
      });
      if (game.mode === "walk") {
        if (hit(10)) this.run = !this.run;
        if (Math.hypot(leftX, leftY) < 0.2) this.run = false;
        const lookSpeed = game.state.sens * dt;
        game.player.yaw -= rightX * 3 * lookSpeed;
        game.player.pitch = clamp(
          game.player.pitch - rightY * 2.1 * lookSpeed,
          -1.55,
          1.55,
        );
        if (down[7] !== !!this.dig) {
          this.dig = down[7];
          game.mouse = down[7];
        }
      } else if (flying) {
        game.flightYaw -= rightX * 2.4 * dt;
        game.flightPitch = clamp(
          game.flightPitch + rightY * 1.7 * dt,
          -1.3,
          1.45,
        );
        if (down[12] || down[13])
          game.flightZoom = clamp(
            game.flightZoom * (1 + (down[13] ? 1 : -1) * dt),
            0.5,
            4,
          );
      }
    }
    if ((inMenu || game.mode !== "walk") && this.dig)
      this.dig = game.mouse = false;
    this.wasDown = down;
  }

  // ---- menus ----
  root() {
    return this.game.mode === "title"
      ? document.querySelector("#start")
      : document.querySelector("#panel");
  }
  items() {
    const root = this.root();
    return root && !root.hidden
      ? [
          ...root.querySelectorAll("button:not([disabled]), input, select"),
        ].filter((element) => element.offsetParent)
      : [];
  }
  focus(element) {
    document
      .querySelectorAll(".foc")
      .forEach((highlighted) => highlighted.classList.remove("foc"));
    this.focused = element;
    if (!element) return;
    element.classList.add("foc");
    this.last = {
      key: element.dataset.do || element.id,
      rect: element.getBoundingClientRect(),
    };
    if (element.closest("main"))
      (element.closest(".row") || element).scrollIntoView({ block: "nearest" });
  }
  refocus(fresh) {
    // after a panel redraws, stay where we were
    if (!input.pad) return;
    const items = this.items();
    if (!items.length) return this.focus(null);
    let target = null;
    if (!fresh && this.last) {
      target = items.find(
        (item) => (item.dataset.do || item.id) === this.last.key,
      );
      if (!target) {
        const previous = this.last.rect;
        target = items.reduce((nearest, item) => {
          const distance = (element) => {
            const rect = element.getBoundingClientRect();
            return Math.hypot(
              rect.x + rect.width - previous.x - previous.width,
              rect.y - previous.y,
            );
          };
          return distance(item) < distance(nearest) ? item : nearest;
        });
      }
    }
    this.focus(
      target ||
        items.find((item) => item.matches(".go")) ||
        items.find((item) => item.closest("main")) ||
        items[0],
    );
  }
  menu(dt, hit, down, pad, rightY) {
    const game = this.game;
    if (!this.focused?.isConnected || !this.focused.offsetParent)
      this.refocus(false);
    const scrollArea = document.querySelector("#panel main");
    if (scrollArea && rightY) scrollArea.scrollTop += rightY * 900 * dt;
    if (hit(0) && this.focused) {
      const element = this.focused;
      if (element.tagName === "SELECT") {
        element.selectedIndex =
          (element.selectedIndex + 1) % element.options.length;
        element.dispatchEvent(new Event("input", { bubbles: true }));
      } else element.click();
      return;
    }
    if (game.mode === "panel" && (hit(1) || hit(9))) {
      game.press("Escape");
      return;
    }
    if (hit(4) || hit(5)) {
      const tabs = [...document.querySelectorAll("#panel .tabs button")],
        current = tabs.findIndex((tab) => tab.classList.contains("on"));
      if (tabs.length) {
        tabs[(current + (hit(5) ? 1 : tabs.length - 1)) % tabs.length].click();
        this.refocus(true);
      }
      return;
    }
    const stickX = pad.axes[0] || 0,
      stickY = pad.axes[1] || 0,
      moveX =
        down[15] || stickX > 0.55 ? 1 : down[14] || stickX < -0.55 ? -1 : 0,
      moveY =
        down[13] || stickY > 0.55 ? 1 : down[12] || stickY < -0.55 ? -1 : 0;
    if (!moveX && !moveY) {
      this.repeatDelay = 0;
      this.held = false;
      return;
    }
    this.repeatDelay -= dt;
    if (this.repeatDelay > 0) return;
    this.repeatDelay = this.held ? 0.12 : 0.34;
    this.held = true;
    const element = this.focused;
    if (!element) return this.refocus(true);
    if (element.type === "range" && moveX) {
      element.value = +element.value + moveX * +element.step;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    const from = element.getBoundingClientRect(),
      fromX = from.x + from.width / 2,
      fromY = from.y + from.height / 2;
    let best = null,
      bestScore = 1e9;
    for (const item of this.items()) {
      if (item === element) continue;
      const rect = item.getBoundingClientRect(),
        gapX = Math.max(rect.x, Math.min(rect.right, fromX)) - fromX,
        offsetX = rect.x + rect.width / 2 - fromX,
        offsetY = rect.y + rect.height / 2 - fromY;
      if (
        moveY
          ? offsetY * moveY < 6
          : offsetX * moveX < 6 || Math.abs(offsetY) > 40
      )
        continue;
      const score = moveY
        ? Math.abs(offsetY) + Math.abs(gapX) * 1.5
        : Math.abs(offsetX);
      if (score < bestScore) {
        bestScore = score;
        best = item;
      }
    }
    if (best) {
      this.focus(best);
      this.game.sound("hover", 0.5);
    }
  }
  rumble(strong, weak, duration) {
    if (!input.pad) return;
    try {
      this.read()
        ?.vibrationActuator?.playEffect("dual-rumble", {
          duration: duration,
          strongMagnitude: strong,
          weakMagnitude: weak,
        })
        ?.catch?.(() => {});
    } catch {
      /* no rumble on this controller */
    }
  }
}
