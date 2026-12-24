// Works out where things are from the finished picture and its distances.
varying vec2 vUv;
uniform sampler2D uDepth;
uniform vec2 uSize; // pixels
uniform vec2 uLens; // how wide and tall the view is at a distance of one metre
uniform float uNear, uFar;

// Always read the middle of a pixel, or flat ground picks up faint lines.
vec2 snap(vec2 at) { return (floor(at * uSize + .25) + .5) / uSize; }

// Metres from the camera.
float distanceAt(vec2 at) {
  float depth = texture2D(uDepth, at).r * 2. - 1.;
  return 2. * uNear * uFar / (uFar + uNear - depth * (uFar - uNear));
}
vec3 positionAt(vec2 at) {
  at = snap(at);
  float away = distanceAt(at);
  return vec3((at * 2. - 1.) * uLens * away, -away);
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
