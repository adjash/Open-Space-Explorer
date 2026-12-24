varying vec3 vPosition;
varying float vDistance; // metres from the camera

void main() {
  vPosition = position;
  vec4 fromCamera = modelViewMatrix * vec4(position, 1.);
  vDistance = length(fromCamera.xyz);
  gl_Position = projectionMatrix * fromCamera;
}
