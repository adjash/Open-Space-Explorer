// Darkens corners and creases, by checking how much around each point is blocked. Drawn at half size.
#include <game/read_depth>
const float FURTHEST = 70.;

// Which way the surface faces. Uses the closer neighbour on each side, so edges stay sharp.
vec3 normalAt(vec3 here) {
  vec2 pixel = 1. / uSize;
  vec3 left = here - positionAt(vUv - vec2(pixel.x, 0.)), right = positionAt(vUv + vec2(pixel.x, 0.)) - here;
  vec3 down = here - positionAt(vUv - vec2(0., pixel.y)), up = positionAt(vUv + vec2(0., pixel.y)) - here;
  return normalize(cross(abs(left.z) < abs(right.z) ? left : right, abs(down.z) < abs(up.z) ? down : up));
}

void main() {
  vec3 here = positionAt(vUv);
  float away = -here.z;
  if (away > FURTHEST) {
    gl_FragColor = vec4(1.);
    return;
  }
  vec3 normal = normalAt(here);
  // turn the ring of samples by a different amount for each pixel, so it doesn't show
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283;
  float blocked = 0.;
  for (int i = 0; i < SAMPLES; i++) {
    float angle = turn + float(i) * 2.4;
    float reach = i % 2 == 0 ? .5 : 1.8; // metres: small creases and larger corners
    vec2 offset = vec2(cos(angle), sin(angle)) * sqrt((float(i) + .5) / float(SAMPLES));
    vec3 toSample = positionAt(vUv + offset * reach * .5 / (uLens * max(away, .8))) - here;
    float gap = length(toSample);
    blocked += max(0., dot(toSample / gap, normal) - .12) * smoothstep(reach * 1.6, reach * .2, gap);
  }
  float light = clamp(1. - blocked / float(SAMPLES) * 2.6, 0., 1.);
  gl_FragColor = vec4(vec3(mix(light, 1., smoothstep(45., FURTHEST, away))), 1.);
}
