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
  ball,
  addSmoothNormals,
  seededRandom,
  addNoiseUniforms,
} from "./toon.js";
import { WORLD_SIZE, HALF_WORLD, NOISE_GLSL, SITES } from "./terrain.js";
import { scenery } from "./models.js";

export const SUN = new Vector3(0.55, 0.72, 0.42).normalize();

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
        fragmentShader: `varying vec3 vD; uniform float uAlt, uTime, uCave; uniform vec3 uUp, uSun;\n${NOISE_GLSL}
        void main(){ vec3 d = normalize(vD); float sp = smoothstep(1800., 5600., uAlt), h = dot(d, uUp) + sp * .35;
        vec3 day = mix(vec3(.62,.90,1.), vec3(.16,.55,.95), smoothstep(-.02, .55, h)); day = mix(day, vec3(.07,.30,.78), smoothstep(400., 3500., uAlt) * smoothstep(-.1, .5, h));
        vec3 nt = mix(vec3(.075,.045,.19), vec3(.03,.018,.10), smoothstep(-.2,.9,h)); float neb = smoothstep(.02,.3, n3(d*2.2)+.5*n3(d*5.)); nt += vec3(.16,.05,.26)*neb*.55 + vec3(.0,.10,.16)*smoothstep(.05,.3,n3(d*3.+9.))*.5;
        vec3 c = mix(day, vec3(.13,.13,.46), smoothstep(0., .5, sp)); c = mix(c, nt, smoothstep(.3, .95, sp));
        if (sp > .01) { vec3 s = cells(d*26.); float st = step(s.z,.42) * (1.-smoothstep(.05+.16*s.z,.065+.18*s.z,s.x)); vec3 s2 = cells(d*80.+4.); st += step(s2.z,.32)*(1.-smoothstep(.09,.13,s2.x))*.8; c += vec3(1.,.96,.85)*st*sp*(.75+.25*sin(uTime*2.+s.z*90.)); }
        float a = acos(clamp(dot(d,uSun),-1.,1.)); c = mix(c, vec3(1.,.95,.62), (1.-sp*.7)*.35*smoothstep(.17,.165,a)); c = mix(c, vec3(1.,.87,.3), smoothstep(.092,.088,a)); c = mix(c, vec3(1.,.97,.75), smoothstep(.076,.072,a));
        vec3 md = normalize(vec3(-.62,.5,-.6)); float m = acos(clamp(dot(d,md),-1.,1.)); vec3 q = d*20.; float cr = m < .1 ? 1.-smoothstep(.3,.33,pebbles(q+3.).r) : 0.;
        vec3 mc = mix(vec3(.97,.93,.80), vec3(.80,.74,.62), cr); mc *= dot(normalize(d-md*cos(m)+vec3(1e-5)), normalize(uSun-md*dot(uSun,md)))*m > .018 ? 1.04 : .9;
        c = mix(c, vec3(.17,.12,.25), smoothstep(.0935,.0925,m)*sp); c = mix(c, mix(mix(c,mc,.55), mc, sp), smoothstep(.0905,.0895,m));
        c = mix(c, vec3(.05,.03,.09), uCave * .9);
        gl_FragColor = vec4(c,1.); }`,
      }),
    ); // colours are written straight to the screen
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
        fragmentShader: `varying vec3 vP; varying float vDist; uniform sampler2D uMap; uniform float uTime, uAlt, uCave; uniform vec3 uC, uSun;\n${NOISE_GLSL}
        float fb(vec3 p){ return n3(p)+.5*n3(p*2.1)+.25*n3(p*4.3)+.12*n3(p*8.7); }
        void main(){ vec3 dir = normalize(vP-uC); float far = smoothstep(250., 1400., vDist);
          vec2 uv = (vP.xz+${HALF_WORLD.toFixed(1)}+.5)/${(WORLD_SIZE + 1).toFixed(1)}; float h = -7.; bool isl = uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.; if(isl) h = texture2D(uMap,uv).r; if(h>.5) discard;
          float w = n3(vec3(vP.xz*.10,uTime*.12)), w2 = n3(vec3(vP.xz*.33+uTime*.1,uTime*.25));
          vec3 deep = vec3(.07,.44,.80), mid = vec3(.10,.60,.88), sh = vec3(.22,.83,.86);
          vec3 c = mix(deep, mid, smoothstep(-5.6,-5.4,h+w*2.)*.6); c = mix(c, sh, smoothstep(-2.7,-2.5,h+w*1.4)); c = mix(c, vec3(.48,.95,.88), smoothstep(-1.1,-1.,h+w2*.5));
          if (far < 1.) { float line = 1.-smoothstep(.05,.1,pebbles(vec3(vP.xz*.16+w*.8, uTime*.18)).b); c = mix(c, c*1.17+.03, line*(1.-far)*.75); }
          float f1 = h + .16*sin(uTime*1.1+w*6.) + w2*.3; c = mix(c, vec3(1.), smoothstep(-.42,-.36,f1)); float f2 = h+.95+.22*sin(uTime*.9+w*8.)+w2*.55; c = mix(c, vec3(1.), .75*smoothstep(.1,.06,abs(f2))*step(-1.6,h));
          // painted continents, only far from the island
          if (vDist > 500.) { float ang = acos(clamp(dir.y,-1.,1.)), away = smoothstep(.16,.30,ang), ld = fb(dir*3.1+11.) - (1.-away)*1.2 - .05;
          vec3 land = mix(vec3(.36,.75,.22), vec3(.24,.62,.22), step(.0,n3(dir*13.))); land = mix(land, vec3(.95,.80,.46), step(ld,.035)); land = mix(land, vec3(.62,.60,.74), step(.34,ld)); land = mix(land, vec3(1.), step(.92,abs(dir.y+.12*n3(dir*9.)))*step(ang,9.)*away);
          c = mix(c, mix(deep,sh,.55), smoothstep(-.09,-.08,ld)); c = mix(c, vec3(.13,.12,.28), smoothstep(-.012,-.004,ld)*.8); c = mix(c, land, smoothstep(.0,.006,ld));
          float cl = fb(dir*4.6+vec3(uTime*.004,3.,0.))+.25*n3(dir*21.); float ca = smoothstep(700.,2600.,vDist)*smoothstep(500.,2200.,uAlt); c = mix(c, c*.72, smoothstep(.2,.21,fb((dir+uSun*.012)*4.6+vec3(uTime*.004,3.,0.))+.25*n3(dir*21.))*ca*.7); c = mix(c, vec3(1.), smoothstep(.21,.22,cl)*ca); }
          float sun = dot(dir,uSun); float sp = smoothstep(1500.,5000.,uAlt); c *= mix(1., mix(.32, 1., smoothstep(-.08,-.04,sun)*.55+smoothstep(.22,.26,sun)*.45), sp);
          vec3 V = normalize(cameraPosition-vP); float rim = pow(1.-max(dot(V,dir),0.),3.); c = mix(c, vec3(.55,.88,1.), rim*.75*sp);
          float hz = 1.-exp(-pow(vDist/(260.+uAlt*2.6),2.)*.8); c = mix(c, vec3(.62,.90,1.), hz*(1.-sp));
          gl_FragColor = vec4(c,1.); }`,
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

export class Scenery {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.kinds = {};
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
        items.push(item);
      }
      const lods = [1, 0.5].slice(0, detailRange ? 2 : 1).map((detail) => {
        const geometry = scenery[name](detail),
          mesh = new THREE.InstancedMesh(geometry, TOON_MATERIAL, items.length);
        mesh.castShadow = name !== "tuft" && name !== "flower";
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
      this.kinds[name] = { lods, items, detailRange, drawRange };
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
      true,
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
      true,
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
      true,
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

    const cloudGeometry = scenery.cloud(0.65),
      cloudMaterial = toonMaterial({
        vertexColors: true,
        emissive: 0xbfe3ff,
        emissiveIntensity: 0.42,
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
      inkMaterial(2, 0x7fb8ea),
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
    scene.add(this.cloud, cloudOutline);
    this.matrix = matrix;
  }
  update(dt) {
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
      const { lods, items, detailRange, drawRange } = this.kinds[kind],
        counts = [0, 0];
      if (!(high && drawRange < 100))
        for (const item of items) {
          if (!item) continue;
          const distance = Math.hypot(
            item[0] - viewer.x,
            item[1] - viewer.y,
            item[2] - viewer.z,
          );
          if (distance > drawRange) continue;
          const level = detailRange && distance > detailRange ? 1 : 0;
          lods[level][0].setMatrixAt(counts[level]++, item.matrix);
        }
      lods.forEach(([mesh, outline], level) => {
        mesh.count = counts[level];
        if (outline) outline.count = counts[level];
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
  }
  dug(point, radius) {
    // plants pop off when the ground under them goes
    let uprooted = 0,
      any = false;
    for (const kind in this.kinds) {
      const { items } = this.kinds[kind];
      for (let i = 0; i < items.length; i++) {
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
        if (kind !== "tuft") uprooted++;
      }
    }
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
        this.place(this.at.clone(), true);
        return {
          point: new Vector3(item[0], item[1] + 2.2, item[2]),
          down: true,
        };
      }
    }
    return null;
  }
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

// Round cartoon puffs: smoke, dust, chips, sparks and flying ore.
export class Puffs {
  constructor(scene, limit = 420) {
    const geometry = addSmoothNormals(new THREE.SphereGeometry(1, 12, 8));
    this.limit = limit;
    this.particles = [];
    this.free = 0;
    this.mesh = new THREE.InstancedMesh(
      geometry,
      toonMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.12,
      }),
      limit,
    );
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.outline = new THREE.InstancedMesh(geometry, inkMaterial(1.8), limit);
    this.outline.instanceMatrix = this.mesh.instanceMatrix;
    this.mesh.frustumCulled = this.outline.frustumCulled = false;
    scene.add(this.mesh, this.outline);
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
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, this.color.set(particle.color));
    }
    this.mesh.count = this.outline.count = alive;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
