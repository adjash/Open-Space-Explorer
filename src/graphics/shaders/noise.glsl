// Random-looking patterns. Most are read from the ready-made textures in noise-textures.js, which is much
// quicker than working them out for every pixel.
precision highp sampler3D;
uniform sampler3D uNoise, uCells;

// Smooth lumps, from -0.5 to 0.5. Neighbouring points give similar numbers.
float noise(vec3 p) {
  vec3 corner = floor(p), blend = p - corner;
  blend = blend * blend * (3. - 2. * blend);
  return texture(uNoise, (corner + blend + .5) / 32.).r - .5;
}

// Rounded pebbles. x: distance to a common pebble, y: to a rare one, z: distance from the gap between pebbles.
vec3 pebbles(vec3 p) {
  vec3 stored = texture(uCells, p / 16.).rgb;
  return vec3(sqrt(stored.rg * .5), stored.b);
}

vec3 randomPoint(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

// One dot at a random place in every cell. x: distance to the nearest, z: a random number for that dot.
vec3 randomDots(vec3 p) {
  vec3 cell = floor(p), inCell = fract(p), best = vec3(9.);
  for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++)
      for (int z = -1; z <= 1; z++) {
        vec3 neighbour = vec3(x, y, z), dotAt = randomPoint(cell + neighbour);
        float away = length(neighbour + .2 + dotAt * .6 - inCell);
        if (away < best.x) best = vec3(away, best.x, dotAt.x);
      }
  return best;
}
