// The last step of every frame: corner shadows, pencil shading, ink lines and colour.
#include <game/read_depth>
uniform sampler2D uScene, uShadow;
uniform float uCave; // 0 outside, 1 deep in a cave

float noise(vec2 p) {
  vec2 corner = floor(p), blend = fract(p);
  blend = blend * blend * (3. - 2. * blend);
  float bottom = mix(hash(corner), hash(corner + vec2(1, 0)), blend.x);
  float top = mix(hash(corner + vec2(0, 1)), hash(corner + vec2(1, 1)), blend.x);
  return mix(bottom, top, blend.y);
}
vec3 toScreen(vec3 color) {
  color = clamp(color, 0., 1.);
  return mix(color * 12.92, 1.055 * pow(color, vec3(1. / 2.4)) - .055, step(.0031308, color));
}
vec3 sceneAt(vec2 at) { return toScreen(texture2D(uScene, at).rgb); }
float brightness(vec3 color) { return dot(color, vec3(.3, .59, .11)); }

vec3 sharpen(vec3 color, float away, float scale) {
  vec2 pixel = 1.5 * scale / uSize;
  vec3 around = sceneAt(vUv + vec2(pixel.x, 0.)) + sceneAt(vUv - vec2(pixel.x, 0.))
              + sceneAt(vUv + vec2(0., pixel.y)) + sceneAt(vUv - vec2(0., pixel.y));
  return color + (color - around * .25) * .4 * smoothstep(60., 15., away);
}

// Corner shadows are half size. Blend the four nearest, but not across the edge of an object.
float cornerLight(float away) {
  float light = 0., total = 0.;
  for (int x = 0; x < 2; x++)
    for (int y = 0; y < 2; y++) {
      vec2 at = vUv + (vec2(x, y) * 2. - 1.) * 1.5 / uSize;
      float same = exp(-abs(distanceAt(at) - away) * 3.) + .001;
      light += texture2D(uShadow, at).r * same;
      total += same;
    }
  return light / total;
}

// Slanted pencil strokes in the darkest shade.
vec3 addPencil(vec3 color, vec2 point, float away) {
  float slant = dot(point, vec2(.67, -.74)) / 10.5 + noise(point * .018) * 2.2;
  float stroke = smoothstep(.30, .46, abs(fract(slant) - .5));
  float patches = smoothstep(.34, .6, noise(point * vec2(.02, .03) + 4.) + .12);
  float inShade = smoothstep(.25, .12, brightness(color));
  return mix(color, color * .42, stroke * patches * inShade * smoothstep(60., 20., away) * .7);
}

// Ink goes where something stands in front of what is behind it. Flat ground seen at an angle gets none.
float inkEdge(vec2 at, float width) {
  float here = 1. - texture2D(uDepth, at).r, most = 0.;
  for (int i = 0; i < 4; i++) {
    float angle = float(i) * .7854;
    vec2 side = vec2(cos(angle), sin(angle)) * width / uSize;
    float bend = 2. * here - (1. - texture2D(uDepth, at + side).r) - (1. - texture2D(uDepth, at - side).r);
    most = max(most, bend / here);
  }
  return smoothstep(.05, .13, most);
}
vec3 addInk(vec3 color, vec2 point, float away, float scale) {
  // hand drawn: the line wanders and changes width
  vec2 wander = (vec2(noise(point * .03), noise(point * .03 + 7.)) - .5) * 2. * scale / uSize;
  float width = max(1., mix(1.1, 3., noise(point * .011)) * scale);
  float ink = inkEdge(vUv + wander, width);
  float fade = mix(1., .25, smoothstep(45., 150., away)) * smoothstep(1500., 600., away);
  return mix(color, vec3(.035, .027, .035), ink * fade);
}

// More contrast, with cool shadows, warm light and darker corners of the screen.
vec3 grade(vec3 color) {
  float light = brightness(color);
  color = mix(vec3(light), color, .98 + .12 * light);
  color = mix(color, color * color * (3. - 2. * color), .5 - .3 * uCave);
  color = mix(color * vec3(.94, .98, 1.07), color * vec3(1.05, 1.01, .91), smoothstep(.05, .6, light));
  vec2 fromMiddle = vUv - .5;
  return color * (1. - dot(fromMiddle, fromMiddle) * .5);
}

void main() {
  float scale = uSize.y / 1440.; // lines look the same on every screen size
  vec2 point = vUv * uSize / scale;
  float away = distanceAt(vUv);
  vec3 color = sceneAt(vUv);
  if (away < 400.) {
    color = sharpen(color, away, scale);
    color *= mix(vec3(.26, .22, .28), vec3(1.), cornerLight(away));
    color = addPencil(color, point, away);
  }
  color = addInk(color, point, away, scale);
  color = grade(color);
  color += (hash(vUv * uSize) - .5) * .018; // a little grain
  gl_FragColor = vec4(color, 1.);
}
