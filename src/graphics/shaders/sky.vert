// The sky is a ball around the camera that always stays behind everything else.
varying vec3 vDirection;

void main() {
  vDirection = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
  gl_Position.z = gl_Position.w; // as far away as possible
}
