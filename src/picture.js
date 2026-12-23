// Finishing touches on every frame: ink lines, soft corner shadows, pencil shading and colour grading.
import * as THREE from "three";
import { sharedUniforms } from "./toon.js";

const FULL_SCREEN =
  "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

const READ_DEPTH = `
varying vec2 vUv; uniform sampler2D uDepth; uniform vec2 uSize, uLens; uniform float uNear, uFar;
// always read the middle of a pixel, or flat ground picks up faint lines
vec2 snap(vec2 at) { return (floor(at * uSize + .25) + .5) / uSize; }
float distanceAt(vec2 at) { float z = texture2D(uDepth, at).r * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
vec3 positionAt(vec2 at) { at = snap(at); float d = distanceAt(at); return vec3((at * 2. - 1.) * uLens * d, -d); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

// Darkens corners and creases, drawn at half size.
const CORNER_SHADOW = `${READ_DEPTH}
void main() {
  vec3 here = positionAt(vUv);
  if (-here.z > 70.) { gl_FragColor = vec4(1.); return; }
  vec2 pixel = 1. / uSize;
  vec3 left = here - positionAt(vUv - vec2(pixel.x, 0.)), right = positionAt(vUv + vec2(pixel.x, 0.)) - here;
  vec3 down = here - positionAt(vUv - vec2(0., pixel.y)), up = positionAt(vUv + vec2(0., pixel.y)) - here;
  vec3 normal = normalize(cross(abs(left.z) < abs(right.z) ? left : right, abs(down.z) < abs(up.z) ? down : up));
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283, hidden = 0.;
  for (int i = 0; i < SAMPLES; i++) {
    float angle = turn + float(i) * 2.4, reach = i % 2 == 0 ? .5 : 1.8;
    vec2 at = vUv + vec2(cos(angle), sin(angle)) * sqrt((float(i) + .5) / float(SAMPLES)) * reach * .5 / (uLens * max(-here.z, .8));
    vec3 to = positionAt(at) - here; float away = length(to);
    hidden += max(0., dot(to / away, normal) - .12) * smoothstep(reach * 1.6, reach * .2, away);
  }
  gl_FragColor = vec4(vec3(mix(clamp(1. - hidden / float(SAMPLES) * 2.6, 0., 1.), 1., smoothstep(45., 70., -here.z))), 1.);
}`;

const FINISH = `${READ_DEPTH}
precision highp sampler3D;
uniform sampler2D uScene, uShadow; uniform float uCave;
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 toScreen(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 scene(vec2 at) { return toScreen(texture2D(uScene, at).rgb); }
float brightness(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
// Ink goes where something stands in front of what is behind it. Flat ground seen at an angle gets none.
float inkEdge(vec2 at, float width) {
  float here = 1. - texture2D(uDepth, at).r, most = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 step = vec2(cos(float(i) * .7854), sin(float(i) * .7854)) * width / uSize;
    float bend = 2. * here - (1. - texture2D(uDepth, at + step).r) - (1. - texture2D(uDepth, at - step).r);
    most = max(most, bend / here);
  }
  return smoothstep(.05, .13, most);
}
void main() {
  float size = uSize.y / 1440., far = distanceAt(vUv); vec2 point = vUv * uSize / size;
  vec3 c = scene(vUv);
  if (far < 400.) {
    vec2 pixel = 1.5 * size / uSize;
    vec3 around = (scene(vUv + vec2(pixel.x, 0.)) + scene(vUv - vec2(pixel.x, 0.)) + scene(vUv + vec2(0., pixel.y)) + scene(vUv - vec2(0., pixel.y))) * .25;
    c += (c - around) * .4 * smoothstep(60., 15., far);
    float shade = 0., total = 0.;
    for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) {
      vec2 at = vUv + (vec2(x, y) * 2. - 1.) * 1.5 / uSize;
      float same = exp(-abs(distanceAt(at) - far) * 3.) + .001; shade += texture2D(uShadow, at).r * same; total += same;
    }
    c *= mix(vec3(.26, .22, .28), vec3(1.), shade / total);
    // pencil strokes in the darkest shade
    float dark = brightness(c), stroke = smoothstep(.30, .46, abs(fract(dot(point, vec2(.67, -.74)) / 10.5 + noise(point * .018) * 2.2) - .5));
    c = mix(c, c * .42, stroke * smoothstep(.34, .6, noise(point * vec2(.02, .03) + 4.) + .12) * smoothstep(.25, .12, dark) * smoothstep(60., 20., far) * .7);
  }
  vec2 wobble = (vec2(noise(point * .03), noise(point * .03 + 7.)) - .5) * 2. * size / uSize;
  float ink = inkEdge(vUv + wobble, max(1., mix(1.1, 3., noise(point * .011)) * size));
  c = mix(c, vec3(.035, .027, .035), ink * mix(1., .25, smoothstep(45., 150., far)) * smoothstep(1500., 600., far));
  float light = brightness(c);
  c = mix(vec3(light), c, .98 + .12 * light);
  c = mix(c, c * c * (3. - 2. * c), .5 - .3 * uCave);
  c = mix(c * vec3(.94, .98, 1.07), c * vec3(1.05, 1.01, .91), smoothstep(.05, .6, light));
  vec2 middle = vUv - .5; c *= 1. - dot(middle, middle) * .5;
  c += (hash(vUv * uSize) - .5) * .018;
  gl_FragColor = vec4(c, 1.);
}`;

export class Picture {
  constructor(renderer) {
    this.renderer = renderer;
    this.size = new THREE.Vector2();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.screen.frustumCulled = false;
    this.scene.add(this.screen);
    this.uniforms = {
      uScene: { value: null },
      uDepth: { value: null },
      uShadow: { value: null },
      uSize: { value: new THREE.Vector2() },
      uLens: { value: new THREE.Vector2() },
      uNear: { value: 0.1 },
      uFar: { value: 1000 },
      uCave: sharedUniforms.cave,
    };
    const material = (fragmentShader, defines = {}) =>
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        defines,
        vertexShader: FULL_SCREEN,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      });
    this.shadowMaterial = material(CORNER_SHADOW, { SAMPLES: 10 });
    this.finishMaterial = material(FINISH);
    this.simple = false;
  }
  // The simple picture skips corner shadows and edge smoothing, for slower computers.
  setSimple(simple) {
    if (simple === this.simple) return;
    this.simple = simple;
    this.size.set(0, 0); // makes new drawing surfaces on the next frame
  }
  // Makes drawing surfaces that match the screen, and again whenever its size changes.
  resize(width, height) {
    this.sceneTarget?.dispose();
    this.shadowTarget?.dispose();
    this.size.set(width, height);
    this.sceneTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: this.simple ? 0 : 4,
      depthTexture: new THREE.DepthTexture(width, height, THREE.FloatType),
    });
    this.shadowTarget = new THREE.WebGLRenderTarget(
      Math.ceil(width / 2),
      Math.ceil(height / 2),
      { depthBuffer: false },
    );
    this.renderer.setRenderTarget(this.shadowTarget);
    this.renderer.setClearColor(0xffffff, 1);
    this.renderer.clear();
  }
  // Gets everything ready behind the loading screen, hidden things too. Otherwise the game
  // stops for a moment the first time a cave, a flame or a cloud comes into view.
  async warmUp(scene, camera) {
    const { renderer } = this,
      before = [];
    this.fit();
    renderer.setRenderTarget(this.sceneTarget);
    await renderer.compileAsync(scene, camera);
    scene.traverse((object) => {
      before.push([object, object.visible, object.frustumCulled]);
      object.visible = true;
      object.frustumCulled = false;
    });
    renderer.shadowMap.needsUpdate = true;
    this.draw(scene, camera);
    for (const [object, visible, frustumCulled] of before)
      Object.assign(object, { visible, frustumCulled });
  }
  fit() {
    const size = this.renderer.getDrawingBufferSize(this.uniforms.uSize.value);
    if (!size.equals(this.size)) this.resize(size.x, size.y);
  }
  fill(material, target) {
    this.screen.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }
  draw(scene, camera) {
    const { renderer, uniforms } = this;
    this.fit();
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(scene, camera);
    uniforms.uScene.value = this.sceneTarget.texture;
    uniforms.uDepth.value = this.sceneTarget.depthTexture;
    uniforms.uNear.value = camera.near;
    uniforms.uFar.value = camera.far;
    uniforms.uLens.value.set(
      1 / camera.projectionMatrix.elements[0],
      1 / camera.projectionMatrix.elements[5],
    );
    uniforms.uShadow.value = null;
    if (!this.simple) this.fill(this.shadowMaterial, this.shadowTarget);
    uniforms.uShadow.value = this.shadowTarget.texture;
    this.fill(this.finishMaterial, null);
  }
}
