// What things are made of: photographed wood, rust, rock and grass with ink lines drawn over them.
import * as THREE from "three";
import { ShaderChunk } from "three";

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

// The numbers above, for the shaders: PHOTO_WOOD is a picture and SURFACE_WOOD is a material.
ShaderChunk["game/surface_names"] = [
  ...TEXTURE_NAMES.map(
    (name, layer) => `const float PHOTO_${name.toUpperCase()} = ${layer}.;`,
  ),
  ...Object.entries(SURFACES).map(
    ([name, number]) => `const int SURFACE_${name.toUpperCase()} = ${number};`,
  ),
].join("\n");
