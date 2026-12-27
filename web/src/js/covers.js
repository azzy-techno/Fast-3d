// Live 3D covers for the pages that are about people, places and paper rather than machines.
//   partners   a pipe joint closed by one bolt for every technology partner
//   branches   a relief map from the Gulf to Delhi with the four offices on it
//   careers    a team of hard hats in the colours of the disciplines; they look at the pointer
//   contact    a blueprint that folds itself into a paper plane, flies a round and unfolds again
//   downloads  the certificates themselves, fanned out like a hand of cards
//   insights   a pop-up book: machines stand up out of the pages
import { THREE, TAU, FAR, clamp, lerp, damp, smooth, loadModel, animator } from "./stage.js";
import REGION from "./region.json";

const V = THREE.Vector3;
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
const back = (k) => {
  const x = clamp(k) - 1;
  return 1 + 2.4 * x * x * x + 1.4 * x * x;
};

/** Lights, shadows, materials and helpers shared by the covers. */
function workshop(st) {
  const { scene, renderer, u } = st;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const key = new THREE.DirectionalLight(0xffffff, 2.4), sky = new THREE.HemisphereLight(0xdcebff, 0x9fb2cc, 0.5), rim = new THREE.DirectionalLight(0x5fc8ff, 0);
  key.position.set(3.2, 6, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 0.5, far: 16 });
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.02;
  rim.position.set(-4, 2.4, -4);
  scene.add(key, sky, rim);
  const dark = new THREE.ShadowMaterial({ opacity: 0.2, color: 0x0a1a3a, depthWrite: false });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), dark);
  ground.receiveShadow = true;
  ground.position.y = -0.002;
  ground.renderOrder = -1;
  scene.add(ground);

  /** Lit material that is drawn first and then built from the ground up, like every model on the site. */
  const mat = (color, rough = 0.5, metal = 0, more = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
    m.onBeforeCompile = (s) => {
      s.uniforms.uBuild = u.uBuild;
      s.uniforms.uGlow = u.uGlow;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vH;").replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 hp = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nhp = instanceMatrix * hp;\n#endif\nvH = (modelMatrix * hp).y; }");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vH; uniform float uBuild; uniform vec3 uGlow;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vH > uBuild) discard;").replace("#include <opaque_fragment>", "outgoingLight += uGlow * smoothstep(.16, 0., uBuild - vH) * 1.4;\n#include <opaque_fragment>");
    };
    m.customProgramCacheKey = () => "cover";
    return m;
  };
  const glow = (color, k = 1.5) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
    return m;
  };
  const inks = [];
  /** Mesh with shadows and, while it is being built, its drawing. */
  const solid = (geo, m, { cast = true, receive = true, ink = 28 } = {}) => {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = cast;
    o.receiveShadow = receive;
    if (ink && !st.reduced) {
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, ink), st.ink);
      l.renderOrder = 3;
      o.add(l);
      inks.push(l);
    }
    return o;
  };
  const tex = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    draw(c.getContext("2d"), t);
    return t;
  };
  const picture = (src) =>
    new Promise((ok) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ok(null);
      i.src = src;
    });
  let night = -1;
  const lights = () => {
    if (st.night === night) return;
    night = st.night;
    key.intensity = lerp(2.3, 1.05, night);
    key.color.setRGB(lerp(1, 0.72, night), lerp(0.985, 0.86, night), lerp(0.95, 1, night));
    sky.intensity = lerp(0.5, 0.2, night);
    rim.intensity = lerp(0, 3.4, night);
    dark.opacity = lerp(0.2, 0.55, night);
    scene.environmentIntensity = lerp(0.62, 0.34, night);
  };
  return { mat, glow, solid, inks, tex, picture, lights, key, ground };
}

/** A list of files in a data attribute, addressed from the root of the site wherever that is. */
const files = (list) => (list || "").split(",").map((f) => f && `${__BASE__}/${f}`);
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const labels = (st, names, cls = "") => {
  const box = document.createElement("div");
  box.className = "cv-labels";
  box.setAttribute("aria-hidden", "true");
  const els = names.map((n) => {
    const e = document.createElement("span");
    e.className = "cv-label " + cls;
    e.textContent = n;
    box.append(e);
    return e;
  });
  st.canvas.after(box);
  return els;
};

// ------------------------------------------------------------------ partners: thirteen bolts, one joint
function partners(st, ws, names) {
  const { mat, solid, glow } = ws, N = names.length || 13, g = new THREE.Group();
  const blue = mat("#1f45b8", 0.34, 0.25), cyan = mat("#2bb7e8", 0.34, 0.2), steel = mat("#cfd6de", 0.26, 0.85), dark = mat("#26324a", 0.6, 0.3), inner = mat("#5a6680", 0.6, 0.4, { side: THREE.DoubleSide });
  const R = 0.62, F = 1.16, C = 0.9, Y = 1.42;
  // weld-neck flange with its length of pipe, face at y = 0 looking up the axis
  const profile = [[R - 0.09, 0.02], [R + 0.12, 0.02], [R + 0.12, 0], [F - 0.03, 0], [F, -0.03], [F, -0.2], [F - 0.03, -0.23], [R + 0.2, -0.23], [R + 0.06, -0.52], [R, -0.6], [R, -1.72], [R - 0.09, -1.72]];
  const half = (m, dir) => {
    const h = new THREE.Group();
    h.add(solid(lathe(profile.slice().reverse(), 72), m, { ink: 34 }));
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.09, R - 0.09, 1.74, 48, 1, true).translate(0, -0.85, 0), inner);
    h.add(bore);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.09, 64, 1, true).translate(0, -1.2, 0), glow("#ffffff", 0.95));
    h.add(band);
    h.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    h.position.y = Y;
    g.add(h);
    return h;
  };
  const left = half(blue, -1), right = half(cyan, 1);
  const gasket = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.1, R + 0.1, 0.05, 64, 1, true).rotateZ(Math.PI / 2), glow("#35c8f5", 1.7));
  gasket.position.y = Y;
  g.add(gasket);
  for (const s of [-1, 1]) {
    const foot = new THREE.Group();
    foot.add(solid(new THREE.BoxGeometry(0.3, 0.07, 1.15).translate(0, 0.035, 0), dark), solid(new THREE.BoxGeometry(0.16, Y - R - 0.02, 0.62).translate(0, (Y - R) / 2, 0), dark));
    foot.position.x = s * 1.22;
    g.add(foot);
  }
  const hex = new THREE.CylinderGeometry(0.125, 0.125, 0.11, 6).rotateZ(Math.PI / 2), stud = new THREE.CylinderGeometry(0.066, 0.066, 0.86, 14).rotateZ(Math.PI / 2), wash = new THREE.CylinderGeometry(0.15, 0.15, 0.025, 22).rotateZ(Math.PI / 2);
  const bolts = Array.from({ length: N }, (_, i) => {
    const b = new THREE.Group(), a = (i / N) * TAU + 0.2;
    b.add(solid(stud, steel, { ink: 0 }));
    for (const s of [-1, 1]) {
      const n = solid(hex, steel), w = solid(wash, steel, { ink: 0 });
      n.position.x = s * 0.33;
      w.position.x = s * 0.255;
      b.add(n, w);
    }
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.215, 32).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#35c8f5", transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false }));
    halo.position.x = 0.24;
    b.add(halo);
    b.userData = { a, i, out: 0, halo };
    b.position.set(0, Y + Math.sin(a) * C, Math.cos(a) * C);
    g.add(b);
    return b;
  });
  // bolts are drawn up in a star, never one after its neighbour
  const star = Array.from({ length: N }, (_, i) => (i * 5) % N);
  let since = st.reduced ? 99 : -1.1;
  return {
    g,
    radius: 2.12,
    centre: new V(0, 1.12, 0),
    az: 0.92,
    el: 0.24,
    sway: 0.24,
    picks: bolts,
    name: (i) => names[i],
    pick: (i) => document.querySelectorAll(".plist [data-globe-go], [data-globe-go]")[i]?.scrollIntoView({ behavior: "smooth", block: "center" }),
    tick(t, dt, hover) {
      since += dt;
      const gap = 0.62 * (1 - ease(since / 1.5));
      left.position.x = -gap;
      right.position.x = gap;
      gasket.visible = u0(st);
      gasket.scale.setScalar(1 + 0.012 * Math.sin(t * 3));
      const turn = Math.floor(t / 0.62) % N;
      bolts.forEach((b) => {
        const d = b.userData, order = star.indexOf(d.i), k = clamp((since - 1.3 - order * 0.11) / 0.85);
        d.out = damp(d.out, hover === d.i ? 1 : 0, 8, dt);
        b.visible = k > 0;
        b.position.x = (1 - ease(k)) * 2.3 + d.out * 0.42;
        b.rotation.x = -(1 - ease(k)) * 14;
        // one at a time, each is given another sixth of a turn
        if (k >= 1 && star[turn] === d.i && !st.reduced) b.rotation.x = -smooth(0, 1, (t / 0.62) % 1) * (Math.PI / 3);
        const lit = k >= 1 && star[turn] === d.i ? 0.9 * (1 - ((t / 0.62) % 1)) : 0;
        d.halo.material.opacity = Math.max(lit, d.out);
        d.halo.scale.setScalar(1 + 0.25 * d.out);
      });
    },
  };
}
const u0 = (st) => st.u.uBuild.value > 1.6;

// ------------------------------------------------------------------ branches: the relief map
function branches(st, ws, names) {
  const { mat, solid } = ws, g = new THREE.Group(), { w: W, n: N0, step, dy, rows } = REGION;
  const K = 0.102, cx = 62.5, cy = 24.2; // degrees to units, and the middle of the picture
  const at = (lat, lon) => new V((lon - cx) * K, 0, -(lat - cy) * K);
  const cells = [];
  rows.forEach((row, r) =>
    [...row].forEach((k, c) => {
      if (k === ".") return;
      const lon = W + (r % 2 ? step / 2 : 0) + c * step, lat = N0 - r * dy, p = at(lat, lon);
      // the map ends in a soft oval, the outermost cells are the lowest
      const e = Math.hypot(p.x / 2.12, p.z / 1.12);
      if (e > 1) return;
      const own = "subi".includes(k), n = (Math.sin(c * 12.99 + r * 78.23) * 43758.5) % 1;
      cells.push({ p, h: (own ? 0.2 : 0.1) * (1 - 0.72 * smooth(0.72, 1, e)) + 0.035 * Math.abs(n), k, d: 0, own });
    }),
  );
  const home = at(26.43, 50.1);
  cells.forEach((c) => (c.d = c.p.distanceTo(home)));
  const hex = new THREE.CylinderGeometry(step * K * 0.55, step * K * 0.55, 1, 6).translate(0, 0.5, 0);
  const m = mat("#ffffff", 0.55, 0.05), land = new THREE.InstancedMesh(hex, m, cells.length), M = new THREE.Matrix4(), col = new THREE.Color();
  land.castShadow = land.receiveShadow = true;
  land.frustumCulled = false;
  const TONE = { s: "#1f55c8", u: "#1f9fe0", b: "#1f9fe0", i: "#2f7fd8", a: "#c9d6e8" };
  let tone = -1;
  g.add(land);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2).scale(2.3, 1, 1.26), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...st.u, uH: { value: new THREE.Vector2(home.x / 2.3, home.z / 1.26) } }, vertexShader: "varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 vP;uniform float uTime,uNight;uniform vec2 uH;void main(){vec2 q=vP/vec2(2.3,1.26);float r=length(q);float d=length((q-uH)*vec2(1.8,1.));float w=pow(.5+.5*sin(d*26.-uTime*2.2),6.)*exp(-d*1.4);vec3 c=mix(vec3(.62,.82,.97),vec3(.04,.16,.34),uNight)+w*mix(vec3(.1),vec3(.05,.3,.5),uNight);gl_FragColor=vec4(c,(1.-smoothstep(.82,1.,r))*.75);\n#include <colorspace_fragment>\n}" }));
  sea.position.y = 0.012;
  g.add(sea);
  const OFF = [[26.43, 49.7, 0.84], [25.35, 55.4, 0.62], [26.05, 51.1, 0.34], [28.47, 77.5, 0.62]];
  // the head office is the building itself, in small
  const tower = new THREE.Group();
  {
    const s = new THREE.Shape(), a = 0.2, b = 0.085, d = 0.1;
    s.moveTo(-a, d).lineTo(-a, -b * 0.2);
    s.quadraticCurveTo(-a * 0.62, -d * 1.7, 0, -d * 1.75).quadraticCurveTo(a * 0.62, -d * 1.7, a, -b * 0.2);
    s.lineTo(a, d).closePath();
    const slab = (h, y, k, mt) => {
      const o = solid(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 18 }).rotateX(-Math.PI / 2).scale(k, 1, k), mt, { ink: 0 });
      o.position.y = y;
      tower.add(o);
    };
    const stone = mat("#ecd6b2", 0.7), blue = mat("#2f7fe0", 0.12, 0.6);
    slab(0.09, 0, 1.3, stone);
    for (let i = 0; i < 9; i++) slab(0.072, 0.09 + i * 0.082, 1, blue), slab(0.012, 0.09 + i * 0.082 + 0.071, 1.03, stone);
    slab(0.085, 0.828, 1.05, stone);
    tower.scale.setScalar(0.8);
  }
  const pinGeo = lathe([[0, 0], [0.02, 0.05], [0.075, 0.17], [0.1, 0.26], [0.092, 0.31], [0.062, 0.35], [0, 0.365]], 28), dot = new THREE.SphereGeometry(0.042, 18, 12), white = mat("#ffffff", 0.3);
  const pins = OFF.map(([lat, lon, h], i) => {
    const o = new THREE.Group(), p = at(lat, lon);
    o.position.copy(p);
    if (!i) o.add(tower);
    else {
      const b = solid(pinGeo, mat(i === 3 ? "#ff8a45" : "#1ec8b5", 0.28, 0.1), { ink: 0 }), d = new THREE.Mesh(dot, white);
      d.position.set(0, 0.255, 0.075);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, h, 6).translate(0, h / 2, 0), white);
      b.position.y = h;
      b.add(d);
      o.add(mast, b);
      o.userData.b = b;
    }
    o.userData.h = h;
    o.userData.i = i;
    // a generous target for the pointer
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, h + 0.45, 8).translate(0, (h + 0.45) / 2, 0), new THREE.MeshBasicMaterial({ visible: false }));
    o.add(hit);
    g.add(o);
    return o;
  });
  // routes from the head office
  const from = home.clone().setY(0.78), roads = pins.slice(1).map((p, i) => {
    const to = p.position.clone().setY(p.userData.h + 0.2), mid = from.clone().add(to).multiplyScalar(0.5);
    mid.y = 0.9 + from.distanceTo(to) * 0.3;
    const hi = { value: 0 };
    const o = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 60, 0.011, 7),
      new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: st.u.uTime, uNight: st.u.uNight, uHi: hi, uS: { value: i * 0.31 }, uK: { value: 0 } }, vertexShader: "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 vU;uniform float uTime,uNight,uHi,uS,uK;void main(){if(vU.x>uK)discard;float f=fract(vU.x-uTime*.3+uS);float p=smoothstep(.7,1.,f);vec3 c=mix(vec3(.05,.36,.86),vec3(.3,.8,1.),uNight);gl_FragColor=vec4(mix(c,vec3(1.),p*.6),.35+.65*max(p,uHi));}" }),
    );
    o.renderOrder = 4;
    g.add(o);
    return { o, hi };
  });
  const short = (i) => (names[i] || "").split(" — ")[i === 2 ? 1 : 0] || names[i], tags = labels(st, names.map((_, i) => short(i))), v = new V();
  let since = st.reduced ? 99 : -0.6, spot = 1.4;
  return {
    g,
    radius: 2.05,
    centre: new V(0, 0.34, 0.02),
    az: 0.16,
    el: 0.62,
    sway: 0.2,
    wide: 0.95,
    build: false,
    picks: pins,
    name: (i) => names[i],
    pick: () => document.querySelector("#branches, .pmap")?.scrollIntoView({ behavior: "smooth" }),
    tick(t, dt, hover) {
      since += dt;
      if (Math.abs(tone - st.night) > 0.02) {
        tone = st.night;
        cells.forEach((c, i) => land.setColorAt(i, col.set(TONE[c.k]).lerp(new THREE.Color(c.own ? "#2f8bff" : "#22365c"), st.night * (c.own ? 0.35 : 0.9))));
        land.instanceColor.needsUpdate = true;
      }
      // the land rises outwards from Dammam, and a slow swell keeps running through it
      cells.forEach((c, i) => {
        const up = back((since - c.d * 0.42) / 0.8), wave = st.reduced ? 0 : 0.03 * Math.exp(-Math.pow(c.d - ((t * 0.55) % 4.4), 2) * 22);
        M.makeScale(1, Math.max(0.001, c.h * up + wave), 1).setPosition(c.p.x, 0, c.p.z);
        land.setMatrixAt(i, M);
      });
      land.instanceMatrix.needsUpdate = true;
      if (!st.reduced && hover < 0) spot += dt / 3;
      const on = hover >= 0 ? hover : 1 + (Math.floor(spot) % 3);
      pins.forEach((p, i) => {
        const k = back((since - 1 - i * 0.16) / 0.7);
        p.scale.setScalar(Math.max(0.001, k) * (i === hover ? 1.12 : 1));
        if (p.userData.b) p.userData.b.position.y = p.userData.h + (i === on ? 0.05 * Math.abs(Math.sin(t * 3.2)) : 0);
        const s = st.project(v.copy(p.position).setY((i === 2 ? 0.05 : i ? p.userData.h + 0.46 : 0.86) * k).applyMatrix4(g.matrixWorld));
        tags[i].style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,${i === 2 ? 40 : -100}%)`;
        if (tags[i].textContent !== short(i)) tags[i].textContent = short(i);
        tags[i].classList.toggle("on", since > 1.6 + i * 0.16);
        tags[i].classList.toggle("hot", i === on || (!i && hover < 0));
      });
      roads.forEach((r, i) => {
        r.o.material.uniforms.uK.value = smooth(1.5 + i * 0.2, 2.6 + i * 0.2, since);
        r.hi.value = damp(r.hi.value, i + 1 === on ? 1 : 0, 6, dt);
      });
    },
  };
}

// ------------------------------------------------------------------ careers: the team
function hatGeometry() {
  // shell: an egg with three ribs; the rim runs out into a peak at the front (+z)
  const NU = 96, rings = [], prof = 22;
  const shell = (th, k) => {
    const s = Math.sin(th), c = Math.cos(th), a = k * (Math.PI / 2);
    let r = Math.sin(a), y = Math.cos(a) * 0.86;
    const x = s * r * 0.86, z = c * r * 1.06;
    const rib = (0.045 * Math.exp(-Math.pow(x / 0.075, 2)) + 0.026 * Math.exp(-Math.pow((Math.abs(x) - 0.27) / 0.05, 2))) * smooth(1, 0.72, Math.abs(z) / 1.02) * smooth(1, 0.8, k);
    return [x * (1 + rib * 0.3), y + rib, z * (1 + rib * 0.2)];
  };
  for (let j = 0; j <= prof; j++) rings.push((i) => shell((i / NU) * TAU, j / prof));
  const rim = (o, y) => (i) => {
    const th = (i / NU) * TAU, s = Math.sin(th), c = Math.cos(th), peak = Math.pow(Math.max(0, c), 2.2) * 0.62, k = o * (1 + peak * 5.2);
    return [s * (0.86 + o), y - o * 0.18 - peak * o * 0.8, c * (1.06 + k)];
  };
  rings.push(rim(0.012, 0.0), rim(0.07, -0.03), rim(0.085, -0.05), rim(0.07, -0.066), rim(-0.03, -0.05));
  for (let j = prof; j >= 0; j -= 3) rings.push((i) => shell((i / NU) * TAU, j / prof).map((v, a) => v * 0.955 - (a === 1 ? 0.03 : 0)));
  const pos = [], idx = [];
  rings.forEach((f) => {
    for (let i = 0; i <= NU; i++) pos.push(...f(i));
  });
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i, b = a + NU + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the seam at i = 0 and i = NU must shade as one
  const n = g.attributes.normal;
  for (let j = 0; j < rings.length; j++) {
    const a = j * (NU + 1), b = a + NU, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}
async function careers(st, ws, names) {
  const { mat, solid, tex, picture } = ws, g = new THREE.Group(), colors = (st.canvas.dataset.colors || "").split(",");
  const geo = hatGeometry(), logo = await picture(st.canvas.dataset.logo);
  const badge = tex(512, 220, (x, t) => {
    x.fillStyle = "#fff";
    x.beginPath();
    x.roundRect(4, 4, 504, 212, 40);
    x.fill();
    if (logo) {
      const k = Math.min(430 / logo.width, 150 / logo.height);
      x.drawImage(logo, 256 - (logo.width * k) / 2, 110 - (logo.height * k) / 2, logo.width * k, logo.height * k);
    }
    t.needsUpdate = true;
  });
  // the sticker follows the curve of the shell
  const plate = new THREE.PlaneGeometry(0.62, 0.265, 16, 6), pp = plate.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i), y = 0.36 + pp.getY(i), k = Math.sqrt(Math.max(0, 1 - Math.pow(y / 0.86, 2)));
    pp.setXYZ(i, x, y, 1.06 * Math.sqrt(Math.max(0, k * k - Math.pow(x / 0.86, 2))) + 0.028);
  }
  plate.computeVertexNormals();
  const band = mat("#1b2436", 0.8, 0, { side: THREE.DoubleSide }), bandGeo = new THREE.CylinderGeometry(0.8, 0.78, 0.15, 48, 1, true).scale(1, 1, 1.22).translate(0, -0.03, 0);
  // a team photograph: four at the back, three, two, and the free place in front
  const spots = [];
  [[4, -1.2, 0.5], [3, -0.42, 0.26], [2, 0.38, 0.08]].forEach(([n, z, y]) => {
    for (let i = 0; i < n; i++) spots.push([(i - (n - 1) / 2) * 0.98, y, z]);
  });
  spots.push([0, 0, 1.22]);
  const hats = spots.map(([x, y, z], i) => {
    const o = new THREE.Group(), last = i === spots.length - 1, shell = solid(geo, mat(last ? "#ffffff" : colors[i] || "#1f45b8", 0.24, 0.02, { envMapIntensity: 1.3 }), { ink: 24 });
    const stick = new THREE.Mesh(plate, new THREE.MeshStandardMaterial({ map: badge, transparent: true, roughness: 0.4 }));
    const head = new THREE.Group();
    head.add(shell, stick, new THREE.Mesh(bandGeo, band));
    head.scale.setScalar(0.43);
    o.add(head);
    o.position.set(x, 0.42 + y, z);
    o.userData = { i, head, y: 0.42 + y, yaw: 0, pitch: 0, hop: 0, s: i * 1.7, last };
    g.add(o);
    return o;
  });
  const v = new V();
  let since = st.reduced ? 99 : -0.4, look = 0;
  return {
    g,
    radius: 2.25,
    centre: new V(0, 0.62, 0),
    az: 0.3,
    el: 0.36,
    sway: 0.14,
    picks: hats,
    name: (i) => (i === hats.length - 1 ? names[names.length - 1] : names[i]),
    pick: (i) => (i === hats.length - 1 ? document.querySelector('.hero a[href*="type=careers"]')?.click() : document.querySelector("#careers")?.scrollIntoView({ behavior: "smooth" })),
    tick(t, dt, hover) {
      since += dt;
      const idle = !FINE || st.reduced;
      look += dt;
      hats.forEach((o) => {
        const d = o.userData, s = st.project(o.getWorldPosition(v));
        // towards the pointer; on a touch screen they glance about together now and then
        const tx = idle ? Math.sin(look * 0.5 + d.s * 0.15) * 0.4 : clamp((st.pointer.px - s.x) / (st.h * 0.62), -1, 1) * 0.85, ty = idle ? 0.04 * Math.sin(look + d.s) : clamp((st.pointer.py - s.y) / (st.h * 0.62), -1, 1) * 0.42;
        d.yaw = damp(d.yaw, tx - g.parent.rotation.y, 5 - (d.s % 2), dt);
        d.pitch = damp(d.pitch, ty, 5, dt);
        d.hop = damp(d.hop, hover === d.i ? 1 : 0, 9, dt);
        d.head.rotation.set(d.pitch + 0.02 * Math.sin(t * 1.3 + d.s), d.yaw + 0.3, -d.yaw * 0.08);
        const k = back((since - 0.35 - d.i * 0.07) / 0.7), wave = st.reduced ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.9 - d.i * 0.32)), 24) * 0.09;
        o.position.y = d.y + (1 - k) * 1.6 + d.hop * 0.2 + wave + 0.014 * Math.sin(t * 1.6 + d.s) + (d.last ? 0.05 * Math.abs(Math.sin(t * 2.2)) : 0);
        d.head.scale.setScalar(0.43 * (1 + 0.07 * d.hop) * smooth(0, 0.3, k));
      });
    },
  };
}

// ------------------------------------------------------------------ contact: a drawing that takes off
function contact(st, ws, names) {
  const { mat, tex, solid } = ws, g = new THREE.Group();
  // the sheet, 2 x 2.8, nose at +y. Facets lie between the creases; every crease folds the facets outside it.
  const W = 1, T = 1.4, B = -1.4;
  const a1 = Math.PI / 4;
  // crease 1: corners to the middle (45 degrees from the nose); crease 2: again (22.5); crease 3: wings
  const cut = (poly, nx, ny, d) => {
    const keep = [], off = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], a = p[0] * nx + p[1] * ny - d, b = q[0] * nx + q[1] * ny - d;
      if (a <= 1e-9) keep.push(p);
      if (a >= -1e-9) off.push(p);
      if ((a < -1e-9 && b > 1e-9) || (a > 1e-9 && b < -1e-9)) {
        const k = a / (a - b), m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
        keep.push(m);
        off.push(m);
      }
    }
    return [keep, off].map((x) => (x.length > 2 ? x : null));
  };
  const reflect = ([x, y], nx, ny, d) => {
    const k = 2 * (x * nx + y * ny - d);
    return [x - k * nx, y - k * ny];
  };
  // work on the right half; the left is its mirror image
  let facets = [{ flat: [[0, B], [W, B], [W, T], [0, T]], now: [[0, B], [W, B], [W, T], [0, T]], folds: [] }];
  const creases = [];
  const fold = (nx, ny, d, only) => {
    const id = creases.push({ nx, ny, d }) - 1, out = [];
    for (const f of facets) {
      if (only && !only(f)) {
        out.push(f);
        continue;
      }
      // cut in the folded state, and carry the cut back to the flat sheet
      const back2 = (p) => f.folds.reduceRight((q, k) => reflect(q, creases[k].nx, creases[k].ny, creases[k].d), p);
      const [keep, off] = cut(f.now, nx, ny, d);
      if (keep) out.push({ now: keep, flat: keep.map(back2), folds: f.folds });
      if (off) out.push({ now: off.map((p) => reflect(p, nx, ny, d)), flat: off.map(back2), folds: [...f.folds, id] });
    }
    facets = out;
  };
  const cr = (ang) => {
    // a line through the nose, `ang` from the centre line
    const nx = Math.cos(ang), ny = Math.sin(ang);
    fold(nx, ny, ny * T);
  };
  cr(a1);
  cr(a1 / 2);
  // the wing crease does not turn all the way over: kept apart from the full folds
  const wing = { nx: 1, ny: 0.0, d: 0.17 }, parts = [];
  for (const f of facets) {
    const [keep, off] = cut(f.now, wing.nx, wing.ny, wing.d);
    const back2 = (p) => f.folds.reduceRight((q, k) => reflect(q, creases[k].nx, creases[k].ny, creases[k].d), p);
    if (keep) parts.push({ flat: keep.map(back2), folds: f.folds, wing: false });
    if (off) parts.push({ flat: off.map(back2), folds: f.folds, wing: true });
  }
  const tri = [];
  for (const f of parts) for (const s of [1, -1]) for (let i = 1; i < f.flat.length - 1; i++) for (const k of s > 0 ? [0, i, i + 1] : [0, i + 1, i]) tri.push({ p: f.flat[k], s, f });
  const n = tri.length, geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  tri.forEach((v, i) => {
    uv[i * 2] = (v.p[0] * v.s + W) / (2 * W);
    uv[i * 2 + 1] = (v.p[1] - B) / (T - B);
  });
  geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const print = tex(1024, 1434, (x, t) => {
    x.fillStyle = "#1b4fc4";
    x.fillRect(0, 0, 1024, 1434);
    x.strokeStyle = "rgba(255,255,255,.16)";
    x.lineWidth = 2;
    x.beginPath();
    for (let i = 0; i <= 1024; i += 51.2) x.moveTo(i, 0), x.lineTo(i, 1434);
    for (let i = 0; i <= 1434; i += 51.2) x.moveTo(0, i), x.lineTo(1024, i);
    x.stroke();
    x.strokeStyle = "#fff";
    x.lineWidth = 6;
    x.strokeRect(44, 44, 936, 1346);
    // the tower in elevation: nine floors, the arched crown, two wings
    const X = 512, Y0 = 1120, w = 230, fh = 72;
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(120, Y0);
    x.lineTo(904, Y0);
    x.rect(X - w - 46, Y0 - 92, (w + 46) * 2, 92);
    x.rect(X - w, Y0 - 92 - 9 * fh, w * 2, 9 * fh);
    x.rect(X - w - 40, Y0 - 92 - 8.4 * fh, 40, 8.4 * fh);
    x.rect(X + w, Y0 - 92 - 8.4 * fh, 40, 8.4 * fh);
    x.moveTo(X - w, Y0 - 92 - 9 * fh);
    x.quadraticCurveTo(X, Y0 - 92 - 9 * fh - 130, X + w, Y0 - 92 - 9 * fh);
    x.stroke();
    x.lineWidth = 3;
    x.beginPath();
    for (let i = 1; i < 9; i++) x.moveTo(X - w, Y0 - 92 - i * fh), x.lineTo(X + w, Y0 - 92 - i * fh);
    for (let i = -5; i <= 5; i++) x.moveTo(X + Math.sin(i * 0.28) * w, Y0 - 92), x.lineTo(X + Math.sin(i * 0.28) * w, Y0 - 92 - 9 * fh);
    x.moveTo(X + w + 100, Y0);
    x.lineTo(X + w + 100, Y0 - 92 - 9 * fh);
    x.stroke();
    x.lineWidth = 4;
    x.strokeRect(604, 1210, 344, 150);
    x.beginPath();
    x.moveTo(604, 1262);
    x.lineTo(948, 1262);
    x.moveTo(604, 1312);
    x.lineTo(948, 1312);
    x.stroke();
    x.fillStyle = "#fff";
    x.font = "700 34px ui-monospace, Menlo, Consolas, monospace";
    x.fillText("RFQ", 624, 1250);
    x.font = "500 24px ui-monospace, Menlo, Consolas, monospace";
    x.fillText("FAST-OM / CONTACT", 624, 1298);
    x.fillText("DAMMAM  KSA", 624, 1346);
    t.needsUpdate = true;
  });
  const pm = { roughness: 0.62, side: THREE.FrontSide };
  const sheet = new THREE.Group(), front = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: print, ...pm })), rear = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#eef4fd", ...pm, side: THREE.BackSide }));
  front.castShadow = rear.castShadow = true;
  front.frustumCulled = rear.frustumCulled = false;
  sheet.add(front, rear);
  sheet.scale.setScalar(0.78);
  g.add(sheet);
  // each crease in 3D: a line through (x0, y0) along (dx, dy)
  const q = new V(), ax = new V(), o = new V(), turn = (p, nx, ny, d, ang) => {
    ax.set(-ny, nx, 0);
    o.set(nx * d, ny * d, 0);
    p.sub(o).applyAxisAngle(ax, ang).add(o);
  };
  const shape = (k1, k2, kv, kw) => {
    tri.forEach((v, i) => {
      q.set(v.p[0], v.p[1], 0);
      v.f.folds.forEach((id) => turn(q, creases[id].nx, creases[id].ny, creases[id].d, -(id ? k2 : k1) * (Math.PI - 0.02 - 0.015 * id)));
      if (v.f.folds.length) q.z += 0.004 * v.f.folds.length * Math.max(k1, k2);
      // keel: the two halves close downwards, then each wing opens out level again
      if (v.f.wing) turn(q, wing.nx, wing.ny, wing.d, kw * 1.36);
      const c = Math.cos(kv * 1.32), s = Math.sin(kv * 1.32), x = q.x;
      q.x = x * c + q.z * s;
      q.z = q.z * c - x * s;
      P[i * 3] = q.x * v.s;
      P[i * 3 + 1] = q.y;
      P[i * 3 + 2] = q.z;
    });
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
  // where it flies: a tilted figure round the desk
  const path = new THREE.CatmullRomCurve3([[0, 1.35, 0], [-0.25, 1.5, 1.0], [-1.35, 1.75, 0.75], [-1.75, 2.15, -0.5], [-0.35, 2.45, -1.35], [1.35, 2.05, -0.95], [1.75, 1.5, 0.25], [0.95, 1.25, 1.15]].map((p) => new V(...p)), true, "catmullrom", 0.6);
  const trail = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(path.getSpacedPoints(150).flatMap((p) => p.toArray()), 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...st.u, uK: { value: 0 }, uA: { value: 0 } }, vertexShader: "varying float vK;uniform float uPx,uK;void main(){vK=uK-float(gl_VertexID)/150.;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=uPx*30./-mv.z;gl_Position=projectionMatrix*mv;}", fragmentShader: "varying float vK;uniform float uNight,uA;void main(){if(vK<.012||length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(mix(vec3(.1,.35,.85),vec3(.45,.85,1.),uNight),uA*(1.-smoothstep(.0,.55,vK))*.9);}" }));
  g.add(trail);
  // four small stands on the floor ring: phone, letter, chat and place, the ways to reach the office
  const base = mat("#ffffff", 0.4), blue = mat("#1f55c8", 0.35, 0.1), green = mat("#1eb980", 0.35, 0.05), cyan = mat("#25aee6", 0.3, 0.1), amber = mat("#ff8a45", 0.35, 0.05);
  const items = [];
  const put = (a, fn) => {
    const s = new THREE.Group(), it = new THREE.Group();
    s.add(solid(new THREE.CylinderGeometry(0.3, 0.33, 0.09, 40).translate(0, 0.045, 0), base));
    fn(it);
    it.position.y = 0.42;
    s.add(it);
    s.position.set(Math.sin(a) * 1.42, 0, Math.cos(a) * 1.42);
    s.userData = { i: items.length, it, hop: 0 };
    g.add(s);
    items.push(s);
  };
  const round = (w, h, r, d) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2).lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r).lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2).lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r).lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -d / 2);
  };
  put(-0.62, (s) => {
    // handset
    const arc = solid(new THREE.TorusGeometry(0.2, 0.055, 14, 30, Math.PI), blue, { ink: 0 });
    arc.rotation.z = Math.PI / 4;
    s.add(arc);
    for (const k of [0, 1]) {
      const c = solid(new THREE.CylinderGeometry(0.085, 0.095, 0.11, 22), blue, { ink: 0 }), a = Math.PI / 4 + k * Math.PI;
      c.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
      c.rotation.z = Math.PI / 4;
      s.add(c);
    }
  });
  put(0.02, (s) => {
    s.add(solid(round(0.5, 0.34, 0.03, 0.05), cyan, { ink: 0 }));
    const f = new THREE.Shape();
    f.moveTo(-0.24, 0.16).lineTo(0.24, 0.16).lineTo(0, -0.04).closePath();
    const flap = solid(new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelEnabled: false }), base, { ink: 0 });
    flap.position.z = 0.038;
    s.add(flap);
  });
  put(0.66, (s) => {
    s.add(solid(round(0.46, 0.34, 0.12, 0.09), green, { ink: 0 }));
    const f = new THREE.Shape();
    f.moveTo(-0.14, -0.12).lineTo(-0.2, -0.28).lineTo(0.02, -0.15).closePath();
    s.add(solid(new THREE.ExtrudeGeometry(f, { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04), green, { ink: 0 }));
    for (let i = -1; i < 2; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), base);
      d.position.set(i * 0.115, 0, 0.065);
      s.add(d);
    }
  });
  put(-1.26, (s) => {
    const p = solid(lathe([[0, -0.24], [0.03, -0.17], [0.14, 0.02], [0.175, 0.13], [0.15, 0.22], [0.09, 0.28], [0, 0.3]], 32), amber, { ink: 0 }), d = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), base);
    d.position.set(0, 0.13, 0.12);
    s.add(p, d);
  });
  const P0 = new V(), P1 = new V(), M = new THREE.Matrix4(), qt = new THREE.Quaternion(), rest = new THREE.Quaternion(), fly = new THREE.Quaternion(), bank = new THREE.Quaternion(), UP = new V(0, 1, 0), X = new V(1, 0, 0), Z = new V(), Y = new V(), Zax = new V(0, 1, 0);
  let since = st.reduced ? 1.5 : 0;
  shape(0, 0, 0, 0);
  const LOOP = 15;
  return {
    g,
    radius: 1.95,
    centre: new V(0, 1.18, 0),
    az: 0.0,
    el: 0.2,
    sway: 0.2,
    picks: items,
    name: (i) => names[i],
    pick: (i) => document.querySelector(["a[href^='tel:']", "a[href^='mailto:']", ".hero a[href*='wa.me'], .hero a[href*='whatsapp']", ".find, #find, [data-holo='tower']"][i])?.[i === 3 ? "scrollIntoView" : "click"](i === 3 ? { behavior: "smooth", block: "center" } : undefined),
    tick(t, dt, hover) {
      if (!st.reduced) since += dt;
      const c = since % LOOP, f = (a, b) => smooth(a, b, c), un = f(12.6, 14.4);
      const k1 = f(2.2, 3.2) * (1 - f(13.6, 14.4)), k2 = f(3.1, 4.0) * (1 - f(13.1, 13.9)), kv = f(3.9, 4.7) * (1 - f(12.6, 13.4)), kw = f(4.3, 5.0) * (1 - f(12.5, 13.2));
      shape(k1, k2, kv, kw);
      // hanging still it faces the reader; in the air its nose follows the path
      const p = clamp((c - 5.1) / 7.3), s = p < 0.5 ? 2 * p * p * 0.5 + p * 0.5 : p, go = clamp(lerp(p * p * (3 - 2 * p), s, 0.5));
      path.getPointAt(go % 1, P0);
      path.getPointAt((go + 0.012) % 1, P1);
      Y.subVectors(P1, P0).normalize();
      X.crossVectors(Y, UP).normalize();
      Z.crossVectors(X, Y);
      M.makeBasis(X, Y, Z);
      fly.setFromRotationMatrix(M);
      path.getPointAt((go + 0.06) % 1, P1);
      const lean = clamp(P1.sub(P0).normalize().cross(Y).y * -1.5, -0.7, 0.7);
      fly.multiply(bank.setFromAxisAngle(Zax, lean));
      rest.setFromAxisAngle(X.set(1, 0, 0), -0.12 + 0.05 * Math.sin(t * 0.9));
      rest.multiply(bank.setFromAxisAngle(Zax, 0.16 * Math.sin(t * 0.6)));
      const air = f(4.8, 5.7) * (1 - f(11.7, 12.7));
      qt.slerpQuaternions(rest, fly, air);
      sheet.quaternion.copy(qt);
      sheet.position.copy(P0);
      sheet.position.y += 0.03 * Math.sin(t * 1.4) * (1 - air);
      const intro = st.reduced || since > LOOP ? 1 : back(since / 1.1);
      sheet.scale.setScalar(0.78 * lerp(1, 0.86, air) * Math.max(0.001, intro));
      trail.material.uniforms.uK.value = go;
      trail.material.uniforms.uA.value = f(5.2, 5.8) * (1 - un);
      items.forEach((s) => {
        const d = s.userData;
        d.hop = damp(d.hop, hover === d.i ? 1 : 0, 9, dt);
        d.it.position.y = 0.42 + 0.02 * Math.sin(t * 1.7 + d.i * 2) + 0.12 * d.hop;
        d.it.rotation.y = 0.35 * Math.sin(t * 0.8 + d.i * 1.4) - s.rotation.y;
        d.it.scale.setScalar(1 + 0.14 * d.hop);
      });
    },
  };
}

// ------------------------------------------------------------------ documents: a hand of certificates
async function downloads(st, ws, names) {
  const { tex, picture } = ws, g = new THREE.Group(), N = names.length;
  const [logo, ...pics] = await Promise.all([picture(st.canvas.dataset.logo), ...files(st.canvas.dataset.pics).map((f) => (f ? picture(f) : null))]);
  ws.ground.visible = false; // the sheets float, their shadows fall on each other only
  const sheets = names.map((name, i) => {
    const img = pics[i], wide = img && img.width > img.height, w = wide ? 1.12 : 0.92, h = wide ? 1.12 * (img.height / img.width) : 1.3;
    const map = img
      ? tex(img.width, img.height, (x, t) => {
          x.drawImage(img, 0, 0);
          t.needsUpdate = true;
        })
      : tex(520, 735, (x, t) => {
          // no picture of this one: a plain sheet with the logo and its name
          x.fillStyle = "#fff";
          x.fillRect(0, 0, 520, 735);
          x.fillStyle = "#1f45b8";
          x.fillRect(0, 0, 520, 16);
          if (logo) x.drawImage(logo, 130, 90, 260, (260 * logo.height) / logo.width);
          x.fillStyle = "#0b1a3a";
          x.textAlign = "center";
          x.font = "700 40px system-ui, sans-serif";
          const words = name.split(" "), lines = [""];
          words.forEach((q) => (x.measureText(lines[lines.length - 1] + " " + q).width > 420 ? lines.push(q) : (lines[lines.length - 1] += " " + q)));
          lines.forEach((l, k) => x.fillText(l.trim(), 260, 300 + k * 52));
          x.fillStyle = "#cdd8ea";
          for (let k = 0; k < 8; k++) x.fillRect(80, 440 + k * 28, k % 4 === 3 ? 210 : 360, 8);
          t.needsUpdate = true;
        });
    const geo = new THREE.PlaneGeometry(w, h, 12, 8), bend = geo.attributes.position;
    for (let k = 0; k < bend.count; k++) bend.setZ(k, -0.07 * Math.pow(bend.getX(k) / (w / 2), 2));
    geo.computeVertexNormals();
    const o = new THREE.Group(), face = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 })), rear = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#dfe8f6", roughness: 0.7, side: THREE.BackSide }));
    face.castShadow = true;
    face.receiveShadow = true;
    o.add(face, rear);
    o.userData = { i, h, up: 0 };
    g.add(o);
    return o;
  });
  let since = st.reduced ? 99 : -0.3, front = 0, at = 0;
  return {
    g,
    radius: 1.6,
    centre: new V(0, 0.86, 0),
    az: 0.0,
    el: 0.14,
    sway: 0.16,
    picks: sheets,
    name: (i) => names[i],
    pick: (i) => document.querySelectorAll(".doc")[i]?.click(),
    tick(t, dt, hover) {
      since += dt;
      // the hand turns a card further every few seconds; the pointer brings any of them forward
      if (hover >= 0) front = hover;
      else if (!st.reduced && since > 3) front = Math.floor((since - 3) / 3.2) % N;
      const off = ((front - at + N * 1.5) % N) - N / 2;
      at = (at + off * (1 - Math.exp(-3.4 * dt)) + N) % N;
      const open = back((since - 0.2) / 1.3);
      sheets.forEach((o, i) => {
        const d = o.userData, k = ((i - at + N * 1.5) % N) - N / 2, a = k * 0.36 * open, near = Math.exp(-k * k * 1.6);
        d.up = damp(d.up, hover === i ? 1 : 0, 8, dt);
        const R = 1.75;
        o.position.set(Math.sin(a) * R, 0.78 + near * 0.12 + d.up * 0.06 + 0.012 * Math.sin(t * 1.3 + i) - 0.1 * Math.abs(k) * 0.4, Math.cos(a) * R - R + near * 0.34 - Math.abs(k) * 0.1);
        o.rotation.set(-0.05, a * 1.15, -k * 0.03);
        const edge = smooth(N / 2, N / 2 - 0.7, Math.abs(k));
        o.scale.setScalar(Math.max(0.001, edge * smooth(-0.1, 0.5, since) * (0.86 + near * 0.2)));
      });
    },
  };
}

// ------------------------------------------------------------------ insights: the pop-up book
async function insights(st, ws, names) {
  const { mat, solid, tex, picture } = ws, g = new THREE.Group();
  const machines = files(st.canvas.dataset.models), pics = await Promise.all(files(st.canvas.dataset.pics).map(picture));
  const W = 1.5, D = 2.05, cover = mat("#1f45b8", 0.5, 0.05), paper = mat("#f4f1e8", 0.85);
  for (const s of [-1, 1]) {
    const c = solid(new THREE.BoxGeometry(W + 0.08, 0.045, D + 0.14).translate((s * (W + 0.08)) / 2, 0.022, 0), cover);
    g.add(c);
    // the block of pages swells towards the spine
    const block = new THREE.BoxGeometry(W, 0.16, D, 24, 1, 1).translate((s * W) / 2, 0.08, 0), p = block.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)) / W;
      if (p.getY(i) > 0.01) p.setY(i, leaf(x));
    }
    block.computeVertexNormals();
    const b = solid(block, paper, { ink: 40 });
    b.position.y = 0.045;
    g.add(b);
  }
  function leaf(x) {
    return 0.05 + 0.14 * Math.sin(Math.min(1, x * 5.5) * 1.5708) - 0.05 * x + 0.02 * Math.sin(x * 3.1416);
  }
  const page = (i, side) =>
    tex(660, 900, (x, t) => {
      x.fillStyle = "#fbf9f3";
      x.fillRect(0, 0, 660, 900);
      const img = pics[i % pics.length];
      x.fillStyle = "#1f45b8";
      x.fillRect(60, 60, 90, 8);
      if (side < 0) {
        x.fillStyle = "#0b1a3a";
        x.font = "700 38px system-ui, sans-serif";
        const ar = document.documentElement.dir === "rtl", words = (names[i % names.length] || "").split(" "), lines = [""];
        x.textAlign = ar ? "right" : "left";
        words.forEach((q) => (x.measureText(lines[lines.length - 1] + " " + q).width > 520 ? lines.push(q) : (lines[lines.length - 1] += (lines[lines.length - 1] ? " " : "") + q)));
        lines.slice(0, 4).forEach((l, k) => x.fillText(l, ar ? 600 : 60, 130 + k * 48));
        if (img) {
          const k = Math.max(540 / img.width, 300 / img.height), w = 540 / k, h = 300 / k;
          x.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 60, 330, 540, 300);
        }
      }
      x.fillStyle = "#c8cfdb";
      for (let k = side < 0 ? 12 : 0; k < 17; k++) x.fillRect(60, 130 + k * 44, k % 6 === 5 ? 300 : 540, 9);
      t.needsUpdate = true;
    });
  // a sheet that lies on the block, or turns over it; bent in code
  const SX = 20;
  const sheet = (map, side) => {
    const geo = new THREE.PlaneGeometry(1, D - 0.06, SX, 1), o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.8, side }));
    o.receiveShadow = true;
    return o;
  };
  const lay = (o, k) => {
    // k = 0 lies on the right, 1 on the left; between the two it stands up and curls
    const p = o.geometry.attributes.position, a = k * Math.PI, curl = Math.sin(a);
    let x = 0, y = 0;
    const q = [];
    for (let i = 0; i <= SX; i++) {
      const s = i / SX, flat = leaf(s) + 0.052, t = a + curl * (0.75 - s * 1.5) * 0.8;
      if (i) (x += (Math.cos(t) * W) / SX), (y += (Math.sin(t) * W) / SX);
      const m = smooth(0, 0.22, curl);
      q.push([lerp((k < 0.5 ? 1 : -1) * s * (W - 0.02), x, m), lerp(flat, flat * (1 - m) + y + 0.1, m)]);
    }
    for (let i = 0; i < p.count; i++) {
      const c = Math.round(o.geometry.attributes.uv.getX(i) * SX), [px, py] = q[o.userData.flip ? SX - c : c];
      p.setXYZ(i, px, py, -(o.geometry.attributes.uv.getY(i) - 0.5) * (D - 0.06));
    }
    p.needsUpdate = true;
    o.geometry.computeVertexNormals();
  };
  const maps = names.slice(0, machines.length).map((_, i) => [page(i, -1), page(i, 1)]), n = maps.length;
  const L = sheet(maps[0][0], THREE.FrontSide), R = sheet(maps[0][1], THREE.FrontSide), A = sheet(maps[0][1], THREE.FrontSide), B = sheet(maps[1 % n][0], THREE.FrontSide);
  // left-hand pages are read from the outer edge to the spine
  L.userData.flip = B.userData.flip = true;
  [L, R, A, B].forEach((o) => {
    o.frustumCulled = false;
    g.add(o);
  });
  lay(L, 1);
  lay(R, 0);
  A.visible = B.visible = false;
  // the machines
  const pops = [];
  const load = async (i) => {
    const gltf = await loadModel(machines[i]), m = gltf.scene, box = new THREE.Box3(), bb = new THREE.Box3();
    m.updateMatrixWorld(true);
    m.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.userData?.kind === "shadow") return void (o.visible = false);
      box.union(bb.setFromObject(o));
    });
    const { lines } = st.dress(m);
    lines.forEach((l) => (l.visible = false));
    m.traverse((o) => o.isMesh && o.visible && !o.material.transparent && (o.castShadow = true));
    const c = box.getCenter(new V()), s = box.getSize(new V()), k = Math.min(1.75 / Math.hypot(s.x, s.z), 1.5 / s.y), rig = new THREE.Group();
    m.scale.setScalar(k);
    m.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    rig.add(m);
    rig.position.y = 0.2;
    rig.visible = false;
    g.add(rig);
    pops[i] = { rig, run: animator(m) };
  };
  await load(0);
  // the others follow while the first one is being looked at
  machines.slice(1).reduce((p, _, i) => p.then(() => load(i + 1)), new Promise((r) => setTimeout(r, 1500))).catch(() => {});
  let since = st.reduced ? 3 : -0.5, now = 0, next = 0, phase = 0, wait = 0;
  return {
    g,
    radius: 1.92,
    centre: new V(0, 0.66, 0),
    az: 0.42,
    el: 0.42,
    sway: 0.24,
    picks: [g],
    name: () => names[now],
    pick: () => document.querySelector(`.jart[href$="${st.canvas.dataset.slugs.split(",")[now]}"]`)?.click(),
    tick(t, dt) {
      since += dt;
      const show = phase ? 1 - smooth(0, 0.55, phase) : back((since - 1.1) / 0.9);
      pops.forEach((p, i) => {
        if (!p) return;
        let k = i === now ? show : 0;
        if (phase && i === next) k = back((phase - 1.35) / 0.8);
        if (phase && next === now) k = show;
        p.rig.visible = k > 0.004;
        p.rig.scale.set(lerp(0.75, 1, k), Math.max(0.001, k), lerp(0.75, 1, k));
        if (p.rig.visible) p.run(t, dt);
      });
      if (st.reduced || since < 2) return;
      if (!phase) {
        wait += dt;
        if (wait > 6 && pops[(now + 1) % machines.length] && machines.length > 1) {
          next = (now + 1) % machines.length;
          A.material.map = maps[now][1];
          B.material.map = maps[next][0];
          R.material.map = maps[next][1];
          phase = 0.001;
          wait = 0;
          A.visible = B.visible = true;
        } else return;
      }
      phase += dt;
      const k = smooth(0.35, 1.45, phase);
      lay(A, k);
      lay(B, k);
      A.visible = k < 0.999;
      B.visible = k > 0.001;
      if (phase > 1.5 && L.material.map !== maps[next][0]) (L.material.map = maps[next][0]), (A.visible = B.visible = false);
      if (phase > 2.2) (now = next), (phase = 0);
    },
  };
}

const SCENES = { partners, branches, careers, contact, downloads, insights };

export async function cover(st, tip) {
  const { canvas, scene, u, reduced, camera } = st, kind = canvas.dataset.cover;
  camera.fov = 26;
  const ws = workshop(st), list = [...canvas.parentElement.querySelectorAll(".cv-names li")], names = list.map((l) => l.textContent);
  // the visitor may change the language while the cover is running
  new MutationObserver(() => list.forEach((l, i) => (names[i] = l.textContent))).observe(canvas.parentElement.querySelector(".cv-names"), { childList: true, subtree: true, characterData: true });
  const s = await SCENES[kind](st, ws, names);
  const rig = new THREE.Group();
  rig.add(s.g, st.floor(s.radius * 0.98));
  scene.add(rig);
  // drag to turn, point to learn more, click to go there
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hover = -1, down = null, yaw = 0, want = 0, vel = 0, idle = 9;
  const find = () => {
    ndc.set((st.pointer.px / st.w) * 2 - 1, -(st.pointer.py / st.h) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(s.picks, true).find((x) => !x.object.isLine);
    for (let o = h?.object; o; o = o.parent) if (s.picks.includes(o)) return s.picks.indexOf(o);
    return -1;
  };
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointermove", (e) => {
    if (down) {
      const dx = e.clientX - down.x;
      down.x = e.clientX;
      down.moved += Math.abs(dx);
      vel = dx * 0.005;
      want = clamp(want + vel, -1.1, 1.1);
      idle = 0;
      return;
    }
    if (!FINE) return;
    hover = find();
    canvas.style.cursor = hover >= 0 ? "pointer" : "grab";
    tip(hover >= 0 ? s.name(hover) || "" : "", e);
  });
  canvas.addEventListener("pointerleave", () => ((hover = -1), tip("")));
  canvas.addEventListener("pointerdown", (e) => {
    down = { x: e.clientX, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    tip("");
  });
  canvas.addEventListener("pointerup", () => {
    const d = down;
    down = null;
    if (!d || d.moved > 6) return;
    const i = find();
    if (i >= 0) s.pick(i);
  });
  canvas.addEventListener("pointercancel", () => (down = null));

  const top = 3;
  let build = reduced || s.build === false ? FAR : -0.3, draw = reduced ? FAR : -0.2, live = 0;
  return (t, dt) => {
    live += dt;
    ws.lights();
    if (!reduced) {
      draw = draw > 90 || draw > top ? FAR : draw + dt * (top / 1.2);
      if (live > 0.5 && build !== FAR) build = build > top ? FAR : build + dt * (top / 1.5);
      if (build === FAR && ws.inks.length) ws.inks.splice(0).forEach((l) => l.removeFromParent());
    }
    u.uDraw.value = draw;
    u.uBuild.value = build;
    idle += dt;
    if (!down) {
      want = clamp(want + vel * dt * 30, -1.1, 1.1);
      vel *= Math.exp(-dt * 4);
      if (idle > 2.5) want = damp(want, reduced ? 0 : Math.sin(t * 0.22) * s.sway, 1.2, dt);
    }
    yaw = damp(yaw, want + (reduced ? 0 : st.pointer.x * 0.1), down ? 18 : 4, dt);
    rig.rotation.y = yaw;
    rig.updateMatrixWorld();
    s.tick(t, dt, down ? -1 : hover);
    const narrow = st.w <= 820;
    st.frame(s.centre, s.radius, narrow ? { cx: 0.5, cy: 0.285, w: 0.96 * (s.wide || 1), h: 0.44 } : { cx: 0.735, cy: 0.52, w: 0.52 * (s.wide || 1), h: 0.86 }, s.az, s.el - (reduced ? 0 : st.pointer.y * 0.03));
  };
}
