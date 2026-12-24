// Shaders are small programs that run on the graphics card and choose the colour of every pixel.
// They are written in GLSL and live in the shaders folder.
import { ShaderChunk } from "three";
import noise from "./shaders/noise.glsl?raw";
import screenColour from "./shaders/screen-colour.glsl?raw";
import readDepth from "./shaders/read-depth.glsl?raw";
import surfaces from "./shaders/surfaces.glsl?raw";

// Shared pieces. A shader uses one with a line such as: #include <game/noise>
// three.js does not allow dashes in these names.
Object.assign(ShaderChunk, {
  "game/noise": noise,
  "game/screen_colour": screenColour,
  "game/read_depth": readDepth,
  "game/surfaces": surfaces,
});

/** Writes a number the way GLSL wants it: 96 becomes "96.0". */
export const glslNumber = (value) => value.toFixed(1);

/**
 * Adds code to one of three.js's own shaders, next to a line such as #include <color_fragment>.
 * Fails loudly if a new version of three.js no longer has that line.
 */
export function addCode(source, chunk, { before = "", after = "" }) {
  const line = `#include <${chunk}>`;
  if (!source.includes(line)) throw new Error(`No ${line} in this shader`);
  return source.replace(line, () => `${before}\n${line}\n${after}`);
}
