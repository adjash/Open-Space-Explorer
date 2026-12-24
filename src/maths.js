// Small sums used all over the game, and repeatable random numbers and noise.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeNoise(seed) {
  const random = seededRandom(seed),
    shuffled = new Uint8Array(512),
    values = new Float32Array(256),
    order = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const swapWith = Math.floor(random() * (i + 1));
    [order[i], order[swapWith]] = [order[swapWith], order[i]];
  }
  for (let i = 0; i < 512; i++) shuffled[i] = order[i & 255];
  for (let i = 0; i < 256; i++) values[i] = random() * 2 - 1;
  const ease = (fraction) =>
      fraction * fraction * fraction * (fraction * (fraction * 6 - 15) + 10),
    blend = (from, to, amount) => from + (to - from) * amount;
  const noise3D = (x, y, z) => {
    const floorX = Math.floor(x),
      floorY = Math.floor(y),
      floorZ = Math.floor(z),
      blendX = ease(x - floorX),
      blendY = ease(y - floorY),
      blendZ = ease(z - floorZ),
      cellX = floorX & 255,
      cellY = floorY & 255,
      cellZ = floorZ & 255;
    const left = shuffled[cellX] + cellY,
      right = shuffled[cellX + 1] + cellY,
      leftBottom = shuffled[left & 255] + cellZ,
      leftTop = shuffled[(left + 1) & 255] + cellZ,
      rightBottom = shuffled[right & 255] + cellZ,
      rightTop = shuffled[(right + 1) & 255] + cellZ,
      valueAt = (index) => values[shuffled[index & 511]];
    return blend(
      blend(
        blend(valueAt(leftBottom), valueAt(rightBottom), blendX),
        blend(valueAt(leftTop), valueAt(rightTop), blendX),
        blendY,
      ),
      blend(
        blend(valueAt(leftBottom + 1), valueAt(rightBottom + 1), blendX),
        blend(valueAt(leftTop + 1), valueAt(rightTop + 1), blendX),
        blendY,
      ),
      blendZ,
    );
  };
  return {
    noise3D,
    layeredNoise: (x, y, layers = 4) => {
      let total = 0,
        strength = 0.5;
      for (let layer = 0; layer < layers; layer++) {
        total += noise3D(x, layer * 17.3, y) * strength;
        x *= 2;
        y *= 2;
        strength *= 0.5;
      }
      return total;
    },
  };
}
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value)),
  lerp = (from, to, amount) => from + (to - from) * amount;
export const smoothstep = (from, to, value) => {
  value = clamp((value - from) / (to - from), 0, 1);
  return value * value * (3 - 2 * value);
};
