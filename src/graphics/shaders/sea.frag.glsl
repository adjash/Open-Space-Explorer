// The sea around the island. From high up it also shows painted continents and clouds.
// HALF_WORLD and MAP_SIZE come from world/sky.js.
#include <game/noise>
#include <game/screen_colour>

varying vec3 vPosition;
varying float vDistance;
uniform sampler2D uIslandMap; // red: height of the ground
uniform float uTime, uAltitude;
uniform vec3 uPlanetCentre, uSun;

const vec3 DEEP = vec3(.06, .27, .38), MIDDLE = vec3(.09, .38, .47), SHALLOW = vec3(.25, .60, .60);

float layeredNoise(vec3 p) {
  return noise(p) + .5 * noise(p * 2.1) + .25 * noise(p * 4.3) + .12 * noise(p * 8.7);
}

// Height of the sea bed. Everything outside the island's map is deep.
float seaBed() {
  vec2 at = (vPosition.xz + HALF_WORLD + .5) / MAP_SIZE;
  bool onMap = at.x > 0. && at.y > 0. && at.x < 1. && at.y < 1.;
  return onMap ? texture2D(uIslandMap, at).r : -7.;
}

// Bands of colour by depth, ripples, and two lines of foam that move in and out.
vec3 water(float bed) {
  float bigWaves = noise(vec3(vPosition.xz * .10, uTime * .12));
  float smallWaves = noise(vec3(vPosition.xz * .33 + uTime * .1, uTime * .25));
  vec3 color = mix(DEEP, MIDDLE, smoothstep(-5.6, -5.4, bed + bigWaves * 2.) * .6);
  color = mix(color, SHALLOW, smoothstep(-2.7, -2.5, bed + bigWaves * 1.4));
  color = mix(color, vec3(.52, .76, .68), smoothstep(-1.1, -1., bed + smallWaves * .5));

  float far = smoothstep(250., 1400., vDistance);
  if (far < 1.) {
    vec3 ripples = pebbles(vec3(vPosition.xz * .16 + bigWaves * .8, uTime * .18));
    float line = 1. - smoothstep(.05, .1, ripples.z);
    color = mix(color, color * .62, line * (1. - far) * .5);
  }

  float shoreFoam = bed + .16 * sin(uTime * 1.1 + bigWaves * 6.) + smallWaves * .3;
  color = mix(color, vec3(.95, .93, .86), smoothstep(-.42, -.36, shoreFoam));
  float outerFoam = bed + .95 + .22 * sin(uTime * .9 + bigWaves * 8.) + smallWaves * .55;
  return mix(color, vec3(1.), .75 * smoothstep(.1, .06, abs(outerFoam)) * step(-1.6, bed));
}

vec3 addContinents(vec3 color, vec3 up) {
  float fromIsland = acos(clamp(up.y, -1., 1.)); // angle around the planet
  float allowed = smoothstep(.16, .30, fromIsland);
  float height = layeredNoise(up * 3.1 + 11.) - (1. - allowed) * 1.2 - .05;

  vec3 land = mix(vec3(.36, .75, .22), vec3(.24, .62, .22), step(.0, noise(up * 13.)));
  land = mix(land, vec3(.95, .80, .46), step(height, .035)); // beaches
  land = mix(land, vec3(.62, .60, .74), step(.34, height)); // mountains
  float ice = step(.92, abs(up.y + .12 * noise(up * 9.))) * allowed;
  land = mix(land, vec3(1.), ice);

  color = mix(color, mix(DEEP, SHALLOW, .55), smoothstep(-.09, -.08, height));
  color = mix(color, vec3(.13, .12, .28), smoothstep(-.012, -.004, height) * .8); // ink along the coast
  return mix(color, land, smoothstep(.0, .006, height));
}

float cloudThickness(vec3 up, vec3 at) {
  return layeredNoise(at * 4.6 + vec3(uTime * .004, 3., 0.)) + .25 * noise(up * 21.);
}
vec3 addClouds(vec3 color, vec3 up) {
  float amount = smoothstep(700., 2600., vDistance) * smoothstep(500., 2200., uAltitude);
  if (amount <= 0.) return color;
  float shadow = smoothstep(.2, .21, cloudThickness(up, up + uSun * .012));
  color = mix(color, color * .72, shadow * amount * .7);
  return mix(color, vec3(1.), smoothstep(.21, .22, cloudThickness(up, up)) * amount);
}

void main() {
  float bed = seaBed();
  if (bed > .5) discard; // dry land
  vec3 up = normalize(vPosition - uPlanetCentre);
  vec3 color = water(bed);
  if (vDistance > 500.) color = addClouds(addContinents(color, up), up);

  // seen from space: a night side, and a blue rim
  float space = smoothstep(1500., 5000., uAltitude);
  float sunHeight = dot(up, uSun);
  float daylight = smoothstep(-.08, -.04, sunHeight) * .55 + smoothstep(.22, .26, sunHeight) * .45;
  color *= mix(1., mix(.32, 1., daylight), space);
  vec3 toCamera = normalize(cameraPosition - vPosition);
  float rim = pow(1. - max(dot(toCamera, up), 0.), 3.);
  color = mix(color, vec3(.55, .88, 1.), rim * .75 * space);

  float haze = 1. - exp(-pow(vDistance / (260. + uAltitude * 2.6), 2.) * .8);
  color = mix(color, vec3(.80, .78, .67), haze * (1. - space));
  gl_FragColor = vec4(toLinear(color), 1.);
}
