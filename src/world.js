// Sky, ocean planet, clouds, plants and the smoke/debris particles.
import * as THREE from "three";
import {
  Vector3,
  sharedUniforms,
  INK,
  toonMaterial,
  inkMaterial,
  INK_MATERIAL,
  TOON_MATERIAL,
  boulder,
  addSmoothNormals,
  seededRandom,
  addNoiseUniforms,
} from "./toon.js";
import { LEAF_TEXTURE } from "./surfaces.js";
import { WORLD_SIZE, HALF_WORLD, NOISE_GLSL, SITES } from "./terrain.js";
import { scenery, rockLumps } from "./models.js";
import { Lump, SolidModel } from "./solid.js";

export const SUN = new Vector3(-0.62, 0.5, 0.6).normalize();

const TO_LINEAR =
  "vec3 toLinear(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }";

export class Sky {
  constructor(scene, terrain) {
    const radius = (this.radius = terrain.planet.radius);
    this.scene = scene;
    this.uniforms = {
      uAlt: { value: 0 },
      uUp: { value: new Vector3(0, 1, 0) },
      uSun: { value: SUN },
      uTime: sharedUniforms.time,
      uMap: { value: terrain.map },
      uC: { value: new Vector3(0, -radius, 0) },
      uCave: sharedUniforms.cave,
    };
    addNoiseUniforms(this.uniforms);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
        uniforms: this.uniforms,
        vertexShader:
          "varying vec3 vD; void main(){ vD = position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); q.z = 0.; gl_Position = q; }",
        fragmentShader: `varying vec3 vD; uniform float uAlt, uTime, uCave; uniform vec3 uUp, uSun;\n${NOISE_GLSL}\n${TO_LINEAR}
        float billow(vec3 p){ float total = 0., strength = .5; for(int i=0;i<5;i++){ total += strength*(n3(p+uTime*.004)+.5); p = p*2.03+7.3; strength *= .5; } return total; }
        // inked clouds: sunlit tops, grey undersides with pencil strokes
        vec3 clouds(vec3 d, vec3 sky, float amount){ if(amount < .01) return sky;
          vec3 p = vec3(d.x*2.6, d.y*7.5, d.z*2.6)/max(length(d.xz), .35)*vec3(1., .75, 1.) + 3.; p += .35*(billow(p*2.)-.5);
          float thick = billow(p), toSun = billow(p + uSun*vec3(.14,.34,.14));
          float cover = smoothstep(.51, .60, thick*(.84+.36*smoothstep(0.,.22,d.y)*smoothstep(.95,.35,d.y))), lit = clamp((thick-toSun)*4.2+.55, 0., 1.);
          vec3 c = mix(vec3(.46,.51,.56), vec3(.86,.76,.62), smoothstep(.2,.5,lit)); c = mix(c, vec3(1.,.95,.84), smoothstep(.52,.72,lit));
          float edge = smoothstep(.08,.45,cover)*(1.-smoothstep(.45,.95,cover)), stroke = smoothstep(.38,.5,abs(fract((d.x+d.y*1.4)*46.+n3(d*30.)*.5)-.5))*smoothstep(.42,.2,lit)*cover;
          c = mix(sky, c, cover); c = mix(c, vec3(.13,.15,.20), edge*.25); c = mix(c, vec3(.2,.25,.32), stroke*.2); return mix(sky, c, amount); }
        void main(){ vec3 d = normalize(vD); float sp = smoothstep(1800., 5600., uAlt), h = dot(d, uUp) + sp * .35;
        vec3 day = mix(vec3(.90,.80,.63), vec3(.44,.68,.72), smoothstep(-.02, .24, h)); day = mix(day, vec3(.11,.35,.50), smoothstep(.18, .75, h)); day = mix(day, mix(vec3(.66,.78,.80), vec3(.11,.35,.52), smoothstep(-.05, .5, h)), smoothstep(150., 900., uAlt)); day = mix(day, vec3(.05,.20,.42), smoothstep(400., 3500., uAlt) * smoothstep(-.1, .5, h));
        day = clouds(d, day, (1. - smoothstep(300., 1500., uAlt)) * smoothstep(.02, .12, d.y));
        vec3 nt = mix(vec3(.075,.045,.19), vec3(.03,.018,.10), smoothstep(-.2,.9,h)); float neb = smoothstep(.02,.3, n3(d*2.2)+.5*n3(d*5.)); nt += vec3(.16,.05,.26)*neb*.55 + vec3(.0,.10,.16)*smoothstep(.05,.3,n3(d*3.+9.))*.5;
        vec3 c = mix(day, vec3(.13,.13,.46), smoothstep(0., .5, sp)); c = mix(c, nt, smoothstep(.3, .95, sp));
        if (sp > .01) { vec3 s = cells(d*26.); float st = step(s.z,.42) * (1.-smoothstep(.05+.16*s.z,.065+.18*s.z,s.x)); vec3 s2 = cells(d*80.+4.); st += step(s2.z,.32)*(1.-smoothstep(.09,.13,s2.x))*.8; c += vec3(1.,.96,.85)*st*sp*(.75+.25*sin(uTime*2.+s.z*90.)); }
        float a = acos(clamp(dot(d,uSun),-1.,1.)); c = mix(c, vec3(1.,.95,.62), (1.-sp*.7)*.35*smoothstep(.17,.165,a)); c = mix(c, vec3(1.,.87,.3), smoothstep(.092,.088,a)); c = mix(c, vec3(1.,.97,.75), smoothstep(.076,.072,a));
        vec3 md = normalize(vec3(-.62,.5,-.6)); float m = acos(clamp(dot(d,md),-1.,1.)); vec3 q = d*20.; float cr = m < .1 ? 1.-smoothstep(.3,.33,pebbles(q+3.).r) : 0.;
        vec3 mc = mix(vec3(.97,.93,.80), vec3(.80,.74,.62), cr); mc *= dot(normalize(d-md*cos(m)+vec3(1e-5)), normalize(uSun-md*dot(uSun,md)))*m > .018 ? 1.04 : .9;
        c = mix(c, vec3(.17,.12,.25), smoothstep(.0935,.0925,m)*sp); c = mix(c, mix(mix(c,mc,.55), mc, sp), smoothstep(.0905,.0895,m));
        c = mix(c, vec3(.05,.04,.03), uCave * .9);
        gl_FragColor = vec4(toLinear(c),1.); }`,
      }),
    ); // colours are written as they look on screen, then converted
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    // One ocean mesh for the whole planet: tight rings near the island, wide ones far away.
    const positions = [],
      indices = [],
      ringCount = 110,
      segmentCount = 128;
    for (let ring = 0; ring <= ringCount; ring++) {
      const distance =
          ring < 30
            ? ring * 5
            : 150 *
              Math.pow(
                (Math.PI * radius) / 150,
                (ring - 29) / (ringCount - 29),
              ),
        angleDown = Math.min(Math.PI, distance / radius);
      for (let segment = 0; segment <= segmentCount; segment++) {
        const angleAround = (segment / segmentCount) * 6.28318;
        positions.push(
          Math.sin(angleDown) * Math.cos(angleAround) * radius,
          -2 * radius * Math.sin(angleDown / 2) ** 2,
          Math.sin(angleDown) * Math.sin(angleAround) * radius,
        );
      }
    }
    for (let ring = 0; ring < ringCount; ring++)
      for (let segment = 0; segment < segmentCount; segment++) {
        const inner = ring * (segmentCount + 1) + segment,
          outer = inner + segmentCount + 1;
        indices.push(inner, inner + 1, outer, outer, inner + 1, outer + 1);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setIndex(indices);
    this.sea = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader:
          "varying vec3 vP; varying float vDist; void main(){ vP = position; vec4 m = modelViewMatrix*vec4(position,1.); vDist = length(m.xyz); gl_Position = projectionMatrix*m; }",
        fragmentShader: `varying vec3 vP; varying float vDist; uniform sampler2D uMap; uniform float uTime, uAlt, uCave; uniform vec3 uC, uSun;\n${NOISE_GLSL}\n${TO_LINEAR}
        float fb(vec3 p){ return n3(p)+.5*n3(p*2.1)+.25*n3(p*4.3)+.12*n3(p*8.7); }
        void main(){ vec3 dir = normalize(vP-uC); float far = smoothstep(250., 1400., vDist);
          vec2 uv = (vP.xz+${HALF_WORLD.toFixed(1)}+.5)/${(WORLD_SIZE + 1).toFixed(1)}; float h = -7.; bool isl = uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.; if(isl) h = texture2D(uMap,uv).r; if(h>.5) discard;
          float w = n3(vec3(vP.xz*.10,uTime*.12)), w2 = n3(vec3(vP.xz*.33+uTime*.1,uTime*.25));
          vec3 deep = vec3(.06,.27,.38), mid = vec3(.09,.38,.47), sh = vec3(.25,.60,.60);
          vec3 c = mix(deep, mid, smoothstep(-5.6,-5.4,h+w*2.)*.6); c = mix(c, sh, smoothstep(-2.7,-2.5,h+w*1.4)); c = mix(c, vec3(.52,.76,.68), smoothstep(-1.1,-1.,h+w2*.5));
          if (far < 1.) { float line = 1.-smoothstep(.05,.1,pebbles(vec3(vP.xz*.16+w*.8, uTime*.18)).b); c = mix(c, c*.62, line*(1.-far)*.5); }
          float f1 = h + .16*sin(uTime*1.1+w*6.) + w2*.3; c = mix(c, vec3(.95,.93,.86), smoothstep(-.42,-.36,f1)); float f2 = h+.95+.22*sin(uTime*.9+w*8.)+w2*.55; c = mix(c, vec3(1.), .75*smoothstep(.1,.06,abs(f2))*step(-1.6,h));
          // painted continents, only far from the island
          if (vDist > 500.) { float ang = acos(clamp(dir.y,-1.,1.)), away = smoothstep(.16,.30,ang), ld = fb(dir*3.1+11.) - (1.-away)*1.2 - .05;
          vec3 land = mix(vec3(.36,.75,.22), vec3(.24,.62,.22), step(.0,n3(dir*13.))); land = mix(land, vec3(.95,.80,.46), step(ld,.035)); land = mix(land, vec3(.62,.60,.74), step(.34,ld)); land = mix(land, vec3(1.), step(.92,abs(dir.y+.12*n3(dir*9.)))*step(ang,9.)*away);
          c = mix(c, mix(deep,sh,.55), smoothstep(-.09,-.08,ld)); c = mix(c, vec3(.13,.12,.28), smoothstep(-.012,-.004,ld)*.8); c = mix(c, land, smoothstep(.0,.006,ld));
          float cl = fb(dir*4.6+vec3(uTime*.004,3.,0.))+.25*n3(dir*21.); float ca = smoothstep(700.,2600.,vDist)*smoothstep(500.,2200.,uAlt); c = mix(c, c*.72, smoothstep(.2,.21,fb((dir+uSun*.012)*4.6+vec3(uTime*.004,3.,0.))+.25*n3(dir*21.))*ca*.7); c = mix(c, vec3(1.), smoothstep(.21,.22,cl)*ca); }
          float sun = dot(dir,uSun); float sp = smoothstep(1500.,5000.,uAlt); c *= mix(1., mix(.32, 1., smoothstep(-.08,-.04,sun)*.55+smoothstep(.22,.26,sun)*.45), sp);
          vec3 V = normalize(cameraPosition-vP); float rim = pow(1.-max(dot(V,dir),0.),3.); c = mix(c, vec3(.55,.88,1.), rim*.75*sp);
          float hz = 1.-exp(-pow(vDist/(260.+uAlt*2.6),2.)*.8); c = mix(c, vec3(.80,.78,.67), hz*(1.-sp));
          gl_FragColor = vec4(toLinear(c),1.); }`,
      }),
    );
    this.sea.frustumCulled = false;
    scene.add(this.sea);

    this.halo = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.06, 96, 64),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: this.uniforms,
        vertexShader:
          "varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }",
        fragmentShader: `varying vec3 vW; uniform vec3 uC; uniform float uAlt; void main(){ vec3 d = normalize(vW-cameraPosition), o = uC-cameraPosition; float t = dot(o,d), m = length(o-d*t); float a = 1.-clamp((m-${radius.toFixed(1)})/${(radius * 0.058).toFixed(1)},0.,1.); a = a*a*.65+.2*step(.62,a)+.12*step(.35,a); gl_FragColor = vec4(vec3(.32,.72,1.)*a*smoothstep(1800.,5000.,uAlt)*step(0.,t),1.); }`,
      }),
    );
    this.halo.position.y = -radius;
    scene.add(this.halo);
  }
  update(camera) {
    const uniforms = this.uniforms,
      position = camera.position;
    uniforms.uUp.value.set(position.x, position.y + this.radius, position.z);
    const fromCentre = uniforms.uUp.value.length();
    uniforms.uUp.value.divideScalar(fromCentre);
    uniforms.uAlt.value = Math.max(0, fromCentre - this.radius);
    this.halo.visible = uniforms.uAlt.value > 1500;
  }
}

// Leaves are pictures on flat cards, cut out where the picture is transparent.
const LEAFY_MATERIAL = toonMaterial({
  vertexColors: true,
  map: LEAF_TEXTURE,
  alphaTest: 0.45,
  side: THREE.DoubleSide,
});
LEAFY_MATERIAL.defines = { ...LEAFY_MATERIAL.defines, LEAFY: "" };
const LEAFY_SHADOW = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking,
  map: LEAF_TEXTURE,
  alphaTest: 0.45,
  side: THREE.DoubleSide,
});
const DRY = new THREE.Color(1.5, 1.02, 0.72);

// Plants are grouped into square patches, so only the ground nearby has to be searched.
const PATCH_SIZE = 8;
const patchKey = (column, row) => column * 1000 + row;

function packPlants(items) {
  const patches = new Map();
  items.forEach(([x, , z], index) => {
    const column = Math.floor(x / PATCH_SIZE),
      row = Math.floor(z / PATCH_SIZE),
      key = patchKey(column, row);
    if (!patches.has(key))
      patches.set(key, {
        x: (column + 0.5) * PATCH_SIZE,
        z: (row + 0.5) * PATCH_SIZE,
        members: [],
      });
    patches.get(key).members.push(index);
  });
  // positions and colours of a patch sit next to each other in memory, which is quick to copy
  const matrices = new Float32Array(items.length * 16),
    tints = new Float32Array(items.length * 3);
  let next = 0;
  for (const patch of patches.values()) {
    patch.first = next;
    for (const index of patch.members) {
      items[index].matrix.toArray(matrices, next * 16);
      items[index].slot = next;
      items[index].tint.toArray(tints, next * 3);
      delete items[index].matrix;
      delete items[index].tint;
      next++;
    }
  }
  return { patches, matrices, tints };
}
function* plantsNear(patches, point, radius) {
  const nearest = (value) => Math.floor((value - radius) / PATCH_SIZE),
    furthest = (value) => Math.floor((value + radius) / PATCH_SIZE);
  for (let column = nearest(point.x); column <= furthest(point.x); column++)
    for (let row = nearest(point.z); row <= furthest(point.z); row++)
      yield* patches.get(patchKey(column, row))?.members ?? [];
}
function copyNumbers(from, fromSlot, to, toSlot, size) {
  for (let i = 0; i < size; i++)
    to[toSlot * size + i] = from[fromSlot * size + i];
}

export class Scenery {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.kinds = {};
    this.version = 0; // goes up whenever a plant is removed
    const random = seededRandom(99),
      heightAt = (x, z) => terrain.height(x, z),
      up = new Vector3(0, 1, 0),
      matrix = new THREE.Matrix4(),
      tilt = new THREE.Quaternion(),
      turn = new THREE.Quaternion(),
      scale = new Vector3(),
      normal = new Vector3();
    // near plants use the detailed model, distant ones a lighter model, and small ones stop being drawn
    const plant = (
      name,
      count,
      canGrow,
      minScale,
      maxScale,
      outlined,
      lean,
      detailRange,
      drawRange,
    ) => {
      const items = [];
      for (let i = 0; items.length < count && i < count * 40; i++) {
        const x = (random() * 2 - 1) * 88,
          z = (random() * 2 - 1) * 88,
          height = heightAt(x, z);
        if (
          height <= 0.9 ||
          Math.hypot(x - SITES.forge.x, z - SITES.forge.z) < 5.6 ||
          Math.hypot(x - SITES.shop.x, z - SITES.shop.z) < 6.2 ||
          Math.hypot(x - SITES.pad.x, z - SITES.pad.z) < 6.2 ||
          !canGrow(x, z, height) ||
          terrain.path[terrain.heightIndex(Math.round(x), Math.round(z))] > 0.15
        )
          continue;
        const item = [x, height, z];
        terrain.normal(x, height, z, normal);
        tilt.setFromUnitVectors(up, normal.lerp(up, 1 - lean).normalize());
        turn.setFromAxisAngle(up, random() * 6.28);
        item.matrix = new THREE.Matrix4().compose(
          new Vector3(x, height - 0.06, z),
          tilt.multiply(turn),
          scale.setScalar(minScale + random() * (maxScale - minScale)),
        );
        // every plant is a slightly different shade, and some grass has dried out
        const dry = random();
        item.tint = new THREE.Color().setScalar(0.8 + random() * 0.4);
        if (dry > 0.72) item.tint.multiply(DRY);
        items.push(item);
      }
      const packed = packPlants(items);
      const lods = [1, 0.5].slice(0, detailRange ? 2 : 1).map((detail) => {
        const geometry = scenery[name](detail),
          mesh = new THREE.InstancedMesh(
            geometry,
            geometry.attributes.uv ? LEAFY_MATERIAL : TOON_MATERIAL,
            items.length,
          );
        if (geometry.attributes.uv) mesh.customDepthMaterial = LEAFY_SHADOW;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(
          new Float32Array(items.length * 3),
          3,
        ).setUsage(THREE.DynamicDrawUsage);
        mesh.castShadow = drawRange > 100;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        scene.add(mesh);
        let outline = null;
        if (outlined) {
          outline = new THREE.InstancedMesh(
            geometry,
            INK_MATERIAL,
            items.length,
          );
          outline.instanceMatrix = mesh.instanceMatrix;
          outline.frustumCulled = false;
          scene.add(outline);
        }
        return [mesh, outline];
      });
      this.kinds[name] = { lods, items, detailRange, drawRange, ...packed };
    };
    const awayFromTown = (x, z, townDistance, padDistance) =>
        Math.hypot(x, z + 3) > townDistance &&
        Math.hypot(x - 3, z - 32) > padDistance,
      forest = (x, z) => terrain.noise.layeredNoise(x / 24 + 50, z / 24, 2);
    const slope = (x, z) => terrain.normal(x, heightAt(x, z), z, normal).y;
    plant(
      "tree",
      150,
      (x, z, height) =>
        height > 2.6 &&
        height < 13 &&
        awayFromTown(x, z, 22, 20) &&
        forest(x, z) > 0.02 &&
        slope(x, z) > 0.8,
      0.85,
      1.5,
      false,
      0,
      26,
      999,
    );
    plant(
      "pine",
      90,
      (x, z, height) =>
        height > 8 &&
        height < 17 &&
        awayFromTown(x, z, 24, 21) &&
        slope(x, z) > 0.7,
      0.9,
      1.7,
      false,
      0,
      26,
      999,
    );
    plant(
      "palm",
      46,
      (x, z, height) =>
        height > 1.1 && height < 2.1 && awayFromTown(x, z, 24, 13),
      0.9,
      1.35,
      true,
      0,
      26,
      999,
    );
    plant(
      "bush",
      110,
      (x, z, height) =>
        height > 2.4 && height < 13 && awayFromTown(x, z, 18, 11),
      0.7,
      1.3,
      false,
      0.6,
      20,
      999,
    );
    plant(
      "rock",
      80,
      (x, z, height) => awayFromTown(x, z, 20, 12),
      0.5,
      1.5,
      true,
      0.7,
      22,
      999,
    );
    plant(
      "flower",
      420,
      (x, z, height) => height > 2.4 && height < 12,
      0.8,
      1.4,
      false,
      0.8,
      0,
      36,
    );
    plant(
      "tuft",
      5200,
      (x, z, height) => height > 2.3 && height < 13.5,
      0.8,
      1.7,
      false,
      0.9,
      0,
      42,
    );
    plant(
      "grass",
      24000,
      (x, z, height) => height > 2.3 && height < 13.5,
      0.4,
      1,
      false,
      0.9,
      0,
      30,
    );

    const { items: rocks, matrices } = this.kinds.rock,
      lumps = rockLumps().map(
        ({ geometry, centre }) => new Lump(geometry, centre),
      );
    for (const rock of rocks)
      rock.solid = new SolidModel(
        lumps,
        new THREE.Matrix4().fromArray(matrices, rock.slot * 16),
      );

    const cloudGeometry = scenery.cloud(0.65),
      cloudMaterial = toonMaterial({
        vertexColors: true,
        emissive: 0xc9bda6,
        emissiveIntensity: 0.26,
        fog: false,
      }),
      cloudCount = 100;
    this.cloud = new THREE.InstancedMesh(
      cloudGeometry,
      cloudMaterial,
      cloudCount,
    );
    const cloudOutline = new THREE.InstancedMesh(
      cloudGeometry,
      inkMaterial(1.6, 0x54606c),
      cloudCount,
    );
    cloudOutline.instanceMatrix = this.cloud.instanceMatrix;
    this.cloud.frustumCulled = cloudOutline.frustumCulled = false;
    this.clouds = [];
    for (let i = 0; i < cloudCount; i++) {
      const isHigh = i > 34,
        angle = random() * 6.28,
        distance = isHigh ? 60 + random() * 900 : 70 + random() * 260;
      this.clouds.push({
        angle,
        distance,
        y: isHigh ? 260 + random() * 900 : 62 + random() * 90,
        size: isHigh ? 16 + random() * 34 : 7 + random() * 10,
        speed: (0.6 + random()) / distance,
      });
    }
    this.cloudOutline = cloudOutline;
    scene.add(this.cloud, cloudOutline);
    this.matrix = matrix;
  }
  update(dt, altitude = 0) {
    // from the ground the painted sky has its own clouds
    this.cloud.visible = this.cloudOutline.visible = altitude > 160;
    const rotation = new THREE.Quaternion(),
      scale = new Vector3(),
      position = new Vector3(),
      euler = new THREE.Euler();
    this.clouds.forEach((cloud, i) => {
      cloud.angle += cloud.speed * dt;
      this.cloud.setMatrixAt(
        i,
        this.matrix.compose(
          position.set(
            Math.cos(cloud.angle) * cloud.distance,
            cloud.y,
            Math.sin(cloud.angle) * cloud.distance,
          ),
          rotation.setFromEuler(euler.set(0, -cloud.angle + i, 0)),
          scale.set(cloud.size, cloud.size * 0.8, cloud.size),
        ),
      );
    });
    this.cloud.instanceMatrix.needsUpdate = true;
  }
  // choose what to draw from where the camera is
  place(viewer, force) {
    if (!force && this.at && this.at.distanceTo(viewer) < 3) return;
    (this.at ??= new Vector3()).copy(viewer);
    const high = viewer.y > 60;
    for (const kind in this.kinds) {
      const { lods, items, patches, matrices, tints, detailRange, drawRange } =
          this.kinds[kind],
        counts = [0, 0];
      if (!(high && drawRange < 100))
        for (const patch of patches.values()) {
          if (
            Math.hypot(patch.x - viewer.x, patch.z - viewer.z) >
            drawRange + PATCH_SIZE
          )
            continue;
          for (let i = 0; i < patch.members.length; i++) {
            const item = items[patch.members[i]];
            if (!item) continue;
            const x = item[0] - viewer.x,
              y = item[1] - viewer.y,
              z = item[2] - viewer.z,
              distance = Math.sqrt(x * x + y * y + z * z);
            if (distance > drawRange) continue;
            const level = detailRange && distance > detailRange ? 1 : 0,
              mesh = lods[level][0],
              slot = counts[level]++;
            copyNumbers(
              matrices,
              patch.first + i,
              mesh.instanceMatrix.array,
              slot,
              16,
            );
            copyNumbers(
              tints,
              patch.first + i,
              mesh.instanceColor.array,
              slot,
              3,
            );
          }
        }
      lods.forEach(([mesh, outline], level) => {
        mesh.count = counts[level];
        if (outline) outline.count = counts[level];
        mesh.castShadow = drawRange > 100 && viewer.y < 150;
        if (!mesh.count) return;
        // send only the plants in use to the graphics card, not the whole island's worth
        for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      });
    }
  }
  dug(point, radius) {
    // plants pop off when the ground under them goes
    let uprooted = 0,
      any = false;
    for (const kind in this.kinds) {
      const { items, patches } = this.kinds[kind];
      for (const i of plantsNear(patches, point, radius)) {
        const item = items[i];
        if (
          !item ||
          Math.hypot(item[0] - point.x, item[2] - point.z) > radius ||
          Math.abs(item[1] - point.y) > radius + 0.6
        )
          continue;
        if (this.terrain.density(item[0], item[1] - 0.45, item[2]) > 0)
          continue;
        items[i] = null;
        any = true;
        if (kind !== "tuft" && kind !== "grass") uprooted++;
      }
    }
    if (any) this.version++;
    if (any && this.at) this.place(this.at.clone(), true);
    return uprooted;
  }
  chop(origin, direction, reach) {
    // knock down the tree in front of you
    for (const kind of ["tree", "pine", "palm"]) {
      const { items } = this.kinds[kind];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item) continue;
        const offsetX = item[0] - origin.x,
          offsetZ = item[2] - origin.z,
          flatLength = Math.hypot(direction.x, direction.z),
          distance =
            (offsetX * direction.x + offsetZ * direction.z) /
            (flatLength * flatLength || 1),
          hitHeight = origin.y + direction.y * distance;
        if (
          flatLength < 0.2 ||
          distance < 0 ||
          distance > reach ||
          Math.hypot(
            offsetX - direction.x * distance,
            offsetZ - direction.z * distance,
          ) > 0.45 ||
          hitHeight < item[1] - 0.4 ||
          hitHeight > item[1] + 2.4
        )
          continue;
        item[3] = (item[3] || 0) + 1;
        if (item[3] < 3)
          return { point: new Vector3(item[0], hitHeight, item[2]) };
        items[i] = null;
        this.version++;
        this.place(this.at.clone(), true);
        return {
          point: new Vector3(item[0], item[1] + 2.2, item[2]),
          down: true,
        };
      }
    }
    return null;
  }
  /** Adds the rocks close to a point to a list of solid shapes. */
  rocksNear(point, found) {
    const { items, patches } = this.kinds.rock;
    for (const i of plantsNear(patches, point, 4)) {
      const solid = items[i]?.solid;
      if (solid && solid.position.distanceTo(point) < 4) found.push(solid);
    }
    return found;
  }
  // tree trunks
  solid(point, radius, push) {
    for (const kind of ["tree", "pine", "palm"])
      for (const item of this.kinds[kind].items)
        if (
          item &&
          Math.abs(item[0] - point.x) < 1 &&
          Math.abs(item[2] - point.z) < 1 &&
          point.y > item[1] - 0.4 &&
          point.y < item[1] + 3
        )
          push(item[0], item[2], 0.32 + radius);
  }
}

// Round puffs of smoke and dust, and jagged chips that fall.
export class Puffs {
  constructor(scene, limit = 420) {
    this.limit = limit;
    this.particles = [];
    this.free = 0;
    const material = toonMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.05,
      }),
      outlineMaterial = inkMaterial(1.8);
    const layer = (geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, limit),
        outline = new THREE.InstancedMesh(geometry, outlineMaterial, limit);
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      outline.instanceMatrix = mesh.instanceMatrix;
      mesh.frustumCulled = outline.frustumCulled = false;
      scene.add(mesh, outline);
      return { mesh, outline, count: 0 };
    };
    this.puffs = layer(addSmoothNormals(new THREE.SphereGeometry(1, 12, 8)));
    this.chips = layer(addSmoothNormals(boulder(1.2, seededRandom(3))));
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }
  add(position, velocity, size, life, color, options = {}) {
    if (this.particles.length >= this.limit) this.particles.shift();
    this.particles.push({
      pos: position.clone(),
      vel: velocity.clone(),
      size,
      life,
      age: 0,
      color,
      gravity: 0,
      drag: 1.5,
      grow: 1,
      ...options,
    });
  }
  burst(position, count, color, speed, size, life, options = {}) {
    for (let i = 0; i < count; i++) {
      const velocity = new Vector3(
        Math.random() - 0.5,
        Math.random() - 0.3,
        Math.random() - 0.5,
      )
        .normalize()
        .multiplyScalar(speed * (0.5 + Math.random()));
      this.add(
        position,
        velocity,
        size * (0.6 + Math.random() * 0.8),
        life * (0.7 + Math.random() * 0.6),
        Array.isArray(color) ? color[i % color.length] : color,
        options,
      );
    }
  }
  update(dt, home) {
    let alive = 0;
    const particles = this.particles;
    for (let i = 0; i < particles.length; i++) {
      const particle = particles[i];
      particle.age += dt;
      let dead = particle.age >= particle.life;
      if (particle.home && particle.age > 0.25) {
        const toHome = home.clone().sub(particle.pos),
          distance = toHome.length();
        particle.vel.lerp(
          toHome.multiplyScalar(16 / Math.max(distance, 0.3)),
          Math.min(1, dt * 9),
        );
        dead = distance < 0.7 || particle.age > 2.5;
        if (dead) particle.home();
      }
      particle.vel.y -= particle.gravity * dt;
      particle.vel.multiplyScalar(Math.exp(-particle.drag * dt));
      particle.pos.addScaledVector(particle.vel, dt);
      if (!dead) particles[alive++] = particle;
    }
    particles.length = alive;
    this.puffs.count = this.chips.count = 0;
    for (let i = 0; i < alive; i++) {
      const particle = particles[i],
        progress = particle.age / particle.life,
        size =
          particle.size *
          (particle.home
            ? 1
            : Math.min(1, progress * 6 + 0.3) *
              (1 + particle.grow * progress) *
              Math.sqrt(Math.max(0, 1 - progress ** 3)));
      this.matrix.makeScale(size, size, size).setPosition(particle.pos);
      const layer = particle.gravity || particle.home ? this.chips : this.puffs;
      layer.mesh.setMatrixAt(layer.count, this.matrix);
      layer.mesh.setColorAt(layer.count++, this.color.set(particle.color));
    }
    for (const { mesh, outline, count } of [this.puffs, this.chips]) {
      mesh.count = outline.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
}
