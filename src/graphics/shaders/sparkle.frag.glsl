varying vec3 vColor;
varying float vPulse;

void main() {
  // a star with four points: 0 in the middle, 1 at the edge
  vec2 fromMiddle = abs(gl_PointCoord * 2. - 1.);
  float edge = pow(fromMiddle.x, .55) + pow(fromMiddle.y, .55);
  if (edge > 1.) discard;
  vec3 ink = vec3(.04, .02, .07), middle = mix(vColor, vec3(1.), smoothstep(.45, .2, edge));
  gl_FragColor = vec4(edge > .72 ? ink : middle, .35 + .6 * vPulse);
  #include <colorspace_fragment>
}
