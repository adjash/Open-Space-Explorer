// Xbox (and any standard) controller. Buttons act as the matching keys, sticks are analogue,
// and menus are driven by moving a highlight between buttons.
import { clamp } from "./toon.js";

const WALK = {
  0: "Space",
  2: "KeyE",
  3: "KeyB",
  4: "ShiftLeft",
  8: "KeyM",
  9: "KeyH",
  13: "KeyR",
};
const FLY = { 0: "Space", 1: "Enter", 2: "KeyX", 3: "KeyG", 5: "KeyT" };
const btn = (t, c = "") => `<kbd class="pad ${c}">${t}</kbd>`,
  kb = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join("");
// Every control mentioned on screen, as [keyboard, controller].
const NAMES = {
  move: [kb("W", "A", "S", "D"), btn("Left stick", "wide")],
  tilt: [kb("W", "A", "S", "D"), btn("Left stick", "wide")],
  look: ["the mouse", btn("Right stick", "wide")],
  run: [kb("Shift"), btn("LB", "wide")],
  jump: [kb("Space"), btn("A", "a")],
  dig: ["the left mouse button", btn("RT", "wide")],
  use: [kb("E"), btn("X", "x")],
  build: [kb("B"), btn("Y", "y")],
  taxi: [kb("R"), btn("D-pad down", "wide")],
  guide: [kb("H"), btn("Menu", "wide")],
  map: [kb("M"), btn("View", "wide")],
  drop: [kb("Space"), btn("A", "a")],
  engine: [kb("X"), btn("X", "x")],
  auto: [kb("G"), btn("Y", "y")],
  time: [kb("T"), btn("RB", "wide")],
  recover: [kb("Enter"), btn("B", "b")],
};
export const input = {
  pad: false,
  text: (s) =>
    s.replace(/\{(\w+)\}/g, (m, k) =>
      NAMES[k] ? NAMES[k][input.pad ? 1 : 0] : m,
    ),
};

const curve = (v) => {
  const a = Math.abs(v);
  return a < 0.15 ? 0 : Math.sign(v) * ((a - 0.15) / 0.85) ** 1.6;
};

export class Gamepad {
  constructor(game) {
    this.g = game;
    this.was = [];
    this.sent = {};
    this.x = this.y = 0;
    this.rep = 0;
    const kbUsed = () => this.device(false);
    addEventListener("keydown", kbUsed);
    addEventListener(
      "mousedown",
      (e) => e.isTrusted && e.detail !== 0 && kbUsed(),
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
    this.g.deviceChanged();
  }
  read() {
    try {
      const l = [...navigator.getGamepads()].filter((p) => p?.connected);
      return l.find((p) => p.mapping === "standard") || l[0];
    } catch {
      return null;
    }
  }
  release() {
    const g = this.g;
    for (const i in this.sent) g.keys[this.sent[i]] = false;
    if (this.dig) g.mouse = this.dig = false;
    this.sent = {};
    this.was = [];
    this.x = this.y = 0;
    this.run = false;
  }

  poll(dt) {
    const p = this.read(),
      g = this.g;
    if (!p) {
      this.x = this.y = 0;
      return;
    }
    const down = p.buttons.map((b) => b.pressed || b.value > 0.4),
      ax = p.axes.map(curve),
      hit = (i) => down[i] && !this.was[i];
    if (
      !input.pad &&
      (down.some((d, i) => d && !this.was[i]) || ax.some((a) => a))
    )
      this.device(true);
    if (!input.pad) {
      this.was = down;
      return;
    }
    const [lx = 0, ly = 0, rx = 0, ry = 0] = ax,
      menu = g.mode === "panel" || g.mode === "title";
    // let go of keys this controller was holding
    down.forEach((d, i) => {
      if (!d && this.sent[i]) {
        g.keys[this.sent[i]] = false;
        delete this.sent[i];
      }
    });
    if (menu) {
      this.x = this.y = 0;
      this.menu(dt, hit, down, p, ry);
    } else {
      const fly = g.mode === "flight",
        map = fly ? FLY : WALK;
      this.x = lx;
      this.y = -ly;
      down.forEach((d, i) => {
        if (hit(i) && map[i] && ["walk", "flight"].includes(g.mode)) {
          this.sent[i] = map[i];
          g.keys[map[i]] = true;
          g.press(map[i]);
        }
      });
      if (g.mode === "walk") {
        if (hit(10)) this.run = !this.run;
        if (Math.hypot(lx, ly) < 0.2) this.run = false;
        const s = g.s.sens * dt;
        g.p.yaw -= rx * 3 * s;
        g.p.pitch = clamp(g.p.pitch - ry * 2.1 * s, -1.55, 1.55);
        if (down[7] !== !!this.dig) {
          this.dig = down[7];
          g.mouse = down[7];
        }
      } else if (fly) {
        g.fy -= rx * 2.4 * dt;
        g.fp = clamp(g.fp + ry * 1.7 * dt, -1.3, 1.45);
        if (down[12] || down[13])
          g.fz = clamp(g.fz * (1 + (down[13] ? 1 : -1) * dt), 0.5, 4);
      }
    }
    if ((menu || g.mode !== "walk") && this.dig) this.dig = g.mouse = false;
    this.was = down;
  }

  // ---- menus ----
  root() {
    return this.g.mode === "title"
      ? document.querySelector("#start")
      : document.querySelector("#panel");
  }
  items() {
    const r = this.root();
    return r && !r.hidden
      ? [...r.querySelectorAll("button:not([disabled]), input, select")].filter(
          (e) => e.offsetParent,
        )
      : [];
  }
  focus(e) {
    document.querySelectorAll(".foc").forEach((x) => x.classList.remove("foc"));
    this.cur = e;
    if (!e) return;
    e.classList.add("foc");
    this.last = { key: e.dataset.do || e.id, r: e.getBoundingClientRect() };
    if (e.closest("main"))
      (e.closest(".row") || e).scrollIntoView({ block: "nearest" });
  }
  refocus(fresh) {
    // after a panel redraws, stay where we were
    if (!input.pad) return;
    const l = this.items();
    if (!l.length) return this.focus(null);
    let e = null;
    if (!fresh && this.last) {
      e = l.find((x) => (x.dataset.do || x.id) === this.last.key);
      if (!e) {
        const c = this.last.r;
        e = l.reduce((a, b) => {
          const d = (x) => {
            const r = x.getBoundingClientRect();
            return Math.hypot(r.x + r.width - c.x - c.width, r.y - c.y);
          };
          return d(b) < d(a) ? b : a;
        });
      }
    }
    this.focus(
      e ||
        l.find((x) => x.matches(".go")) ||
        l.find((x) => x.closest("main")) ||
        l[0],
    );
  }
  menu(dt, hit, down, p, ry) {
    const g = this.g;
    if (!this.cur?.isConnected || !this.cur.offsetParent) this.refocus(false);
    const main = document.querySelector("#panel main");
    if (main && ry) main.scrollTop += ry * 900 * dt;
    if (hit(0) && this.cur) {
      const e = this.cur;
      if (e.tagName === "SELECT") {
        e.selectedIndex = (e.selectedIndex + 1) % e.options.length;
        e.dispatchEvent(new Event("input", { bubbles: true }));
      } else e.click();
      return;
    }
    if (g.mode === "panel" && (hit(1) || hit(9))) {
      g.press("Escape");
      return;
    }
    if (hit(4) || hit(5)) {
      const t = [...document.querySelectorAll("#panel .tabs button")],
        i = t.findIndex((b) => b.classList.contains("on"));
      if (t.length) {
        t[(i + (hit(5) ? 1 : t.length - 1)) % t.length].click();
        this.refocus(true);
      }
      return;
    }
    const ax = p.axes[0] || 0,
      ay = p.axes[1] || 0,
      dx = down[15] || ax > 0.55 ? 1 : down[14] || ax < -0.55 ? -1 : 0,
      dy = down[13] || ay > 0.55 ? 1 : down[12] || ay < -0.55 ? -1 : 0;
    if (!dx && !dy) {
      this.rep = 0;
      this.held = false;
      return;
    }
    this.rep -= dt;
    if (this.rep > 0) return;
    this.rep = this.held ? 0.12 : 0.34;
    this.held = true;
    const e = this.cur;
    if (!e) return this.refocus(true);
    if (e.type === "range" && dx) {
      e.value = +e.value + dx * +e.step;
      e.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    const a = e.getBoundingClientRect(),
      ax0 = a.x + a.width / 2,
      ay0 = a.y + a.height / 2;
    let best = null,
      bs = 1e9;
    for (const o of this.items()) {
      if (o === e) continue;
      const r = o.getBoundingClientRect(),
        ox = Math.max(r.x, Math.min(r.right, ax0)) - ax0,
        x = r.x + r.width / 2 - ax0,
        y = r.y + r.height / 2 - ay0;
      if (dy ? y * dy < 6 : x * dx < 6 || Math.abs(y) > 40) continue;
      const s = dy ? Math.abs(y) + Math.abs(ox) * 1.5 : Math.abs(x);
      if (s < bs) {
        bs = s;
        best = o;
      }
    }
    if (best) {
      this.focus(best);
      this.g.sound("hover", 0.5);
    }
  }
  rumble(strong, weak, ms) {
    if (!input.pad) return;
    try {
      this.read()
        ?.vibrationActuator?.playEffect("dual-rumble", {
          duration: ms,
          strongMagnitude: strong,
          weakMagnitude: weak,
        })
        ?.catch?.(() => {});
    } catch {
      /* no rumble on this controller */
    }
  }
}
