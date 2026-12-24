uniform vec3 uColor;

void main() {
  gl_FragColor = vec4(uColor, 1.);
  #include <colorspace_fragment>
}
