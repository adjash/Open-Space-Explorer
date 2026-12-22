// Sky, ocean planet, clouds, plants and the smoke/debris particles.
import * as THREE from "three";
import {
  V3,
  G,
  INK,
  toonMat,
  inkMat,
  INKM,
  TOON,
  ball,
  addSmoothN,
  rng,
  noiseU,
} from "./toon.js";
import { N, HALF, NOISE_GLSL, SITES } from "./terrain.js";
import { scenery } from "./models.js";

export const SUN = new V3(0.55, 0.72, 0.42).normalize();

export class Sky {
  constructor(scene, terrain) {
    const R = (this.R = terrain.planet.radius);
    this.scene = scene;
    this.u = {
      uAlt: { value: 0 },
      uUp: { value: new V3(0, 1, 0) },
      uSun: { value: SUN },
      uTime: G.time,
      uMap: { value: terrain.map },
      uC: { value: new V3(0, -R, 0) },
      uCave: G.cave,
    };
    noiseU(this.u);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
        uniforms: this.u,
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
    const pos = [],
      ind = [],
      RN = 110,
      SN = 128;
    for (let i = 0; i <= RN; i++) {
      const s =
          i < 30
            ? i * 5
            : 150 * Math.pow((Math.PI * R) / 150, (i - 29) / (RN - 29)),
        th = Math.min(Math.PI, s / R);
      for (let j = 0; j <= SN; j++) {
        const a = (j / SN) * 6.28318;
        pos.push(
          Math.sin(th) * Math.cos(a) * R,
          -2 * R * Math.sin(th / 2) ** 2,
          Math.sin(th) * Math.sin(a) * R,
        );
      }
    }
    for (let i = 0; i < RN; i++)
      for (let j = 0; j < SN; j++) {
        const a = i * (SN + 1) + j,
          b = a + SN + 1;
        ind.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ind);
    this.sea = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader:
          "varying vec3 vP; varying float vDist; void main(){ vP = position; vec4 m = modelViewMatrix*vec4(position,1.); vDist = length(m.xyz); gl_Position = projectionMatrix*m; }",
        fragmentShader: `varying vec3 vP; varying float vDist; uniform sampler2D uMap; uniform float uTime, uAlt, uCave; uniform vec3 uC, uSun;\n${NOISE_GLSL}
        float fb(vec3 p){ return n3(p)+.5*n3(p*2.1)+.25*n3(p*4.3)+.12*n3(p*8.7); }
        void main(){ vec3 dir = normalize(vP-uC); float far = smoothstep(250., 1400., vDist);
          vec2 uv = (vP.xz+${HALF.toFixed(1)}+.5)/${(N + 1).toFixed(1)}; float h = -7.; bool isl = uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.; if(isl) h = texture2D(uMap,uv).r; if(h>.5) discard;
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
      new THREE.SphereGeometry(R * 1.06, 96, 64),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: this.u,
        vertexShader:
          "varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }",
        fragmentShader: `varying vec3 vW; uniform vec3 uC; uniform float uAlt; void main(){ vec3 d = normalize(vW-cameraPosition), o = uC-cameraPosition; float t = dot(o,d), m = length(o-d*t); float a = 1.-clamp((m-${R.toFixed(1)})/${(R * 0.058).toFixed(1)},0.,1.); a = a*a*.65+.2*step(.62,a)+.12*step(.35,a); gl_FragColor = vec4(vec3(.32,.72,1.)*a*smoothstep(1800.,5000.,uAlt)*step(0.,t),1.); }`,
      }),
    );
    this.halo.position.y = -R;
    scene.add(this.halo);
  }
  update(cam) {
    const u = this.u,
      p = cam.position;
    u.uUp.value.set(p.x, p.y + this.R, p.z);
    const r = u.uUp.value.length();
    u.uUp.value.divideScalar(r);
    u.uAlt.value = Math.max(0, r - this.R);
    this.halo.visible = u.uAlt.value > 1500;
  }
}

export class Scenery {
  constructor(scene, terrain) {
    this.t = terrain;
    this.kinds = {};
    const r = rng(99),
      H = (x, z) => terrain.height(x, z),
      up = new V3(0, 1, 0),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      q2 = new THREE.Quaternion(),
      s = new V3(),
      n = new V3();
    // near plants use the detailed model, distant ones a lighter model, and small ones stop being drawn
    const put = (name, count, ok, smin, smax, ink, lean, near, max) => {
      const items = [];
      for (let i = 0; items.length < count && i < count * 40; i++) {
        const x = (r() * 2 - 1) * 88,
          z = (r() * 2 - 1) * 88,
          h = H(x, z);
        if (
          h <= 0.9 ||
          Math.hypot(x - SITES.forge.x, z - SITES.forge.z) < 5.6 ||
          Math.hypot(x - SITES.shop.x, z - SITES.shop.z) < 6.2 ||
          Math.hypot(x - SITES.pad.x, z - SITES.pad.z) < 6.2 ||
          !ok(x, z, h) ||
          terrain.path[terrain.hi(Math.round(x), Math.round(z))] > 0.15
        )
          continue;
        const o = [x, h, z];
        terrain.normal(x, h, z, n);
        q.setFromUnitVectors(up, n.lerp(up, 1 - lean).normalize());
        q2.setFromAxisAngle(up, r() * 6.28);
        o.m = new THREE.Matrix4().compose(
          new V3(x, h - 0.06, z),
          q.multiply(q2),
          s.setScalar(smin + r() * (smax - smin)),
        );
        items.push(o);
      }
      const lods = [1, 0.5].slice(0, near ? 2 : 1).map((d) => {
        const geo = scenery[name](d),
          m = new THREE.InstancedMesh(geo, TOON, items.length);
        m.castShadow = name !== "tuft" && name !== "flower";
        m.receiveShadow = true;
        m.frustumCulled = false;
        scene.add(m);
        let o = null;
        if (ink) {
          o = new THREE.InstancedMesh(geo, INKM, items.length);
          o.instanceMatrix = m.instanceMatrix;
          o.frustumCulled = false;
          scene.add(o);
        }
        return [m, o];
      });
      this.kinds[name] = { lods, items, near, max };
    };
    const town = (x, z, a, b) =>
        Math.hypot(x, z + 3) > a && Math.hypot(x - 3, z - 32) > b,
      forest = (x, z) => terrain.noise.fbm2(x / 24 + 50, z / 24, 2);
    const slope = (x, z) => terrain.normal(x, H(x, z), z, n).y;
    put(
      "tree",
      150,
      (x, z, h) =>
        h > 2.6 &&
        h < 13 &&
        town(x, z, 22, 20) &&
        forest(x, z) > 0.02 &&
        slope(x, z) > 0.8,
      0.85,
      1.5,
      true,
      0,
      26,
      999,
    );
    put(
      "pine",
      90,
      (x, z, h) => h > 8 && h < 17 && town(x, z, 24, 21) && slope(x, z) > 0.7,
      0.9,
      1.7,
      true,
      0,
      26,
      999,
    );
    put(
      "palm",
      46,
      (x, z, h) => h > 1.1 && h < 2.1 && town(x, z, 24, 13),
      0.9,
      1.35,
      true,
      0,
      26,
      999,
    );
    put(
      "bush",
      110,
      (x, z, h) => h > 2.4 && h < 13 && town(x, z, 18, 11),
      0.7,
      1.3,
      true,
      0.6,
      20,
      999,
    );
    put(
      "rock",
      80,
      (x, z, h) => town(x, z, 20, 12),
      0.5,
      1.5,
      true,
      0.7,
      22,
      999,
    );
    put(
      "flower",
      420,
      (x, z, h) => h > 2.4 && h < 12,
      0.8,
      1.4,
      false,
      0.8,
      0,
      36,
    );
    put(
      "tuft",
      5200,
      (x, z, h) => h > 2.3 && h < 13.5,
      0.8,
      1.7,
      false,
      0.9,
      0,
      42,
    );

    const cg = scenery.cloud(0.65),
      cm = toonMat({
        vertexColors: true,
        emissive: 0xbfe3ff,
        emissiveIntensity: 0.42,
        fog: false,
      }),
      n2 = 100;
    this.cloud = new THREE.InstancedMesh(cg, cm, n2);
    const co = new THREE.InstancedMesh(cg, inkMat(2, 0x7fb8ea), n2);
    co.instanceMatrix = this.cloud.instanceMatrix;
    this.cloud.frustumCulled = co.frustumCulled = false;
    this.clouds = [];
    for (let i = 0; i < n2; i++) {
      const hi = i > 34,
        a = r() * 6.28,
        d = hi ? 60 + r() * 900 : 70 + r() * 260;
      this.clouds.push({
        a,
        d,
        y: hi ? 260 + r() * 900 : 62 + r() * 90,
        s: hi ? 16 + r() * 34 : 7 + r() * 10,
        v: (0.6 + r()) / d,
      });
    }
    scene.add(this.cloud, co);
    this.M = M;
  }
  update(dt) {
    const q = new THREE.Quaternion(),
      s = new V3(),
      p = new V3(),
      e = new THREE.Euler();
    this.clouds.forEach((c, i) => {
      c.a += c.v * dt;
      this.cloud.setMatrixAt(
        i,
        this.M.compose(
          p.set(Math.cos(c.a) * c.d, c.y, Math.sin(c.a) * c.d),
          q.setFromEuler(e.set(0, -c.a + i, 0)),
          s.set(c.s, c.s * 0.8, c.s),
        ),
      );
    });
    this.cloud.instanceMatrix.needsUpdate = true;
  }
  // choose what to draw from where the camera is
  place(p, force) {
    if (!force && this.at && this.at.distanceTo(p) < 3) return;
    (this.at ??= new V3()).copy(p);
    const high = p.y > 60;
    for (const k in this.kinds) {
      const { lods, items, near, max } = this.kinds[k],
        c = [0, 0];
      if (!(high && max < 100))
        for (const o of items) {
          if (!o) continue;
          const d = Math.hypot(o[0] - p.x, o[1] - p.y, o[2] - p.z);
          if (d > max) continue;
          const l = near && d > near ? 1 : 0;
          lods[l][0].setMatrixAt(c[l]++, o.m);
        }
      lods.forEach(([m, o], i) => {
        m.count = c[i];
        if (o) o.count = c[i];
        m.instanceMatrix.needsUpdate = true;
      });
    }
  }
  dug(p, r) {
    // plants pop off when the ground under them goes
    let n = 0,
      any = false;
    for (const k in this.kinds) {
      const { items } = this.kinds[k];
      for (let i = 0; i < items.length; i++) {
        const o = items[i];
        if (
          !o ||
          Math.hypot(o[0] - p.x, o[2] - p.z) > r ||
          Math.abs(o[1] - p.y) > r + 0.6
        )
          continue;
        if (this.t.density(o[0], o[1] - 0.45, o[2]) > 0) continue;
        items[i] = null;
        any = true;
        if (k !== "tuft") n++;
      }
    }
    if (any && this.at) this.place(this.at.clone(), true);
    return n;
  }
  chop(o, d, reach) {
    // knock down the tree in front of you
    for (const k of ["tree", "pine", "palm"]) {
      const { items } = this.kinds[k];
      for (let i = 0; i < items.length; i++) {
        const a = items[i];
        if (!a) continue;
        const x = a[0] - o.x,
          z = a[2] - o.z,
          l = Math.hypot(d.x, d.z),
          t = (x * d.x + z * d.z) / (l * l || 1),
          y = o.y + d.y * t;
        if (
          l < 0.2 ||
          t < 0 ||
          t > reach ||
          Math.hypot(x - d.x * t, z - d.z * t) > 0.45 ||
          y < a[1] - 0.4 ||
          y > a[1] + 2.4
        )
          continue;
        a[3] = (a[3] || 0) + 1;
        if (a[3] < 3) return { p: new V3(a[0], y, a[2]) };
        items[i] = null;
        this.place(this.at.clone(), true);
        return { p: new V3(a[0], a[1] + 2.2, a[2]), down: true };
      }
    }
    return null;
  }
  solid(p, rad, push) {
    for (const k of ["tree", "pine", "palm"])
      for (const o of this.kinds[k].items)
        if (
          o &&
          Math.abs(o[0] - p.x) < 1 &&
          Math.abs(o[2] - p.z) < 1 &&
          p.y > o[1] - 0.4 &&
          p.y < o[1] + 3
        )
          push(o[0], o[2], 0.32 + rad);
  }
}

// Round cartoon puffs: smoke, dust, chips, sparks and flying ore.
export class Puffs {
  constructor(scene, n = 420) {
    const g = addSmoothN(new THREE.SphereGeometry(1, 12, 8));
    this.n = n;
    this.p = [];
    this.free = 0;
    this.m = new THREE.InstancedMesh(
      g,
      toonMat({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.12 }),
      n,
    );
    this.m.setColorAt(0, new THREE.Color(1, 1, 1));
    this.o = new THREE.InstancedMesh(g, inkMat(1.8), n);
    this.o.instanceMatrix = this.m.instanceMatrix;
    this.m.frustumCulled = this.o.frustumCulled = false;
    scene.add(this.m, this.o);
    this.M = new THREE.Matrix4();
    this.C = new THREE.Color();
  }
  add(p, v, size, life, color, o = {}) {
    if (this.p.length >= this.n) this.p.shift();
    this.p.push({
      p: p.clone(),
      v: v.clone(),
      size,
      life,
      t: 0,
      c: color,
      g: 0,
      drag: 1.5,
      grow: 1,
      ...o,
    });
  }
  burst(p, n, color, sp, size, life, o = {}) {
    for (let i = 0; i < n; i++) {
      const v = new V3(
        Math.random() - 0.5,
        Math.random() - 0.3,
        Math.random() - 0.5,
      )
        .normalize()
        .multiplyScalar(sp * (0.5 + Math.random()));
      this.add(
        p,
        v,
        size * (0.6 + Math.random() * 0.8),
        life * (0.7 + Math.random() * 0.6),
        Array.isArray(color) ? color[i % color.length] : color,
        o,
      );
    }
  }
  update(dt, home) {
    let k = 0;
    const I = this.p;
    for (let i = 0; i < I.length; i++) {
      const a = I[i];
      a.t += dt;
      let dead = a.t >= a.life;
      if (a.home && a.t > 0.25) {
        const d = home.clone().sub(a.p),
          l = d.length();
        a.v.lerp(d.multiplyScalar(16 / Math.max(l, 0.3)), Math.min(1, dt * 9));
        dead = l < 0.7 || a.t > 2.5;
        if (dead) a.home();
      }
      a.v.y -= a.g * dt;
      a.v.multiplyScalar(Math.exp(-a.drag * dt));
      a.p.addScaledVector(a.v, dt);
      if (!dead) I[k++] = a;
    }
    I.length = k;
    for (let i = 0; i < k; i++) {
      const a = I[i],
        t = a.t / a.life,
        s =
          a.size *
          (a.home
            ? 1
            : Math.min(1, t * 6 + 0.3) *
              (1 + a.grow * t) *
              Math.sqrt(Math.max(0, 1 - t ** 3)));
      this.M.makeScale(s, s, s).setPosition(a.p);
      this.m.setMatrixAt(i, this.M);
      this.m.setColorAt(i, this.C.set(a.c));
    }
    this.m.count = this.o.count = k;
    this.m.instanceMatrix.needsUpdate = true;
    if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
}
