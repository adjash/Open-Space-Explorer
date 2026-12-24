// How hand tools move. A digging stroke is a fast stab, a short stop on impact, a scoop, then a toss.
import { lerp, smoothstep } from "../maths.js";

// Where each tool rests: [right, up, forward, tip up, turn left, roll]. The camera is at 0, 0, 0.
const REST = {
  shovel: [0.27, -0.33, 0.52, -0.1, 0.3, 0.2],
  pick: [0.4, -0.5, 0.5, 0.12, 0.25, 0.1],
};

// Each stroke is a list of poses added to the resting pose: [when, ...pose], where "when" runs from 0 to 1.
// Strokes start and end pulled back, so holding the button flows straight into the next one.
const STROKES = {
  shovel: {
    dig: [
      [0, 0.02, 0.02, -0.1, 0.08, 0, 0],
      [0.13, -0.17, 0.06, 0.32, 0.05, 0.02, -0.1],
      [0.24, -0.17, 0.02, 0.34, 0.12, 0.02, -0.14],
      [0.52, -0.05, 0.09, 0.1, 0.3, 0.02, -0.2],
      [0.74, 0.12, 0.13, 0.04, 0.24, -0.3, -1.1],
      [1, 0.02, 0.02, -0.1, 0.08, 0, 0],
    ],
    clank: [
      [0, 0.02, 0.02, -0.1, 0.08, 0, 0],
      [0.13, -0.15, 0.05, 0.24, 0.04, 0.02, -0.1],
      [0.27, 0.02, 0.07, -0.1, 0.2, -0.06, 0.18],
      [0.5, 0, 0.0, -0.02, 0.02, 0, -0.05],
      [1, 0.02, 0.02, -0.1, 0.08, 0, 0],
    ],
  },
  pick: {
    dig: [
      [0, 0.02, 0.1, -0.08, 0.42, 0, 0.05],
      [0.16, -0.1, 0.02, 0.2, -0.95, 0.1, 0.05],
      [0.32, -0.1, 0, 0.2, -0.9, 0.1, 0.02],
      [1, 0.02, 0.1, -0.08, 0.42, 0, 0.05],
    ],
    clank: [
      [0, 0.02, 0.1, -0.08, 0.42, 0, 0.05],
      [0.16, -0.1, 0.02, 0.16, -0.85, 0.1, 0.05],
      [0.3, -0.04, 0.12, 0.02, -0.25, 0, 0.2],
      [1, 0.02, 0.1, -0.08, 0.42, 0, 0.05],
    ],
  },
};
STROKES.shovel.miss = STROKES.shovel.dig;
STROKES.pick.miss = STROKES.pick.dig;

export const canSwing = (toolId) => toolId in STROKES;

/**
 * The pose of a hand tool part way through a stroke.
 * progress: 0 as the stroke starts, 1 when it is over.
 * result: "dig", "clank" when it hits something too hard, or "miss".
 * readiness: 0 when relaxed, 1 when the player is digging.
 */
export function swingPose(toolId, progress, result, readiness) {
  const stroke = STROKES[toolId][result],
    next = Math.max(
      1,
      stroke.findIndex(([when]) => when >= progress),
    ),
    from = stroke[next - 1],
    to = stroke[next];
  let amount = (progress - from[0]) / (to[0] - from[0]);
  // the stab speeds up all the way to the hit, everything else eases in and out
  amount = next === 1 ? amount * amount : smoothstep(0, 1, amount);
  return REST[toolId].map((rest, axis) => {
    const offset = lerp(from[axis + 1], to[axis + 1], amount);
    return rest + offset * (progress >= 1 ? readiness : 1);
  });
}

/** True while there is soil on the shovel: after it leaves the ground and before the toss. */
export const isCarrying = (progress, result) =>
  result === "dig" && progress > 0.18 && progress < 0.68;
