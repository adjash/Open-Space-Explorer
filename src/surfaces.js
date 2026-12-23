// What things are made of: photographed wood, rust, rock and grass with ink lines drawn over them.
import * as THREE from "three";

// Every coloured shape is made of one of these. The number is stored in the model.
export const SURFACES = {
  plain: 0,
  metal: 1, // painted, chipped and rusty
  wood: 2,
  stone: 3,
  leaf: 4,
  cloth: 5, // clothes, skin and rubber
  steel: 6, // bare metal
  crystal: 7,
};

// Files in public/textures. Each one holds the photo on top and its ink lines underneath.
const TEXTURE_NAMES = [
  "wood",
  "rust",
  "metal",
  "grass",
  "gravel",
  "stone",
  "bark",
  "cloth",
  "leaves",
  "cliff",
];
const TEXTURE_SIZE = 1024;

// Plain grey until loadSurfaces() has finished.
export const SURFACE_TEXTURE = new THREE.DataArrayTexture(
  new Uint8Array(TEXTURE_NAMES.length * 4).map((_, i) =>
    i % 4 === 3 ? 0 : 110,
  ),
  1,
  1,
  TEXTURE_NAMES.length,
);
SURFACE_TEXTURE.wrapS = SURFACE_TEXTURE.wrapT = THREE.RepeatWrapping;
SURFACE_TEXTURE.magFilter = THREE.LinearFilter;
SURFACE_TEXTURE.minFilter = THREE.LinearMipmapLinearFilter;
SURFACE_TEXTURE.generateMipmaps = true;
SURFACE_TEXTURE.anisotropy = 4;
SURFACE_TEXTURE.needsUpdate = true;

// A cluster of inked leaves with a transparent background. Its top left corner is solid white.
export const LEAF_TEXTURE = new THREE.Texture();
LEAF_TEXTURE.colorSpace = THREE.SRGBColorSpace;
LEAF_TEXTURE.anisotropy = 4;
export const SOLID_CORNER = [0.01, 0.99];

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Loads the pictures. Call it before the first frame is drawn. */
export async function loadSurfaces() {
  const folder = import.meta.env.BASE_URL + "textures/",
    layerLength = TEXTURE_SIZE * TEXTURE_SIZE * 4,
    pixels = new Uint8Array(layerLength * TEXTURE_NAMES.length);
  const loadLayer = async (name, layer) => {
    const image = await loadImage(`${folder}${name}.jpg`),
      canvas = document.createElement("canvas");
    canvas.width = TEXTURE_SIZE;
    canvas.height = TEXTURE_SIZE * 2;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const source = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const start = layer * layerLength;
    pixels.set(source.subarray(0, layerLength), start);
    // move the ink lines from the bottom half into the transparency channel
    for (let i = 0; i < layerLength; i += 4)
      pixels[start + i + 3] = source[layerLength + i];
  };
  const [leaves] = await Promise.all([
    loadImage(folder + "leaf-cluster.png"),
    ...TEXTURE_NAMES.map(loadLayer),
  ]);
  SURFACE_TEXTURE.image = {
    data: pixels,
    width: TEXTURE_SIZE,
    height: TEXTURE_SIZE,
    depth: TEXTURE_NAMES.length,
  };
  SURFACE_TEXTURE.needsUpdate = true;
  LEAF_TEXTURE.image = leaves;
  LEAF_TEXTURE.needsUpdate = true;
}

const textureConstants = TEXTURE_NAMES.map(
  (name, layer) => `const float ${name.toUpperCase()} = ${layer}.;`,
).join("\n");

// Shared shader code. photo() wraps a texture around any shape without needing it unwrapped first.
export const SURFACE_GLSL = `
precision mediump sampler2DArray;
uniform sampler2DArray uSurfaces;
varying vec3 vDetail, vDetailNormal;
varying float vSurface;
float inkLines, bumpHeight;
vec3 detailDx, detailDy;
${textureConstants}

vec2 flatten(vec3 p, int axis) { return axis == 0 ? p.zy : axis == 1 ? p.xz : p.xy; }
vec4 photo(float layer, vec3 p, float scale, vec3 stretch) {
  vec3 n = abs(normalize(vDetailNormal)), s = scale * stretch;
  int main = n.x > n.y && n.x > n.z ? 0 : n.y > n.z ? 1 : 2;
  int least = n.x < n.y && n.x < n.z ? 0 : n.y < n.z ? 1 : 2;
  int second = main == least ? main : 3 - main - least;
  float mainWeight = n[main], secondWeight = n[second];
  vec4 a = textureGrad(uSurfaces, vec3(flatten(p * s, main), layer), flatten(detailDx * s, main), flatten(detailDy * s, main));
  float blend = smoothstep(.62, 1., secondWeight / mainWeight) * .5;
  if (blend < .01) return a;
  vec4 b = textureGrad(uSurfaces, vec3(flatten(p * s, second), layer), flatten(detailDx * s, second), flatten(detailDy * s, second));
  return mix(a, b, blend);
}
vec4 photo(float layer, float scale) { return photo(layer, vDetail, scale, vec3(1.)); }
// colour a surface with a photo. hue: how much of the photo's own colour to keep
vec3 wear(vec3 color, vec4 picture, float hue, float contrast) {
  vec3 detail = max(picture.rgb * 2.318, vec3(.01));
  detail = mix(vec3(dot(detail, vec3(.333))), detail, hue);
  return color * pow(detail, vec3(contrast));
}
float brightness(vec3 color) { return dot(color, vec3(.3, .59, .11)); }

vec3 surfaceColor(vec3 color) {
  int kind = int(vSurface + .5);
  float light = brightness(color);
  if (kind == ${SURFACES.metal}) {
    vec4 plate = photo(METAL, .23), rust = photo(RUST, .31), grain = photo(STONE, .4);
    vec4 patches = photo(STONE, vDetail + 9., .06, vec3(1.));
    vec3 paint = wear(color, plate, .15, .9);
    paint = mix(vec3(brightness(paint)), paint, .84) * vec3(.82, .78, .70);
    float streaks = smoothstep(.5, .7, photo(STONE, vDetail, .5, vec3(2.4, .16, 2.4)).g) * (1. - abs(vDetailNormal.y));
    paint *= (1. - .5 * streaks) * (.66 + .7 * patches.g);
    float chips = smoothstep(.17, .4, rust.r - rust.b + .5 * (patches.g - .46));
    vec3 rusty = mix(vec3(.23, .085, .03), vec3(.42, .17, .045), rust.g * 1.6) * (.5 + grain.g);
    bumpHeight = plate.g * .5 - chips * .35 + grain.g * .25;
    inkLines = max(plate.a * .7, smoothstep(.25, .5, chips) * (1. - smoothstep(.5, .85, chips)) * .75);
    return mix(paint, rusty, chips * .85);
  }
  if (kind == ${SURFACES.wood}) {
    vec4 grain = photo(WOOD, .42);
    bumpHeight = grain.g * 1.4;
    inkLines = grain.a * .95;
    return wear(mix(color, vec3(.23, .135, .07) * (.55 + 1.9 * light), .6), grain, .6, 1.5);
  }
  if (kind == ${SURFACES.stone}) {
    vec4 grain = photo(STONE, .4), cracks = photo(CLIFF, .16);
    bumpHeight = grain.g * 1.6 + cracks.g;
    inkLines = max(grain.a * .8, cracks.a * .8);
    return wear(wear(mix(color, vec3(.30, .275, .25) * (.6 + 2.2 * light), .6), grain, .35, 1.2), cracks, .1, .5) * 1.25;
  }
  if (kind == ${SURFACES.leaf}) {
    vec4 blades = photo(LEAVES, .9);
    bumpHeight = blades.g;
    inkLines = blades.a * .3;
    return wear(color, blades, .5, .9);
  }
  if (kind == ${SURFACES.cloth}) {
    vec4 weave = photo(CLOTH, .55), folds = photo(BARK, 1.1);
    bumpHeight = weave.g * .7;
    inkLines = weave.a * .4 + folds.a * .25;
    return wear(wear(color, weave, .3, 1.5), folds, .1, .4) * 1.25;
  }
  if (kind == ${SURFACES.steel}) {
    vec4 grain = photo(STONE, .9), rust = photo(RUST, .7);
    bumpHeight = grain.g * .5;
    inkLines = grain.a * .6;
    vec3 steel = wear(color * .62, grain, .2, 1.3);
    return mix(steel, vec3(.20, .08, .03), smoothstep(.2, .42, rust.r - rust.b) * .7);
  }
  if (kind == ${SURFACES.crystal}) {
    vec4 grain = photo(STONE, .8);
    bumpHeight = grain.g * .5;
    inkLines = grain.a * .7;
    return wear(color, grain, .1, 1.1);
  }
  return color;
}
// tilt the light a little where the photo looks raised
vec3 bumpNormal(vec3 normal, vec3 toCamera) {
  vec3 dx = dFdx(toCamera), dy = dFdy(toCamera);
  vec2 slope = clamp(vec2(dFdx(bumpHeight), dFdy(bumpHeight)) * -.05, -.05, .05) * smoothstep(.2, 1.5, toCamera.z);
  vec3 across = cross(dy, normal), along = cross(normal, dx);
  float size = dot(dx, across);
  return normalize(abs(size) * normal - sign(size) * (slope.x * across + slope.y * along) + 1e-9);
}
`;
