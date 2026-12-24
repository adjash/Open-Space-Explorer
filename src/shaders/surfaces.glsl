// What things are made of: photos of wood, rust and rock, tinted with the colour of the model.
// PHOTO_... and SURFACE_... numbers are written by surfaces.js.
precision mediump sampler2DArray;
uniform sampler2DArray uSurfaces;
varying vec3 vDetail; // where on the model this pixel is, in metres
varying vec3 vDetailNormal; // which way the model faces there
varying float vSurface;

// Filled in while the colour is worked out, and used for the light afterwards.
float inkLines = 0.; // 1 where a drawn line goes
float bumpHeight = 0.;
vec3 detailDx, detailDy; // how much vDetail changes from one pixel to the next

float brightness(vec3 color) { return dot(color, vec3(.3, .59, .11)); }

vec2 flatten(vec3 p, int axis) { return axis == 0 ? p.zy : axis == 1 ? p.xz : p.xy; }
vec4 photoAlong(int axis, float layer, vec3 p, vec3 scale) {
  return textureGrad(uSurfaces, vec3(flatten(p * scale, axis), layer), flatten(detailDx * scale, axis), flatten(detailDy * scale, axis));
}
// Wraps a photo around any shape, by projecting it from the side the surface faces most.
// Where two sides are nearly equal, it blends them. rgb: the photo, a: its ink lines.
vec4 photo(float layer, vec3 p, float size, vec3 stretch) {
  vec3 facing = abs(normalize(vDetailNormal)), scale = size * stretch;
  int most = facing.x > facing.y && facing.x > facing.z ? 0 : facing.y > facing.z ? 1 : 2;
  int least = facing.x < facing.y && facing.x < facing.z ? 0 : facing.y < facing.z ? 1 : 2;
  int second = most == least ? most : 3 - most - least;
  vec4 picture = photoAlong(most, layer, p, scale);
  float blend = smoothstep(.62, 1., facing[second] / facing[most]) * .5;
  if (blend < .01) return picture;
  return mix(picture, photoAlong(second, layer, p, scale), blend);
}
vec4 photo(float layer, float size) { return photo(layer, vDetail, size, vec3(1.)); }

// Colours a surface with a photo. hue: how much of the photo's own colour to keep.
vec3 wear(vec3 color, vec4 picture, float hue, float contrast) {
  vec3 detail = max(picture.rgb * 2.318, vec3(.01));
  detail = mix(vec3(dot(detail, vec3(.333))), detail, hue);
  return color * pow(detail, vec3(contrast));
}

// Chipped paint with rust underneath and dark streaks running down.
vec3 paintedMetal(vec3 color) {
  vec4 plate = photo(PHOTO_METAL, .23), rust = photo(PHOTO_RUST, .31), grain = photo(PHOTO_STONE, .4);
  vec4 patches = photo(PHOTO_STONE, vDetail + 9., .06, vec3(1.));
  vec3 paint = wear(color, plate, .15, .9);
  paint = mix(vec3(brightness(paint)), paint, .84) * vec3(.82, .78, .70);
  float streaks = smoothstep(.5, .7, photo(PHOTO_STONE, vDetail, .5, vec3(2.4, .16, 2.4)).g) * (1. - abs(vDetailNormal.y));
  paint *= (1. - .5 * streaks) * (.66 + .7 * patches.g);
  float chips = smoothstep(.17, .4, rust.r - rust.b + .5 * (patches.g - .46));
  vec3 rusty = mix(vec3(.23, .085, .03), vec3(.42, .17, .045), rust.g * 1.6) * (.5 + grain.g);
  bumpHeight = plate.g * .5 - chips * .35 + grain.g * .25;
  float chipEdge = smoothstep(.25, .5, chips) * (1. - smoothstep(.5, .85, chips));
  inkLines = max(plate.a * .7, chipEdge * .75);
  return mix(paint, rusty, chips * .85);
}
vec3 wood(vec3 color) {
  vec4 grain = photo(PHOTO_WOOD, .42);
  bumpHeight = grain.g * 1.4;
  inkLines = grain.a * .95;
  vec3 brown = vec3(.23, .135, .07) * (.55 + 1.9 * brightness(color));
  return wear(mix(color, brown, .6), grain, .6, 1.5);
}
vec3 stone(vec3 color) {
  vec4 grain = photo(PHOTO_STONE, .4), cracks = photo(PHOTO_CLIFF, .16);
  bumpHeight = grain.g * 1.6 + cracks.g;
  inkLines = max(grain.a * .8, cracks.a * .8);
  vec3 grey = vec3(.30, .275, .25) * (.6 + 2.2 * brightness(color));
  return wear(wear(mix(color, grey, .6), grain, .35, 1.2), cracks, .1, .5) * 1.25;
}
vec3 leaf(vec3 color) {
  vec4 blades = photo(PHOTO_LEAVES, .9);
  bumpHeight = blades.g;
  inkLines = blades.a * .3;
  return wear(color, blades, .5, .9);
}
vec3 cloth(vec3 color) {
  vec4 weave = photo(PHOTO_CLOTH, .55), folds = photo(PHOTO_BARK, 1.1);
  bumpHeight = weave.g * .7;
  inkLines = weave.a * .4 + folds.a * .25;
  return wear(wear(color, weave, .3, 1.5), folds, .1, .4) * 1.25;
}
vec3 bareSteel(vec3 color) {
  vec4 grain = photo(PHOTO_STONE, .9), rust = photo(PHOTO_RUST, .7);
  bumpHeight = grain.g * .5;
  inkLines = grain.a * .6;
  vec3 steel = wear(color * .62, grain, .2, 1.3);
  return mix(steel, vec3(.20, .08, .03), smoothstep(.2, .42, rust.r - rust.b) * .7);
}
vec3 crystal(vec3 color) {
  vec4 grain = photo(PHOTO_STONE, .8);
  bumpHeight = grain.g * .5;
  inkLines = grain.a * .7;
  return wear(color, grain, .1, 1.1);
}

vec3 surfaceColor(vec3 color) {
  int surface = int(vSurface + .5);
  if (surface == SURFACE_METAL) return paintedMetal(color);
  if (surface == SURFACE_WOOD) return wood(color);
  if (surface == SURFACE_STONE) return stone(color);
  if (surface == SURFACE_LEAF) return leaf(color);
  if (surface == SURFACE_CLOTH) return cloth(color);
  if (surface == SURFACE_STEEL) return bareSteel(color);
  if (surface == SURFACE_CRYSTAL) return crystal(color);
  return color;
}

// Tilts the light a little where the photo looks raised.
vec3 bumpNormal(vec3 normal, vec3 toCamera) {
  vec3 dx = dFdx(toCamera), dy = dFdy(toCamera);
  vec2 slope = clamp(vec2(dFdx(bumpHeight), dFdy(bumpHeight)) * -.05, -.05, .05) * smoothstep(.2, 1.5, toCamera.z);
  vec3 across = cross(dy, normal), along = cross(normal, dx);
  float size = dot(dx, across);
  return normalize(abs(size) * normal - sign(size) * (slope.x * across + slope.y * along) + 1e-9);
}
