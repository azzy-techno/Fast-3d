// Entry point for every 3D canvas: the FAST Tower, the equipment viewer, the globe and the page covers.
import { THREE, TAU, FAR, clamp, lerp, damp, smooth, makeStage, loadModel, animator, pause } from "./stage.js";
import { equipment } from "./equipment.js";
import LAND from "./land.json";

const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;

// a small label that follows the pointer over 3D things
let tipEl;
const tip = (text, e) => {
  if (!tipEl) {
    tipEl = document.createElement("div");
    tipEl.className = "tip3d";
    document.body.append(tipEl);
  }
  tipEl.classList.toggle("on", !!text);
  if (text) {
    tipEl.textContent = text;
    tipEl.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  }
};

// ------------------------------------------------------------------ tower
// Mirror glass: every pane reflects a sky, a skyline and the sun with a slightly different tilt.
// A pane turns clear when its floor opens; at night most of them are lit from inside.
const GLASS_DECL = /* glsl */ `
varying vec2 vPan; uniform float uGlass, uFloor, uLobby;
float pane(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 mirrored(vec3 d, float n) {
  float y = d.y;
  vec3 c = mix(mix(vec3(.74, .88, 1.), vec3(.08, .29, .76), smoothstep(0., .62, y)), mix(vec3(.05, .13, .3), vec3(.008, .025, .08), smoothstep(0., .5, y)), n);
  float w = sin(d.x * 4.3 + d.z * 2.1 + y * 9.) * sin(d.z * 5.7 - d.x * 2.6 + y * 14.) + sin(d.x * 9. - d.z * 6. + y * 22.) * .4;
  c = mix(c, vec3(1.), smoothstep(.2, 1.3, w) * smoothstep(.04, .3, y) * .75 * (1. - n));
  float a = atan(d.z, d.x) * 9., b = pane(vec2(floor(a), 3.)), roof = .015 + .1 * b * b;
  c = mix(c, mix(vec3(.30, .47, .70) * (.85 + .3 * b), vec3(.02, .04, .09), n), smoothstep(roof + .03, roof - .03, y));
  return mix(c, mix(vec3(.34, .40, .46), vec3(.015, .03, .06), n), smoothstep(-.01, -.12, y));
}`;
// OPAQUE would pin the alpha to 1; the same program has to serve closed and open floors
const GLASS_OUT = /* glsl */ `
#undef OPAQUE
{
  vec2 pn = vec2(vPan.x * 64., (1. - vPan.y) * 6. + uFloor * 6.), id = floor(pn), q = fract(pn), w = fwidth(pn);
  float h = pane(id), h2 = pane(id + 17.3);
  vec3 N = normalize(inverseTransformDirection(normal, viewMatrix) + (vec3(h, h2, fract(h * 7.)) - .5) * .009);
  vec3 V = normalize(vW - cameraPosition), R = reflect(V, N);
  float f = pow(1. - clamp(dot(-V, N), 0., 1.), 3.);
  vec3 s = mirrored(normalize(R + vec3(0., .46, 0.)), uNight);
  vec3 tint = mix(vec3(.12, .37, .80), vec3(.16, .34, .42), uLobby);
  vec3 c = s * mix(tint, vec3(.8, .92, 1.), f * .7) * (.82 + .5 * f) + mix(vec3(0., .03, .13), vec3(0., .03, .06), uLobby) * (1. - uNight * .7);
  c *= .95 + .1 * h2;
  c *= mix(.74 + .52 * max(dot(normalize(N.xz), normalize(vec2(.9, .44))), 0.), 1., uNight);
  c += vec3(1., .95, .85) * pow(max(dot(normalize(R + vec3(0., .3, 0.)), normalize(vec3(.75, .42, .5))), 0.), 90.) * (.6 - uNight * .5);
  vec2 e = min(q, 1. - q), on = 1. - smoothstep(w * .4, w * 1.3 + .012, e);
  float line = max(on.x * (1. - smoothstep(.3, .7, w.x)), on.y * (1. - smoothstep(.3, .7, w.y)) * .8);
  c *= 1. - line * mix(.24, .5, uNight);
  // two panes high, in runs of a few bays: rooms, not a chequerboard
  vec2 rm = vec2(floor(pn.x / 3.) , floor(pn.y / 2.)), in2 = vec2(pn.x, fract(pn.y / 2.));
  float g = pane(rm + 5.1), g2 = pane(vec2(id.x, rm.y));
  float lit = step(g, mix(.34, 1., uLobby)) * step(g2, .86) * smoothstep(g * 1.6, g * 1.6 + .2, uNight) * smoothstep(.0, .1, in2.y) * (1. - .55 * in2.y);
  c = mix(c, mix(vec3(1.05, .6, .22), vec3(1.1, .82, .5), pane(rm)) * (.75 + .5 * g2) * (1. - line * .6), lit * .85);
  outgoingLight = c + uRim * f * .8;
  diffuseColor.a = mix(.07 + line * .3 + f * .25, 1., uGlass);
}`;
async function tower(st) {
  const { canvas, scene, camera, u, reduced } = st;
  const colors = (canvas.dataset.colors || "").split(",").map((c) => new THREE.Color(c));
  const rows = [...document.querySelectorAll(".floor")], tag = canvas.parentElement.querySelector(".stage-tag");
  const gltf = await loadModel(canvas.dataset.src);
  const model = gltf.scene;
  await pause();
  model.updateMatrixWorld(true);
  const N = 9, H = 3.1, Z0 = 5.1;
  const floors = Array.from({ length: N }, (_, i) => ({ n: model.getObjectByName("fl" + i), hi: { value: 0 }, dim: { value: 0 }, glass: { value: 1 }, gone: { value: 0 }, id: "f" + i, y: Z0 + i * H, x: 0, on: 0, color: colors[i] }));
  const roof = model.getObjectByName("roof");
  const inside = { id: "in", value: 1 };
  const floorOf = (o) => {
    for (let p = o; p; p = p.parent) {
      const f = floors.find((x) => x.n === p);
      if (f) return f;
    }
    return null;
  };
  const whole = { value: 1 };
  const GLASS = (f, i, lobby) => ({
    key: "pane" + i + lobby,
    prog: "pane",
    uniforms: { uGlass: f ? f.glass : whole, uFloor: { value: i }, uLobby: { value: lobby } },
    vdecl: "\nvarying vec2 vPan;",
    vbody: "\nvPan = uv;",
    decl: GLASS_DECL,
    out: GLASS_OUT,
  });
  // the stone fins and the ceiling of a floor crumble away in small blocks while it opens
  const FINS = (f, i) => ({ key: "fin" + i, prog: "fin", uniforms: { uGone: f.gone }, decl: "\nuniform float uGone;", out: "{ vec3 b = floor(vW * 24.); float g = fract(sin(dot(b, vec3(12.9898, 78.233, 37.719))) * 43758.5453); if (g < uGone) discard; outgoingLight += uGlow * smoothstep(.16, 0., g - uGone) * step(.001, uGone); }" });
  const { lines } = st.dress(model, {
    partOf: floorOf,
    expoOf: (o) => (floorOf(o) ? inside : null),
    extraOf: (o, m) => {
      const f = floorOf(o);
      const i = floors.indexOf(f);
      if (m.userData.kind === "facade") return GLASS(f, f ? i : 20, m.name === "facade_lobby" ? 1 : 0);
      return f && /^(fin_stone|groove|level_cap)$/.test(m.name) ? FINS(f, i) : null;
    },
  });
  // behind closed mirror glass nothing of a floor can be seen, so it is not drawn
  floors.forEach((f) => {
    f.inner = [];
    f.panes = [];
    f.n.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.name === "facade_glass") f.panes.push(o.material);
      else if (!/fin_stone|groove/.test(o.material.name)) f.inner.push(o);
    });
  });
  const k = 1 / 10;
  const rig = new THREE.Group();
  model.scale.setScalar(k);
  rig.add(model, st.floor(1.95));
  rig.children[1].position.y = -0.052;
  scene.add(rig);
  const animate = animator(model);
  const top = (Z0 + N * H + 4) * k;

  // the page leaves its latest word on the canvas, for when it speaks before the model has loaded
  let active = canvas.now?.["holo:active"]?.index ?? -1, room = canvas.now?.["holo:room"] || null, hover = -1, down = null;
  canvas.addEventListener("holo:active", (e) => {
    active = e.detail.index;
    if (active < 0) (idle = 9), (swing = 0); // closing up, it turns back to the view it opened with
  });
  canvas.addEventListener("holo:room", (e) => (room = e.detail));
  const ray = new THREE.Raycaster(), box = new THREE.Box3(), hit = new THREE.Vector3(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4();
  const pick = () => {
    ndc.set((st.pointer.px / st.w) * 2 - 1, -(st.pointer.py / st.h) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.ray.applyMatrix4(inv.copy(model.matrixWorld).invert());
    let best = -1, near = Infinity;
    floors.forEach((f, i) => {
      const p = f.n.position;
      box.min.set(p.x - 8.25, p.y, p.z - 7.6);
      box.max.set(p.x + 8.25, p.y + H, p.z + 7.5);
      if (!ray.ray.intersectBox(box, hit)) return;
      const d = hit.distanceTo(ray.ray.origin);
      if (d < near) (near = d), (best = i);
    });
    return best;
  };
  const nameOf = (i) => rows.find((r) => +r.dataset.floor === i)?.querySelector(".floor-t")?.textContent || "";
  // it opens on the view from the corniche road and swings slowly past the front, never to the blank back
  let yaw = 1.18, yawT = 1.18, vel = 0, idle = 0, swing = 0;
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointermove", (e) => {
    if (down) {
      vel = (e.clientX - down.x) * 0.006;
      yawT += vel;
      down.moved += Math.abs(e.clientX - down.x);
      down.x = e.clientX;
      idle = 0;
      return;
    }
    if (!FINE) return;
    hover = pick();
    canvas.style.cursor = hover >= 0 ? "pointer" : "grab";
    tip(hover >= 0 ? `${String(hover + 1).padStart(2, "0")}  ${nameOf(hover)}` : "", e);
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
    const i = pick(), row = rows.find((r) => +r.dataset.floor === i);
    if (!row) return;
    // a floor that is already open leads to its page; a closed one opens first
    if (i === active) row.querySelector(".floor-t a")?.click();
    else canvas.dispatchEvent(new CustomEvent("tower:pick", { bubbles: true, detail: { index: i } }));
  });
  canvas.addEventListener("pointercancel", () => (down = null));

  const ctr = new THREE.Vector3(), want = new THREE.Vector3(0, 1.78, 0), t0 = performance.now(), glow = u.uGlow.value, tint = new THREE.Color("#35c8f5");
  const free = [];
  let faded = "", noted = "";
  let r = 2.1, open = 0, hold = 0, build = reduced ? FAR : -0.4, draw = reduced ? FAR : -0.2, el = 0.34;
  return (t, dt) => {
    const since = (performance.now() - t0) / 1000;
    if (!reduced) {
      draw = draw > 90 || draw > top ? FAR : draw + dt * (top / 1.3);
      u.uDraw.value = draw;
      if (since > 0.7) build = build > top + 1 ? FAR : build + dt * (top / 1.7);
      u.uBuild.value = build;
      // once it is built nobody sees the drawing any more
      if (lines.length && build === FAR) lines.splice(0).forEach((l) => l.removeFromParent());
    }
    const any = active >= 0, solo = !canvas.closest(".run"), narrow = !solo && st.w <= 1000 && !!room;
    open = damp(open, any ? 1 : 0, 3.4, dt);
    // until one is chosen, the floors light up one after another, from the ground up
    const call = any || reduced ? -1 : Math.floor(t / 1.1) % N;
    inside.value = lerp(1.02, 0.86, st.night);
    let lift = 0;
    floors.forEach((f, i) => {
      const on = i === active;
      f.on = damp(f.on, on ? 1 : 0, on ? 4.2 : 6, dt);
      f.n.position.set(f.on * 4, f.y + lift, f.on * 5.4);
      lift += f.on * 3.6;
      f.hi.value = damp(f.hi.value, i === hover ? 0.7 : i === call ? 0.3 : 0, 7, dt);
      f.dim.value = damp(f.dim.value, any && !on ? 0.26 : 0, 5, dt);
      f.glass.value = damp(f.glass.value, on ? 0 : 1, 5, dt);
      f.gone.value = clamp(f.on * 1.25 - 0.1, 0, 1.01);
    });
    roof.position.y = Z0 + N * H + lift;
    floors.forEach((f, i) => {
      const seen = u.uBuild.value !== FAR || f.on > 0.004 || (floors[i + 1]?.on ?? 0) > 0.004;
      if (seen !== f.seen) f.inner.forEach((o) => (o.visible = seen));
      f.seen = seen;
      const solid = f.glass.value > 0.985;
      if (solid !== f.solid) f.panes.forEach((m) => ((m.depthWrite = solid), (m.transparent = !solid)));
      f.solid = solid;
    });
    glow.lerp(any ? colors[active] : hover >= 0 ? colors[hover] : tint, 1 - Math.exp(-6 * dt));
    animate(t, reduced ? 0 : dt);

    idle += dt;
    if (!down) {
      yawT += vel * dt * 34;
      vel *= Math.exp(-dt * 4);
      if (any && idle > 1.5) yawT = damp(yawT, Math.round(yawT / TAU) * TAU + Math.sin(t * 0.25) * 0.12, 2.2, dt);
      else if (!any && !reduced && idle > 2 && hover < 0) {
        swing += dt;
        yawT = damp(yawT, Math.round((yawT - 0.6) / TAU) * TAU + 0.62 + 0.56 * Math.cos(swing * 0.17), 0.9, dt);
      }
    }
    yaw = damp(yaw, yawT, down ? 18 : 5, dt);
    rig.rotation.y = yaw + (reduced ? 0 : st.pointer.x * 0.08);

    hold = damp(hold, narrow && room.on ? 1 : 0, 5, dt);
    // the whole building at first; close on the open floor afterwards
    if (any) want.set(0.3, (Z0 + active * H + 2.2) * k, 0.42);
    else want.set(0, 1.72, 0);
    ctr.x = damp(ctr.x, want.x, 3.4, dt);
    ctr.y = damp(ctr.y || want.y, want.y, 3.4, dt);
    ctr.z = damp(ctr.z, want.z, 3.4, dt);
    r = damp(r, any ? 1.3 : 2.22, 3.4, dt);
    el = damp(el, any ? 0.44 : 0.3, 3, dt);
    let reg;
    if (solo) reg = { cx: 0.5, cy: 0.5, w: 1, h: 0.86 };
    else if (narrow && !room.side) {
      // on a phone the page says which strip of the screen is free: above the headline, later above the cards
      free[0] = free[0] === undefined ? room.deck[1] : damp(free[0], room.deck[1], 5, dt);
      const a = lerp(room.hero[0], room.deck[0], hold), b = lerp(room.hero[1], free[0], hold);
      // an open floor slides out to the right, so the view moves the other way to keep it in the middle
      const mid = lerp(0.5, st.rtl ? 0.56 : 0.44, open);
      reg = { cx: lerp(0.455, mid, hold), cy: (a + b) / 2 / st.h - lerp(0.026, 0, Math.max(open, hold)), w: lerp(1.12, 1.3, open), h: ((b - a) / st.h) * lerp(1.0, 1.36, open) };
    } else reg = { cx: lerp(0.735, 0.765, open), cy: lerp(0.53, 0.5, open), w: lerp(0.66, 0.6, open), h: lerp(0.98, 0.96, open) };
    // on a phone the building steps back while text scrolls over it
    const gone = smooth(0.12, 0.42, scrollY / innerHeight);
    const fade = narrow ? (1 - 0.86 * gone * (1 - hold)).toFixed(2) : "";
    if (fade !== faded) canvas.style.opacity = faded = fade;
    const note = narrow ? clamp(1 - gone * 2).toFixed(2) : "";
    if (tag && note !== noted) tag.style.opacity = noted = note;
    st.frame(ctr, r, reg, 0.6, el - (reduced ? 0 : st.pointer.y * 0.03));
  };
}

// ------------------------------------------------------------------ globe
const ll = (lat, lon, r = 1) => {
  const ph = ((90 - lat) * Math.PI) / 180, th = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));
};
function globe(st) {
  const { scene, camera, canvas, u, reduced } = st;
  const places = JSON.parse(canvas.dataset.points || "[]");
  const home = JSON.parse(canvas.dataset.home || '{"lat":26.43,"lon":50.1}');
  const g = new THREE.Group();
  scene.add(g);
  camera.fov = 45;
  camera.position.set(0, 0, 3.05);
  st.onResize = () => (camera.position.z = st.w / st.h < 0.9 ? 3.05 / (st.w / st.h / 0.9) : 3.05);
  const H = ll(home.lat, home.lon);
  const uni = { uTime: u.uTime, uNight: u.uNight, uPx: u.uPx, uHit: { value: new THREE.Vector3(0, 9, 0) }, uHome: { value: H }, uH: { value: 1 } };

  // sea and air: a lit sphere with a soft rim
  const FRES = "varying vec3 vN,vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}";
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.992, 64, 48), new THREE.ShaderMaterial({ uniforms: uni, vertexShader: FRES, fragmentShader: "varying vec3 vN,vV;uniform float uNight;void main(){float f=pow(1.-max(dot(vN,vV),0.),2.4);float l=max(dot(vN,normalize(vec3(.5,.7,.6))),0.);vec3 day=mix(vec3(.84,.91,.985),vec3(1.),l);vec3 ngt=mix(vec3(.018,.045,.1),vec3(.05,.12,.25),l);vec3 c=mix(day,ngt,uNight);c=mix(c,mix(vec3(.36,.62,.95),vec3(.2,.72,1.),uNight),f*.85);gl_FragColor=vec4(c,1.);}" })));
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: uni, vertexShader: FRES, fragmentShader: "varying vec3 vN,vV;uniform float uNight;void main(){float f=pow(max(dot(-vN,vV),0.),3.2);gl_FragColor=vec4(mix(vec3(.25,.55,.95),vec3(.2,.7,1.),uNight),f*mix(.75,1.1,uNight));}" })));

  // land: dots that swell under the pointer and ripple outwards from Dammam
  const pos = new Float32Array((LAND.length / 2) * 3);
  for (let i = 0; i < LAND.length; i += 2) ll(LAND[i] / 10, LAND[i + 1] / 10, 1.001).toArray(pos, (i / 2) * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.add(
    new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: uni,
        vertexShader: "uniform vec3 uHit,uHome;uniform float uTime,uPx,uH;varying float vK,vF;void main(){float d=distance(position,uHit);float a=acos(clamp(dot(normalize(position),uHome),-1.,1.));float w=smoothstep(.16,0.,abs(a-mod(uTime*.42,2.6)))*(1.-smoothstep(.6,2.4,a));float s=smoothstep(.34,0.,d);vK=max(w,s);vec3 p=position*(1.+s*.035+w*.012);vec4 mv=modelViewMatrix*vec4(p,1.);vF=smoothstep(-.05,.25,dot(normalize(normalMatrix*normalize(position)),normalize(-mv.xyz)));gl_PointSize=uPx*uH*(.0092+.012*vK)/-mv.z;gl_Position=projectionMatrix*mv;}",
        fragmentShader: "varying float vK,vF;uniform float uNight;void main(){if(length(gl_PointCoord-.5)>.5||vF<.02)discard;vec3 c=mix(vec3(.13,.3,.72),vec3(.45,.68,1.),uNight);gl_FragColor=vec4(mix(c,mix(vec3(0.,.55,.92),vec3(.55,.92,1.),uNight),vK),vF*(.82+.18*vK));}",
      }),
    ),
  );

  // routes from the head office
  const curves = places.map((p, i) => {
    const P = ll(p.lat, p.lon), mid = H.clone().add(P).multiplyScalar(0.5).normalize().multiplyScalar(1 + H.distanceTo(P) * 0.42);
    const c = new THREE.QuadraticBezierCurve3(H, mid, P), hi = { value: 0 };
    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(c, 56, 0.0052, 6),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { uTime: u.uTime, uNight: u.uNight, uHi: hi, uS: { value: i * 0.37 } },
          vertexShader: "varying vec2 vU;uniform float uHi;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*uHi*.004,1.);}",
          fragmentShader: "varying vec2 vU;uniform float uTime,uNight,uHi,uS;void main(){float f=fract(vU.x-uTime*(.22+.2*uHi)+uS);float p=smoothstep(.72,1.,f);vec3 c=mix(vec3(.05,.42,.86),vec3(.21,.78,.96),uNight);gl_FragColor=vec4(mix(c,mix(vec3(0.,.2,.62),vec3(1.),uNight),p*.8),.3+.7*max(p,uHi*.6));}",
        }),
      ),
    );
    return { hi, v: P };
  });
  // pins with a pulse
  const pinGeo = new THREE.BufferGeometry(), pp = new Float32Array((places.length + 1) * 3), pk = new Float32Array(places.length + 1);
  [...places.map((p) => ll(p.lat, p.lon, 1.012)), H.clone().multiplyScalar(1.014)].forEach((v, i) => v.toArray(pp, i * 3));
  pk[places.length] = 2;
  pinGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pinGeo.setAttribute("kind", new THREE.BufferAttribute(pk, 1));
  const pins = new THREE.Points(
    pinGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: uni,
      vertexShader: "attribute float kind;varying float vK;uniform float uPx;void main(){vK=kind;vec4 mv=modelViewMatrix*vec4(position,1.);float f=dot(normalize(normalMatrix*normalize(position)),normalize(-mv.xyz));gl_PointSize=uPx*(26.+kind*8.)*step(.02,f);gl_Position=projectionMatrix*mv;}",
      fragmentShader: "varying float vK;uniform float uTime,uNight;void main(){float d=length(gl_PointCoord-.5)*2.;float sel=step(.5,vK)*step(vK,1.5);float core=1.-smoothstep(.2,.27,d);float w=fract(uTime*(.6+.5*sel));float ring=smoothstep(.09,0.,abs(d-mix(.25,.95,w)))*(1.-w);vec3 c=vK>1.5?vec3(.07,.72,.45):mix(mix(vec3(.02,.09,.24),vec3(1.),uNight),vec3(1.,.66,.1),sel);float a=max(core,ring*(.35+.65*step(.5,vK)));if(a<.02)discard;gl_FragColor=vec4(c,a);}",
    }),
  );
  pins.renderOrder = 5;
  g.add(pins);

  const cards = [...document.querySelectorAll("[data-globe-go]")];
  const nameOf = (i) => cards.find((c) => +c.dataset.globeGo === i)?.querySelector("b, h3")?.textContent || "";
  const face = (lat, lon) => ({ yaw: -((lon + 90) * Math.PI) / 180, pitch: (lat * Math.PI) / 180 });
  let { yaw, pitch } = face(home.lat + 6, home.lon - 22);
  let ty = yaw, tp = pitch, auto = true, drag = null, idle = 0, vx = 0, sel = -1, stop = 0, next = 2.5, over = -1;
  const mark = (i) => {
    sel = i;
    for (let j = 0; j < places.length; j++) pk[j] = j === i ? 1 : 0;
    pinGeo.attributes.kind.needsUpdate = true;
  };
  const go = (index, byUser) => {
    const p = places[index];
    if (!p) return;
    const f = face((p.lat + home.lat) / 2, (p.lon + home.lon) / 2);
    ty = f.yaw + Math.round((yaw - f.yaw) / TAU) * TAU;
    tp = clamp(f.pitch, -0.9, 0.9);
    vx = 0;
    if (byUser) (auto = false), (idle = 0);
    mark(index);
  };
  const tell = (i) => canvas.dispatchEvent(new CustomEvent("holo:at", { detail: { index: i } }));
  canvas.addEventListener("holo:go", (e) => go(e.detail.index, true));
  const wp = new THREE.Vector3(), nrm = new THREE.Vector3(), sph = new THREE.Sphere(new THREE.Vector3(), 1), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  const nearest = () => {
    let best = -1, bd = 24;
    curves.forEach((c, i) => {
      wp.copy(c.v).applyMatrix4(g.matrixWorld);
      nrm.copy(wp).normalize();
      if (nrm.dot(camera.position.clone().sub(wp).normalize()) < 0.05) return;
      const s = st.project(wp), d = Math.hypot(s.x - st.pointer.px, s.y - st.pointer.py);
      if (d < bd) (bd = d), (best = i);
    });
    return best;
  };
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    auto = false;
    tip("");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      vx = dx * 0.006;
      ty += vx;
      tp = clamp(tp + dy * 0.006, -1.1, 1.1);
      idle = 0;
      return;
    }
    over = nearest();
    canvas.style.cursor = over >= 0 ? "pointer" : "grab";
    tip(over >= 0 ? nameOf(over) : "", e);
    ndc.set((st.pointer.px / st.w) * 2 - 1, -(st.pointer.py / st.h) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectSphere(sph, hit)) uni.uHit.value.copy(g.worldToLocal(hit));
    else uni.uHit.value.set(0, 9, 0);
  });
  const end = () => {
    if (drag && drag.moved < 6) {
      const i = nearest();
      if (i >= 0) go(i, true), tell(i);
    }
    drag = null;
    canvas.style.cursor = "";
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerleave", () => (tip(""), uni.uHit.value.set(0, 9, 0)));
  return (t, dt) => {
    uni.uH.value = st.h;
    idle += dt;
    if (idle > 7) auto = true;
    if (auto && !drag && !reduced && places.length && (next -= dt) < 0) {
      next = 3.6;
      go(stop, false);
      tell(stop);
      stop = (stop + 1) % places.length;
    }
    if (!drag) {
      ty += vx * dt * 34;
      vx *= Math.exp(-dt * 3);
    }
    yaw = damp(yaw, ty, drag ? 16 : 3.6, dt);
    pitch = damp(pitch, tp, drag ? 16 : 3.6, dt);
    g.rotation.set(pitch, yaw, 0);
    g.updateMatrixWorld();
    curves.forEach((c, i) => (c.hi.value = damp(c.hi.value, i === sel ? 1 : 0, 6, dt)));
  };
}

export async function mount(canvas, { reduced = false } = {}) {
  const kind = canvas.dataset.holo;
  const st = makeStage(canvas, { reduced, reflections: kind !== "globe" });
  const tick = await (kind === "cover" ? (await import("./covers.js")).cover(st, tip) : kind === "tower" ? tower(st) : kind === "globe" ? globe(st) : equipment(st));
  await pause();
  st.resize();
  tick(0, 0.016);
  await pause();
  await st.renderer.compileAsync(st.scene, st.camera).catch(() => {});
  st.run(tick);
  requestAnimationFrame(() => canvas.classList.add("is-live"));
}
