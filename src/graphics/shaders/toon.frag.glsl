// Added to three.js's own toon material: photo surfaces, a light edge and ink lines.
#include <game/surface_names>
#include <game/surfaces>
uniform float uCave; // 0 outside, 1 deep in a cave
uniform float uTime;

// A light rim around shapes, and the drawn lines on them. toCamera.z is the distance.
vec3 finishToon(vec3 light, vec3 color, vec3 normal, vec3 toCamera) {
  float rim = pow(1. - clamp(dot(normalize(toCamera), normal), 0., 1.), 3.);
  light += color * smoothstep(.45, .6, rim) * .2 * (1. - .8 * uCave);
  return light * (1. - .88 * clamp(inkLines, 0., 1.) * smoothstep(75., 18., toCamera.z));
}
