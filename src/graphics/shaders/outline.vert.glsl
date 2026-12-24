// Pushes every point outwards, so the shape is slightly bigger than the model it surrounds.
attribute vec3 smoothNormal; // from addSmoothNormals() in shapes.js
uniform float uWidth; // in pixels
uniform float uScreenHeight;

void main() {
  vec4 place = vec4(position, 1.);
  vec3 outwards = smoothNormal;
  #ifdef USE_INSTANCING
    place = instanceMatrix * place;
    outwards = mat3(instanceMatrix) * outwards;
  #endif
  vec4 fromCamera = modelViewMatrix * place;
  outwards = normalize(mat3(modelViewMatrix) * outwards);
  float metresPerPixel = 2. * -fromCamera.z / (uScreenHeight * projectionMatrix[1][1]);
  fromCamera.xyz += outwards * min(uWidth * metresPerPixel, .05 * uWidth);
  gl_Position = projectionMatrix * fromCamera;
}
