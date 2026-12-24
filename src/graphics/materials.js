// The inked cartoon look: the materials nearly everything is made of.
import * as THREE from "three";
import { addCode } from "./shaders.js";
import { SURFACE_TEXTURE } from "./surfaces.js";
import toonVertex from "./shaders/toon.vert.glsl?raw";
import toonFragment from "./shaders/toon.frag.glsl?raw";
import outlineVertex from "./shaders/outline.vert.glsl?raw";
import outlineFragment from "./shaders/outline.frag.glsl?raw";

export const INK = 0x0f0b10;
export const sharedUniforms = {
  cave: { value: 0 },
  time: { value: 0 },
  screenHeight: { value: 900 },
}; // uniforms shared by every material

export const SHADE_RAMP = (() => {
  const width = 128,
    pixels = new Uint8Array(width * 4);
  const step = (from, to, value) => {
    value = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return value * value * (3 - 2 * value);
  };
  for (let column = 0; column < width; column++) {
    const light = column / (width - 1); // 0.5 is where the light grazes the surface
    const steps =
        0.42 * step(0.46, 0.54, light) + 0.58 * step(0.64, 0.76, light),
      natural = Math.max(0, light * 2 - 1),
      brightness = 0.35 * steps + 0.65 * natural;
    pixels.fill(Math.round(brightness * 255), column * 4, column * 4 + 4);
  }
  const texture = new THREE.DataTexture(pixels, width, 1);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();

export function toonMaterial(options = {}, patch) {
  const material = new THREE.MeshToonMaterial({
    gradientMap: SHADE_RAMP,
    ...options,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uCave: sharedUniforms.cave,
      uTime: sharedUniforms.time,
      uSurfaces: { value: SURFACE_TEXTURE },
    });
    shader.vertexShader =
      toonVertex +
      addCode(shader.vertexShader, "project_vertex", {
        after: "rememberDetail(transformed, normal);",
      });
    let fragment = shader.fragmentShader;
    fragment = addCode(fragment, "color_fragment", {
      after: `
        detailDx = dFdx(vDetail);
        detailDy = dFdy(vDetail);
        #ifdef TERRAIN
          diffuseColor.rgb = groundColor();
        #else
          diffuseColor.rgb = surfaceColor(diffuseColor.rgb);
        #endif`,
    });
    fragment = addCode(fragment, "normal_fragment_maps", {
      after: `
        #ifdef LEAFY
          normal = normalize(vNormal); // light both sides of a leaf the same way
        #endif
        #ifndef TERRAIN
          normal = bumpNormal(normal, vViewPosition);
        #endif`,
    });
    // less light from the sky in caves and holes
    fragment = addCode(fragment, "lights_fragment_begin", {
      after: `
        #ifdef TERRAIN
          irradiance *= holeLight();
        #else
          irradiance *= 1. - .72 * uCave;
        #endif`,
    });
    fragment = addCode(fragment, "opaque_fragment", {
      before: `
        outgoingLight = finishToon(outgoingLight, diffuseColor.rgb, normal, vViewPosition);
        #ifdef TERRAIN
          outgoingLight += groundGlow();
        #endif`,
    });
    shader.fragmentShader = toonFragment + fragment;
    patch?.(shader);
  };
  material.customProgramCacheKey = () => (patch ? patch.toString() : "toon");
  return material;
}
export const TOON_MATERIAL = toonMaterial({ vertexColors: true });

// Ink outline: the same shape drawn inside out and slightly fatter.
export function inkMaterial(width = 2.2, color = INK) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uWidth: { value: width },
      uColor: { value: new THREE.Color(color) },
      uScreenHeight: sharedUniforms.screenHeight,
    },
    vertexShader: outlineVertex,
    fragmentShader: outlineFragment,
  });
}
export const INK_MATERIAL = inkMaterial();
