// Draws one flat rectangle over the whole screen.
varying vec2 vUv; // 0 to 1 across and up the screen

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
