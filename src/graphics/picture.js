// Finishing touches on every frame: ink lines, soft corner shadows, pencil shading and colour grading.
import * as THREE from "three";
import { sharedUniforms } from "./materials.js";

import "./shaders.js";
import fullScreen from "./shaders/full-screen.vert.glsl?raw";
import cornerShadow from "./shaders/corner-shadow.frag.glsl?raw";
import finish from "./shaders/finish.frag.glsl?raw";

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
        vertexShader: fullScreen,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      });
    this.shadowMaterial = material(cornerShadow, { SAMPLES: 10 });
    this.finishMaterial = material(finish);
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
