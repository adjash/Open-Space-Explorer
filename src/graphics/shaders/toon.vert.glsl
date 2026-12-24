// Added to three.js's own toon material. Remembers where on the model each pixel is, for the photos.
attribute float surface; // one of SURFACES in surfaces.js
varying float vSurface;
varying vec3 vDetail, vDetailNormal;

void rememberDetail(vec3 position, vec3 normal) {
  vSurface = surface;
  vDetail = position;
  vDetailNormal = normal;
  #ifdef USE_INSTANCING
    // the same size of detail on small and large copies, but not the same patch of photo
    float scale = length(instanceMatrix[0].xyz);
    vDetail = position * scale + instanceMatrix[3].xyz * .37;
  #endif
}
