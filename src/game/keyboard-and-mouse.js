// Turns key presses and mouse movement into game actions. The controller is in interface/controller.js.
import { findElement } from "../interface/menus.js";
import { audio } from "../interface/sound.js";
import { clamp } from "../maths.js";

export function listenForInput(game) {
  const canvas = findElement("#view");
  addEventListener("keydown", (event) => {
    if (event.code === "Tab" || event.code === "Space") event.preventDefault();
    if (event.repeat) return;
    game.keys[event.code] = true;
    game.press(event.code);
  });
  addEventListener("keyup", (event) => (game.keys[event.code] = false));
  for (const eventName of ["pointerdown", "keydown"])
    addEventListener(eventName, () => {
      if (game.mode !== "title" && !audio.running()) audio.start();
    });
  addEventListener("blur", () => {
    game.keys = {};
    game.mouse = false;
  });
  canvas.addEventListener("mousedown", (event) => {
    if (event.button) return;
    if (["walk", "flight"].includes(game.mode) && !game.locked()) {
      game.lock();
      if (!game.free) return;
    }
    game.mouse = true;
  });
  addEventListener("mouseup", () => (game.mouse = false));
  addEventListener("mousemove", (event) => {
    if (
      !(game.locked() || game.free) ||
      !["walk", "flight"].includes(game.mode)
    )
      return;
    const sensitivity = 0.0022 * game.state.sens,
      moveX = clamp(event.movementX, -160, 160),
      moveY = clamp(event.movementY, -160, 160);
    if (game.mode === "walk") {
      game.player.yaw -= moveX * sensitivity;
      game.player.pitch = clamp(
        game.player.pitch - moveY * sensitivity,
        -1.55,
        1.55,
      );
    } else {
      game.flightYaw -= moveX * sensitivity;
      game.flightPitch = clamp(
        game.flightPitch + moveY * sensitivity,
        -1.3,
        1.45,
      );
    }
  });
  addEventListener(
    "wheel",
    (event) => {
      if (game.mode === "flight")
        game.flightZoom = clamp(
          game.flightZoom * (1 + event.deltaY * 0.001),
          0.5,
          4,
        );
    },
    { passive: true },
  );
  findElement("#play").onclick = () => game.begin();
  findElement("#fresh").onclick = () => {
    const button = findElement("#fresh");
    if (button.dataset.sure) game.eraseSave();
    else {
      button.dataset.sure = 1;
      button.textContent = "Erase save and start over?";
    }
  };
}
