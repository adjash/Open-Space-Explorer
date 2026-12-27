// Browsers do not all report controllers the same way. This file evens out the differences,
// and explains to the player what the browser can see.

const onMac = () => /Mac/.test(navigator.userAgent),
  inFirefox = () => /Firefox/.test(navigator.userAgent);

// Xbox One, Adaptive and Elite 2 controllers with newer firmware, over Bluetooth.
// Firefox on a Mac does not know them, so it passes on their own button order.
const NEWER_BLUETOOTH_XBOX = /^0?45e-0?b2[012]-/i;
// Standard button number -> the controller's own number.
const BLUETOOTH_BUTTONS = {
  0: 0, // A
  1: 1, // B
  2: 3, // X
  3: 4, // Y
  4: 6, // LB
  5: 7, // RB
  8: 10, // View
  9: 11, // Menu
  10: 13, // left stick click
  11: 14, // right stick click
};
const LEFT_TRIGGER_AXIS = 4,
  RIGHT_TRIGGER_AXIS = 5,
  DPAD_AXIS = 6;

const needsReordering = (pad) =>
  pad.mapping !== "standard" && onMac() && NEWER_BLUETOOTH_XBOX.test(pad.id);

// Triggers go from -1 (up) to 1 (pulled). Exactly 0 means not touched yet.
const triggerValue = (axis = 0) => (axis === 0 ? 0 : (axis + 1) / 2);

// The D-pad is one number: -1 is up, then clockwise in eight steps to 1.
// Exactly 0, or anything outside that range, means it is not pressed.
function dpadDirections(axis = 0) {
  const step =
    axis === 0 || Math.abs(axis) > 1.01 ? -1 : Math.round((axis + 1) * 3.5);
  return {
    up: [7, 0, 1].includes(step),
    right: [1, 2, 3].includes(step),
    down: [3, 4, 5].includes(step),
    left: [5, 6, 7].includes(step),
  };
}

/** Returns the controller with its buttons and sticks in the standard order. */
export function inStandardOrder(pad) {
  if (!needsReordering(pad)) return pad;
  const button = (value) => ({ pressed: value > 0.4, value }),
    buttons = Array.from({ length: 16 }, () => button(0));
  for (const [standard, own] of Object.entries(BLUETOOTH_BUTTONS))
    buttons[standard] = button(pad.buttons[own]?.pressed ? 1 : 0);
  buttons[6] = button(triggerValue(pad.axes[LEFT_TRIGGER_AXIS]));
  buttons[7] = button(triggerValue(pad.axes[RIGHT_TRIGGER_AXIS]));
  const { up, down, left, right } = dpadDirections(pad.axes[DPAD_AXIS]);
  [up, down, left, right].forEach((pressed, index) => {
    buttons[12 + index] = button(pressed ? 1 : 0);
  });
  return {
    id: pad.id,
    connected: pad.connected,
    mapping: "standard",
    axes: pad.axes.slice(0, 4),
    buttons,
    vibrationActuator: pad.vibrationActuator,
  };
}

/** One line for the field guide: is there a controller, and if not, what to try. */
export function controllerStatus(pad) {
  if (pad?.mapping === "standard") return "Controller found and ready to use.";
  if (pad)
    return `Controller found, but this browser does not know its button order, so some buttons may be wrong. It is called "${pad.id}".`;
  if (onMac() && inFirefox())
    return "No controller found. Firefox on a Mac cannot see Xbox controllers over a cable. Connect it by Bluetooth, or play in Safari or Chrome. Then press any button on it.";
  return "No controller found. Connect one, then press any button on it.";
}
