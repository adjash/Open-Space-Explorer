// The ground: coloured layers of soil and rock, with grass, sand and paths on top.
// HALF_WORLD and MAP_SIZE come from the material in world/ground-material.js.
#include <game/noise>
uniform sampler2D uIslandMap; // red: height of the ground, green: paths
uniform vec3 uLayers[4]; // from soil down to the deepest rock
varying float vDepth; // metres below the original ground
varying vec3 vWorld, vWorldNormal;

float grassCover = 0.; // 1 where grass, sand or a path covers the soil
float glow = 0.; // glowing veins in the deepest rock

// 1 past a line, 0 before it, with a slightly soft edge
float past(float line, float value) { return smoothstep(line - .04, line + .04, value); }

// Layers of soil and rock with an inked line between them.
vec3 soilLayers(float depth) {
  vec3 color = mix(uLayers[0], uLayers[1], past(5., depth));
  color = mix(color, uLayers[2], past(18., depth));
  color = mix(color, uLayers[3], past(32., depth));
  color *= 1. - .1 * smoothstep(.12, .17, noise(vWorld * .9 + 31.)); // darker patches
  float toLine = min(min(abs(depth - 5.), abs(depth - 18.)), abs(depth - 32.));
  return mix(color, color * .62, smoothstep(.13, .09, toLine) * step(1.5, vDepth));
}

vec3 grassColor(float unevenness) {
  vec2 at = vWorld.xz;
  vec3 color = mix(vec3(.13, .47, .10), vec3(.22, .60, .11), smoothstep(-.05, .02, noise(vec3(at * .09, 3.)) + unevenness * .12));
  color = mix(color, vec3(.33, .70, .13), smoothstep(.2, .24, noise(vec3(at * .28, 9.))));
  float stripe = abs(fract(at.x * .9 + noise(vec3(at * .6, 1.)) * 1.5) - .5);
  float tuft = smoothstep(.16, .12, stripe) * smoothstep(.25, .3, noise(vec3(at * 1.7, 4.)));
  return color * (1. - .16 * tuft);
}

// Lays photos of grass, gravel and cliffs over the painted colours. The first three numbers say
// how much of each there is.
vec3 groundPhotos(vec3 color, float grassy, float rocky, float sandy) {
  vec3 result = vec3(0.);
  if (grassy > .01) {
    vec4 blades = photo(PHOTO_GRASS, .34), leaves = photo(PHOTO_LEAVES, .13), patches = photo(PHOTO_LEAVES, .035);
    vec3 green = vec3(.17, .27, .045) * (.5 + 1.6 * brightness(color));
    vec3 grass = wear(wear(mix(color, green, .8), blades, .55, 1.25), leaves, .7, 1.);
    grass = mix(grass, grass * vec3(1.75, 1.12, .75), smoothstep(.40, .56, patches.r) * .75); // dry patches
    grass *= .72 + .5 * photo(PHOTO_STONE, vDetail + 5., .021, vec3(1.)).g;
    result += grass * grassy;
  }
  float bare = 1. - grassy, rock = rocky * bare, soil = bare - rock;
  if (bare < .01) return result;
  vec4 grit = photo(PHOTO_STONE, .21);
  if (soil > .01) {
    vec4 gravel = photo(PHOTO_GRAVEL, .30);
    vec3 brown = vec3(.44, .27, .135) * (.45 + brightness(color));
    vec3 dirt = mix(color, brown, .62 * (1. - sandy * .8));
    dirt = wear(wear(dirt, gravel, .5, .75 - .5 * sandy), grit, .4, 1.3 - .9 * sandy);
    result += dirt * soil;
  }
  if (rock > .01) {
    vec4 cracks = photo(PHOTO_CLIFF, vDetail, .17, vec3(1., 1.25, 1.));
    vec3 cliff = wear(color * vec3(.95, .86, .80), cracks, .12, 1.) * (.7 + .7 * grit.g);
    result += cliff * rock;
  }
  return result;
}

// Grass, sand, bare mountain and paths, before the photos go on.
vec3 coverColor(float beach, float mountain, float path, float pathEdge, float bigLumps, float smallLumps) {
  vec3 sand = mix(vec3(.93, .75, .42), vec3(1., .84, .52), smoothstep(-.02, .02, bigLumps + .3 * smallLumps));
  vec3 color = mix(grassColor(smallLumps), sand, beach);
  color = mix(color, uLayers[1] * 1.12, mountain);
  float worn = smoothstep(.12, .17, noise(vWorld * .9 + 31.));
  color = mix(color, mix(vec3(.80, .58, .34), vec3(.72, .49, .28), worn), path);
  return mix(color, vec3(.55, .36, .2), pathEdge * .8);
}

vec3 groundColor() {
  float upwards = normalize(vWorldNormal).y; // 1 on flat ground
  float bigLumps = noise(vWorld * .35), smallLumps = noise(vWorld * 1.1 + 7.);
  float wobble = bigLumps * .9 + smallLumps * .35; // keeps lines from being straight
  float depth = vDepth + wobble;
  vec4 map = texture2D(uIslandMap, (vWorld.xz + HALF_WORLD + .5) / MAP_SIZE);
  float height = map.r, pathHere = map.g + smallLumps * .12;

  // what lies on top, with drips hanging over the edges of holes
  float top = smoothstep(.62, .42, vDepth + smallLumps * .3 + (1. - upwards) * .85) * step(.25, upwards);
  float drips = smoothstep(.55 + smallLumps * .7, .48 + smallLumps * .7, vDepth + .1) * step(-.1, upwards);
  grassCover = max(top, drips);
  if (depth > 32.) glow = 1. - smoothstep(.16, .22, pebbles(vWorld * 1.4 + 5.).y);

  float beach = smoothstep(1.75, 1.6, height + wobble * .5);
  float mountain = smoothstep(14.4, 14.6, height + wobble * 1.5);
  float path = smoothstep(.48, .52, pathHere), pathEdge = smoothstep(.36, .4, pathHere) - path;

  // only work out what can be seen: soil, what covers it, or both at the edge between them
  vec3 color = vec3(0.);
  if (grassCover < 1.) color = soilLayers(depth);
  if (grassCover > 0.) color = mix(color, coverColor(beach, mountain, path, pathEdge, bigLumps, smallLumps), grassCover);
  float coverEdge = smoothstep(.0, .3, grassCover) - smoothstep(.3, .9, grassCover);
  color = mix(color, color * .62, coverEdge * .6);

  float grassy = grassCover * (1. - beach) * (1. - mountain) * (1. - path) * (1. - pathEdge);
  float rocky = max(smoothstep(.8, 2.2, vDepth), grassCover * mountain);
  return groundPhotos(color, grassy, rocky, grassCover * beach);
}

vec3 groundGlow() {
  float pulse = .75 + .25 * sin(uTime * 2. + vWorld.x + vWorld.z);
  return vec3(.25, .95, .85) * glow * pulse * (1. - grassCover);
}
// Less daylight reaches the bottom of a hole.
float holeLight() { return mix(1., .24, smoothstep(1.5, 9., vDepth)); }
