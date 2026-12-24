// The glow of air around the planet, seen from space. It gets fainter away from the ground, in steps.
// PLANET_RADIUS and HALO_HEIGHT come from world/sky.js.
varying vec3 vWorld;
uniform vec3 uPlanetCentre;
uniform float uAltitude;

void main() {
  vec3 direction = normalize(vWorld - cameraPosition), toCentre = uPlanetCentre - cameraPosition;
  float along = dot(toCentre, direction);
  float closest = length(toCentre - direction * along); // how near this line of sight passes to the centre
  float glow = 1. - clamp((closest - PLANET_RADIUS) / HALO_HEIGHT, 0., 1.);
  glow = glow * glow * .65 + .2 * step(.62, glow) + .12 * step(.35, glow);
  float inFront = step(0., along);
  gl_FragColor = vec4(vec3(.32, .72, 1.) * glow * smoothstep(1800., 5000., uAltitude) * inFront, 1.);
}
