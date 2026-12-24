// Sparkles over ore. Each one pulses at its own time.
attribute vec3 color;
varying vec3 vColor;
varying float vPulse;
uniform float uTime;

void main() {
  vColor = color;
  vPulse = .5 + .5 * sin(uTime * 3. + position.x * 2. + position.z * 3.);
  vec4 fromCamera = modelViewMatrix * vec4(position, 1.);
  gl_PointSize = clamp((18. + 10. * vPulse) * 8. / -fromCamera.z, 9., 34.);
  gl_Position = projectionMatrix * fromCamera;
}
