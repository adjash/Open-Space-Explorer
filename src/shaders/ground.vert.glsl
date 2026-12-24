attribute float depth; // metres below the original ground
varying float vDepth;
varying vec3 vWorld, vWorldNormal;

void rememberGround(vec3 position, vec3 normal) {
  vDepth = depth;
  vWorld = position;
  vWorldNormal = normal;
}
