// How the ground looks: grass, sand and paths on top, and layers of soil and rock underneath.
// The colours are chosen in graphics/shaders/ground.frag.glsl.
import * as THREE from "three";
import { toonMaterial } from "../graphics/materials.js";
import { addNoiseUniforms } from "../graphics/noise-textures.js";
import { addCode, glslNumber } from "../graphics/shaders.js";
import ground from "../graphics/shaders/ground.frag.glsl?raw";
import groundVertex from "../graphics/shaders/ground.vert.glsl?raw";

/** A picture of the island from above. Red is the height, green is how much of a path there is. */
export function islandMap(heights, paths, size) {
  const pixels = new Uint16Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    pixels[i * 4] = THREE.DataUtils.toHalfFloat(heights[i]);
    pixels[i * 4 + 1] = THREE.DataUtils.toHalfFloat(paths[i]);
    pixels[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const map = new THREE.DataTexture(
    pixels,
    size,
    size,
    THREE.RGBAFormat,
    THREE.HalfFloatType,
  );
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function groundMaterial(map, layers) {
  const size = map.image.width,
    colors = layers.map((layer) => new THREE.Color(layer.color));
  const material = toonMaterial({ color: 0xffffff }, (shader) => {
    addNoiseUniforms(shader.uniforms);
    shader.uniforms.uIslandMap = { value: map };
    shader.uniforms.uLayers = { value: colors };
    shader.vertexShader =
      groundVertex +
      addCode(shader.vertexShader, "begin_vertex", {
        after: "rememberGround(position, normal);",
      });
    // groundColor() has to be there before the toon code that calls it
    shader.fragmentShader = addCode(shader.fragmentShader, "common", {
      after: ground,
    });
  });
  material.defines = {
    ...material.defines,
    TERRAIN: "",
    HALF_WORLD: glslNumber((size - 1) / 2),
    MAP_SIZE: glslNumber(size),
  };
  return material;
}
