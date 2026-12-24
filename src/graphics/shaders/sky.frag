// Day sky with inked clouds, which fades into stars as the rocket climbs. Also the sun and moon.
#include <game/noise>
#include <game/screen_colour>

varying vec3 vDirection;
uniform float uAltitude; // metres above the sea
uniform float uTime;
uniform float uCave; // 0 outside, 1 deep in a cave
uniform vec3 uUp, uSun;

const vec3 MOON = vec3(-.62, .5, -.6);

// Five layers of noise on top of each other, each finer and fainter than the last.
float billow(vec3 p) {
  float total = 0., strength = .5;
  for (int i = 0; i < 5; i++) {
    total += strength * (noise(p + uTime * .004) + .5);
    p = p * 2.03 + 7.3;
    strength *= .5;
  }
  return total;
}

vec3 daySky(float height) {
  vec3 horizon = vec3(.90, .80, .63), teal = vec3(.44, .68, .72), blue = vec3(.11, .35, .50);
  vec3 color = mix(horizon, teal, smoothstep(-.02, .24, height));
  color = mix(color, blue, smoothstep(.18, .75, height));
  // clearer, then darker, on the way up
  vec3 highSky = mix(vec3(.66, .78, .80), vec3(.11, .35, .52), smoothstep(-.05, .5, height));
  color = mix(color, highSky, smoothstep(150., 900., uAltitude));
  return mix(color, vec3(.05, .20, .42), smoothstep(400., 3500., uAltitude) * smoothstep(-.1, .5, height));
}

// Sunlit tops, and grey undersides with pencil strokes.
vec3 addClouds(vec3 sky, vec3 direction, float amount) {
  if (amount < .01) return sky;
  // squash the direction, so clouds are wide and flat
  vec3 p = vec3(direction.x * 2.6, direction.y * 7.5, direction.z * 2.6) / max(length(direction.xz), .35);
  p = p * vec3(1., .75, 1.) + 3.;
  p += .35 * (billow(p * 2.) - .5);

  float thickness = billow(p);
  float fewerAtEdges = .84 + .36 * smoothstep(0., .22, direction.y) * smoothstep(.95, .35, direction.y);
  float cover = smoothstep(.51, .60, thickness * fewerAtEdges);
  if (cover <= 0.) return sky;

  // thinner towards the sun means this side is lit
  float thicknessNearSun = billow(p + uSun * vec3(.14, .34, .14));
  float lit = clamp((thickness - thicknessNearSun) * 4.2 + .55, 0., 1.);
  vec3 shaded = vec3(.46, .51, .56), warm = vec3(.86, .76, .62), bright = vec3(1., .95, .84);
  vec3 cloud = mix(shaded, warm, smoothstep(.2, .5, lit));
  cloud = mix(cloud, bright, smoothstep(.52, .72, lit));

  vec3 color = mix(sky, cloud, cover);
  float edge = smoothstep(.08, .45, cover) * (1. - smoothstep(.45, .95, cover));
  color = mix(color, vec3(.13, .15, .20), edge * .25);
  float slant = (direction.x + direction.y * 1.4) * 46. + noise(direction * 30.) * .5;
  float stroke = smoothstep(.38, .5, abs(fract(slant) - .5)) * smoothstep(.42, .2, lit) * cover;
  color = mix(color, vec3(.2, .25, .32), stroke * .2);
  return mix(sky, color, amount);
}

vec3 nightSky(vec3 direction, float height) {
  vec3 color = mix(vec3(.075, .045, .19), vec3(.03, .018, .10), smoothstep(-.2, .9, height));
  float purpleGlow = smoothstep(.02, .3, noise(direction * 2.2) + .5 * noise(direction * 5.));
  float blueGlow = smoothstep(.05, .3, noise(direction * 3. + 9.));
  return color + vec3(.16, .05, .26) * purpleGlow * .55 + vec3(.0, .10, .16) * blueGlow * .5;
}

vec3 stars(vec3 direction) {
  vec3 big = randomDots(direction * 26.), small = randomDots(direction * 80. + 4.);
  float size = big.z; // also decides which cells have a star
  float amount = step(size, .42) * (1. - smoothstep(.05 + .16 * size, .065 + .18 * size, big.x));
  amount += step(small.z, .32) * (1. - smoothstep(.09, .13, small.x)) * .8;
  float twinkle = .75 + .25 * sin(uTime * 2. + size * 90.);
  return vec3(1., .96, .85) * amount * twinkle;
}

float angleBetween(vec3 a, vec3 b) { return acos(clamp(dot(a, b), -1., 1.)); }

vec3 addSun(vec3 color, vec3 direction, float space) {
  float angle = angleBetween(direction, uSun);
  color = mix(color, vec3(1., .95, .62), (1. - space * .7) * .35 * smoothstep(.17, .165, angle));
  color = mix(color, vec3(1., .87, .3), smoothstep(.092, .088, angle));
  return mix(color, vec3(1., .97, .75), smoothstep(.076, .072, angle));
}

vec3 addMoon(vec3 color, vec3 direction, float space) {
  vec3 moon = normalize(MOON);
  float angle = angleBetween(direction, moon);
  if (angle > .1) return color;
  float crater = 1. - smoothstep(.3, .33, pebbles(direction * 20. + 3.).x);
  vec3 surface = mix(vec3(.97, .93, .80), vec3(.80, .74, .62), crater);
  // the side that faces the sun is brighter
  vec3 fromMiddle = normalize(direction - moon * cos(angle) + vec3(1e-5));
  vec3 towardsSun = normalize(uSun - moon * dot(uSun, moon));
  surface *= dot(fromMiddle, towardsSun) * angle > .018 ? 1.04 : .9;
  color = mix(color, vec3(.17, .12, .25), smoothstep(.0935, .0925, angle) * space); // outline
  return mix(color, mix(mix(color, surface, .55), surface, space), smoothstep(.0905, .0895, angle));
}

void main() {
  vec3 direction = normalize(vDirection);
  float space = smoothstep(1800., 5600., uAltitude); // 0 on the ground, 1 in space
  float height = dot(direction, uUp) + space * .35;

  vec3 color = daySky(height);
  float cloudiness = (1. - smoothstep(300., 1500., uAltitude)) * smoothstep(.02, .12, direction.y);
  color = addClouds(color, direction, cloudiness);
  if (space > 0.) {
    color = mix(color, vec3(.13, .13, .46), smoothstep(0., .5, space));
    color = mix(color, nightSky(direction, height), smoothstep(.3, .95, space));
    if (space > .01) color += stars(direction) * space;
  }
  color = addSun(color, direction, space);
  color = addMoon(color, direction, space);
  color = mix(color, vec3(.05, .04, .03), uCave * .9);
  gl_FragColor = vec4(toLinear(color), 1.);
}
