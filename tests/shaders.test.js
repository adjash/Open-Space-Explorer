import { expect, test } from "vitest";
import { ShaderChunk, ShaderLib } from "three";
import "../src/graphics/surfaces.js";
import { addCode, glslNumber } from "../src/graphics/shaders.js";

const files = import.meta.glob("../src/graphics/shaders/*", {
  query: "?raw",
  import: "default",
  eager: true,
});

test("every shared piece that a shader asks for exists", () => {
  expect(Object.keys(files).length).toBeGreaterThan(10);
  for (const [file, source] of Object.entries(files))
    for (const [, name] of source.matchAll(/^\s*#include <(.+)>/gm))
      expect(ShaderChunk[name], `${name} in ${file}`).toBeDefined();
});
test("code can be added before and after a line of a three.js shader", () => {
  const { fragmentShader } = ShaderLib.toon;
  const changed = addCode(fragmentShader, "opaque_fragment", {
    before: "// first",
    after: "// last",
  });
  expect(changed).toContain("// first\n#include <opaque_fragment>\n// last");
  expect(() => addCode(fragmentShader, "nonsense", {})).toThrow("nonsense");
});
test("numbers always get a decimal point", () => {
  expect(glslNumber(96)).toBe("96.0");
});
