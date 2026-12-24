// Small pictures of random noise, used by the shaders for grain and scratches.
import * as THREE from "three";
import { seededRandom } from "../maths.js";

// Looking up a ready-made picture is much faster than working out noise for every pixel.
const noiseTexture = (size, fill, channels) => {
  const data = new Uint8Array(size * size * size * channels);
  fill(data);
  const texture = new THREE.Data3DTexture(data, size, size, size);
  texture.format = channels === 1 ? THREE.RedFormat : THREE.RGBAFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
};
export const NOISE_TEX = noiseTexture(
  32,
  (data) => {
    const random = seededRandom(5);
    for (let i = 0; i < data.length; i++) data[i] = random() * 256;
  },
  1,
);
export const CELL_TEX = (() => {
  // rounded pebbles tiling every 16 units. r: common pebbles, g: rare ones, b: gap between cells
  const cellCount = 16,
    textureSize = 80,
    random = seededRandom(11),
    points = new Float32Array(cellCount * cellCount * cellCount * 4);
  for (let i = 0; i < points.length; i++)
    points[i] = i % 4 === 3 ? random() : 0.2 + random() * 0.6;
  return noiseTexture(
    textureSize,
    (data) => {
      let offset = 0;
      for (let pixelZ = 0; pixelZ < textureSize; pixelZ++)
        for (let pixelY = 0; pixelY < textureSize; pixelY++)
          for (let pixelX = 0; pixelX < textureSize; pixelX++) {
            const x = (pixelX + 0.5) / 5,
              y = (pixelY + 0.5) / 5,
              z = (pixelZ + 0.5) / 5,
              cellX = x | 0,
              cellY = y | 0,
              cellZ = z | 0;
            let nearest = 9,
              secondNearest = 9,
              nearestCommon = 9,
              nearestRare = 9;
            for (let stepX = -1; stepX < 2; stepX++)
              for (let stepY = -1; stepY < 2; stepY++)
                for (let stepZ = -1; stepZ < 2; stepZ++) {
                  const point =
                      ((((cellZ + stepZ) & 15) * cellCount +
                        ((cellY + stepY) & 15)) *
                        cellCount +
                        ((cellX + stepX) & 15)) *
                      4,
                    distance = Math.hypot(
                      cellX + stepX + points[point] - x,
                      cellY + stepY + points[point + 1] - y,
                      cellZ + stepZ + points[point + 2] - z,
                    );
                  if (distance < nearest) {
                    secondNearest = nearest;
                    nearest = distance;
                  } else if (distance < secondNearest) secondNearest = distance;
                  if (points[point + 3] < 0.42 && distance < nearestCommon)
                    nearestCommon = distance;
                  if (points[point + 3] < 0.3 && distance < nearestRare)
                    nearestRare = distance;
                }
            data[offset++] = Math.min(255, nearestCommon * nearestCommon * 510);
            data[offset++] = Math.min(255, nearestRare * nearestRare * 510);
            /* squared, so blending stays round */ data[offset++] = Math.min(
              255,
              (secondNearest - nearest) * 255,
            );
            data[offset++] = 255;
          }
    },
    4,
  );
})();
// adds the two textures to a shader's uniforms
export const addNoiseUniforms = (uniforms) =>
  Object.assign(uniforms, {
    uNoise: { value: NOISE_TEX },
    uCells: { value: CELL_TEX },
  });
