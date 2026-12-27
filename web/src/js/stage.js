// Shared 3D stage: renderer, baked-light materials, the "drawing" that lives inside every model,
// GPU particle effects, framing and the render loop. Loaded only when a 3D canvas nears the viewport.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export { THREE };
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const isDark = () => document.documentElement.dataset.theme === "dark";
const COARSE = matchMedia("(pointer: coarse)").matches;
const FAR = 1e4;

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const loadModel = (url) => loader.loadAsync(url);
/** Let the page breathe between heavy steps. */
export const pause = () => new Promise((r) => setTimeout(r, 0));

// ------------------------------------------------------------------ shader pieces
const VERT_DECL = "#include <common>\nvarying vec3 vW;\nvarying vec3 vL;";
const VERT_BODY = "#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;\nvL = transformed;";
const FRAG_DECL = /* glsl */ `#include <common>
varying vec3 vW; varying vec3 vL;
uniform float uBuild, uOpen, uExpo, uHi, uDim, uNight, uTime, uSplit;
uniform vec4 uLens; uniform vec3 uGlow, uTint, uRim;
float gBuild, gLens, gSplit;`;
// the solid only exists below the build plane, outside the X-ray lens, and on its side of the scan plane
const FRAG_CUT = /* glsl */ `#include <clipping_planes_fragment>
gBuild = uBuild - vW.y + sin(vW.x * 11.) * sin(vW.z * 11.) * .02;
gLens = distance(gl_FragCoord.xy, uLens.xy) - uLens.z;
gSplit = vW.x * .82 + vW.z * .57 - uSplit;
if (gBuild < 0. || (uLens.z > 1. && gLens < 0.) || gSplit < 0.) discard;`;
const FRAG_LIGHT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
  vec3 bk = vec3(.5);
  #ifdef BAKED
    bk = vColor.rgb * vColor.rgb * 4.;
    bk = mix(bk, max(bk, vec3(.5)), uOpen * .55);
  #endif
  irradiance = bk * PI * uExpo * uTint;
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * clamp(dot(bk, vec3(.6)) + .1, 0., 1.);
#endif`;
const FRAG_OUT = /* glsl */ `
{
  float fr = 0.;
  #ifdef STANDARD
    fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.6);
  #endif
  outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.33))) * mix(vec3(1.02), uTint, .4), uDim * .72);
  outgoingLight *= 1. - uDim * mix(.0, .45, uNight);
  outgoingLight += uRim * fr + uGlow * uHi * (.16 + fr * .9);
  float edge = smoothstep(.2, 0., gBuild) + smoothstep(.055, 0., gSplit) * step(-900., uSplit);
  if (uLens.z > 1.) edge += smoothstep(5., 0., gLens) * .9;
  outgoingLight += uGlow * edge * 1.5;
}
#include <opaque_fragment>`;

export function makeStage(canvas, { reduced = false, reflections = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const full = Math.min(devicePixelRatio || 1, COARSE ? 1.6 : 1.75);
  let ratio = full;
  renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene();
  if (reflections) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    pm.dispose();
  }
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 400);
  const accent = new THREE.Color(getComputedStyle(canvas).getPropertyValue("--ac").trim() || "#35c8f5");
  const u = {
    uBuild: { value: reduced ? FAR : -1 },
    uDraw: { value: reduced ? FAR : -1 },
    uOpen: { value: 0 },
    uExpo: { value: 1 },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uRim: { value: new THREE.Color(0, 0, 0) },
    uGlow: { value: accent.clone() },
    uNight: { value: isDark() ? 1 : 0 },
    uLens: { value: new THREE.Vector4(-FAR, -FAR, 0, 0) },
    uSplit: { value: -FAR },
    uTime: { value: 0 },
    uInk: { value: 0 },
    uInkColor: { value: new THREE.Color() },
    uPx: { value: ratio },
  };
  const NONE = { value: 0 };
  const st = {
    canvas,
    renderer,
    scene,
    camera,
    reduced,
    accent,
    u,
    w: 1,
    h: 1,
    rtl: document.documentElement.dir === "rtl",
    pointer: { x: 0, y: 0, px: 0, py: 0, inside: false },
    night: isDark() ? 1 : 0,
    get ratio() {
      return ratio;
    },
  };

  /** Teach any built-in material the cut planes, baked light, rim light and highlight. */
  st.patch = (mat, { baked = false, part = null, expo = null, extra = null } = {}) => {
    const p = part || { hi: NONE, dim: NONE };
    if (baked) mat.defines = { ...(mat.defines || {}), BAKED: "" };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uHi: p.hi, uDim: p.dim }, expo ? { uExpo: expo } : null, extra?.uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", VERT_DECL + (extra?.vdecl || "")).replace("#include <project_vertex>", VERT_BODY + (extra?.vbody || ""));
      let f = s.fragmentShader.replace("#include <common>", FRAG_DECL + (extra?.decl || "")).replace("#include <clipping_planes_fragment>", FRAG_CUT);
      if (baked) f = f.replace("#include <color_fragment>", "");
      f = f.replace("#include <lights_fragment_maps>", FRAG_LIGHT).replace("#include <opaque_fragment>", (extra?.out || "") + FRAG_OUT);
      s.fragmentShader = f;
    };
    mat.customProgramCacheKey = () => `fast${baked ? "-b" : ""}${extra?.prog ?? extra?.key ?? ""}`;
    return mat;
  };

  // the drawing: hard edges only, visible where the solid is not
  st.ink = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...u },
    vertexShader: "varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: /* glsl */ `
      varying vec3 vW; uniform float uBuild, uDraw, uInk, uSplit, uNight; uniform vec4 uLens; uniform vec3 uInkColor, uGlow;
      void main(){
        if (vW.y > uDraw) discard;
        float inLens = uLens.z > 1. ? 1. - smoothstep(uLens.z - 2., uLens.z, distance(gl_FragCoord.xy, uLens.xy)) : 0.;
        float bare = step(uBuild, vW.y), cut = 1. - step(uSplit, vW.x * .82 + vW.z * .57);
        float a = max(max(inLens, bare), max(cut, uInk));
        if (a < .02) discard;
        float tip = smoothstep(.35, 0., uDraw - vW.y);
        vec3 c = mix(mix(uInkColor, uGlow, tip), vec3(.62, .9, 1.), inLens);
        gl_FragColor = vec4(c, mix(a * mix(.62, .8, uNight) + tip * .3, .34, inLens));
        #include <colorspace_fragment>
      }`,
  });

  const screens = new Map();
  /** A small animated control-screen picture for monitors and HMIs. */
  const screenTexture = () => {
    if (screens.size) return screens.get(0);
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 160;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const x = c.getContext("2d"), hex = "#" + accent.getHexString();
    st.drawScreen = (time) => {
      x.fillStyle = "#07172b";
      x.fillRect(0, 0, 256, 160);
      x.fillStyle = "rgba(255,255,255,.12)";
      x.fillRect(10, 10, 110, 60);
      x.fillRect(132, 10, 114, 60);
      x.fillRect(10, 82, 236, 68);
      x.fillStyle = hex;
      for (let i = 0; i < 8; i++) x.fillRect(18 + i * 12, 64 - (18 + Math.sin(time * 1.3 + i) * 14 + 14), 7, 18 + Math.sin(time * 1.3 + i) * 14 + 14);
      x.strokeStyle = "#8ee6ff";
      x.lineWidth = 3;
      x.beginPath();
      for (let i = 0; i <= 44; i++) x.lineTo(16 + i * 5, 118 + Math.sin(i * 0.4 + time * 2) * 14 + Math.sin(i * 0.13 - time) * 9);
      x.stroke();
      x.strokeStyle = "#3ddc97";
      x.lineWidth = 7;
      x.beginPath();
      x.arc(189, 48, 24, Math.PI, Math.PI + Math.PI * (0.62 + Math.sin(time * 0.8) * 0.2));
      x.stroke();
      t.needsUpdate = true;
    };
    st.drawScreen(0);
    screens.set(0, t);
    return t;
  };

  /** Swap the exported materials under `root` for stage materials. partOf(mesh) returns { hi, dim } uniforms. */
  st.dress = (root, { partOf = () => null, expoOf = () => null, extraOf = () => null } = {}) => {
    const cache = new Map();
    const lines = [];
    root.traverse((o) => {
      if (o.isLineSegments) return void ((o.material = st.ink), (o.renderOrder = 3), lines.push(o));
      if (!o.isMesh) return;
      const src = o.material, ex = src.userData || {}, kind = ex.kind || "", part = partOf(o), expo = expoOf(o), extra = extraOf(o, src);
      const key = src.uuid + "|" + (part?.id ?? "") + "|" + (expo?.id ?? "") + "|" + (extra?.key ?? "");
      let m = cache.get(key);
      if (!m) {
        const baked = !!o.geometry.attributes.color && !["emit", "glass", "water", "screen", "sign", "facade"].includes(kind);
        const opt = { baked, part, expo, extra };
        if (kind === "shadow") m = st.shadow(o);
        else if (kind === "emit") {
          const c = src.emissive && src.emissive.getHex() ? src.emissive.clone() : src.color.clone();
          m = st.patch(new THREE.MeshBasicMaterial({ color: c.multiplyScalar(1.5) }), opt);
        } else if (kind === "screen") m = st.patch(new THREE.MeshBasicMaterial({ map: o.geometry.attributes.uv ? screenTexture() : null, color: o.geometry.attributes.uv ? 0xffffff : 0x1b4a7a }), opt);
        else if (kind === "facade") m = st.patch(new THREE.MeshLambertMaterial({ color: src.color, transparent: true }), opt);
        else if (kind === "glass" || kind === "water") {
          m = st.patch(new THREE.MeshStandardMaterial({ color: src.color, roughness: 0.06, metalness: 0.1, transparent: true, opacity: kind === "water" ? 0.78 : 0.16, depthWrite: false, envMapIntensity: 1.5 }), opt);
        } else {
          m = st.patch(new THREE.MeshStandardMaterial({ color: src.color, roughness: ex.rough ?? src.roughness, metalness: Math.min(0.85, ex.metal ?? src.metalness), vertexColors: baked, side: ex.side === "double" ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), opt);
        }
        m.name = src.name;
        cache.set(key, m);
      }
      o.material = m;
      if (kind === "glass" || kind === "water" || kind === "facade") o.renderOrder = 2;
      if (kind === "shadow") o.renderOrder = -1;
    });
    return { materials: [...cache.values()], lines };
  };

  /** Contact shadow baked into the floor's vertices, drawn as darkness only. */
  st.shadow = (mesh) => {
    const c = mesh.geometry.attributes.color;
    let ref = 0;
    for (let i = 0; i < c.count; i += 3) ref = Math.max(ref, c.getX(i));
    mesh.geometry.computeBoundingSphere();
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uRef: { value: ref * ref }, uNight: u.uNight, uBuild: u.uBuild, uR: { value: mesh.geometry.boundingSphere.radius } },
      vertexShader: "attribute vec4 color;varying float vS;varying vec2 vP;uniform float uRef,uR;void main(){vS=1.-clamp(color.r*color.r/uRef,0.,1.);vP=position.xz/uR;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying float vS;varying vec2 vP;uniform float uNight,uBuild;void main(){float f=1.-smoothstep(.35,.7,length(vP));gl_FragColor=vec4(mix(vec3(.05,.1,.22),vec3(0.),uNight),vS*f*mix(.62,.85,uNight)*smoothstep(0.,.5,uBuild));}",
    });
  };

  // ------------------------------------------------------------------ particles, moved entirely on the GPU
  const FX = {
    mist: { n: 90, size: 60, alpha: 0.13, color: ["#ffffff", "#9fd8ff"], pos: "float a=s.x*6.283;float r=uRad*sqrt(s.y)*(1.+f*.5);p+=vec3(cos(a)*r+sin(uTime*.6+s.x*9.)*.12*f,f*uHgt,sin(a)*r);fade=sin(f*3.1416);" , speed: 0.22 },
    rain: { n: 260, size: 5, alpha: 0.85, color: ["#1d7fd8", "#b9e4ff"], pos: "float a=s.x*6.283;float r=uRad*sqrt(s.y);p+=vec3(cos(a)*r,-f*f*uHgt,sin(a)*r);fade=1.-smoothstep(.85,1.,f);", speed: 0.7 },
    spray: { n: 150, size: 5, alpha: 0.9, color: ["#1d7fd8", "#d6efff"], pos: "float a=s.x*6.283;float r=uRad*(.25+.75*s.y)*sqrt(f);p+=vec3(cos(a)*r,-f*uHgt,sin(a)*r);fade=1.-smoothstep(.7,1.,f);", speed: 0.8 },
    sparks: { n: 130, size: 7, alpha: 1, color: ["#ff7a1a", "#ffd27a"], pos: "float a=s.x*6.283;float v=.5+s.y*1.3;p+=vec3(cos(a)*v*f*.9,(1.1+s.z*1.2)*f-2.9*f*f,sin(a)*v*f*.9);if(p.y<.04)p.y=.04;fade=1.-f;", speed: 1.5 },
  };
  st.fx = (kind, { radius = 1, height = 1, scale = 1 } = {}) => {
    const d = FX[kind], n = Math.round(d.n * (COARSE ? 0.6 : 1)), seed = new Float32Array(n * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: u.uTime, uNight: u.uNight, uPx: u.uPx, uRad: { value: radius }, uHgt: { value: height }, uOn: { value: 1 }, uScale: { value: scale }, uA: { value: new THREE.Color(d.color[0]) }, uB: { value: new THREE.Color(d.color[1]) } },
      vertexShader: `attribute vec4 seed;uniform float uTime,uPx,uRad,uHgt,uScale;varying float vF;void main(){vec4 s=seed;float f=fract(uTime*${d.speed.toFixed(2)}*(.75+s.w*.5)+s.z);vec3 p=position;float fade=1.;${d.pos}vF=fade;vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=${d.size.toFixed(1)}*uPx*uScale*(.6+s.w*.8)*(9./max(1.,-mv.z));gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uA,uB;uniform float uNight,uOn;varying float vF;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,${kind === "mist" ? "0." : ".18"},d)*vF*${d.alpha.toFixed(2)}*uOn;if(a<.01)discard;gl_FragColor=vec4(mix(uA,uB,uNight),a);}`,
    });
    if (kind === "sparks") m.blending = THREE.NormalBlending;
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = 4;
    pts.on = m.uniforms.uOn;
    return pts;
  };

  /** Thin floor drawing: rings with ticks and a grid that fades out. r = radius in model units. */
  st.floor = (r) => {
    const p = [];
    const ring = (q, n = 96) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
        p.push(Math.cos(a) * q, 0, Math.sin(a) * q, Math.cos(b) * q, 0, Math.sin(b) * q);
      }
    };
    ring(r * 1.12);
    ring(r * 1.18);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU, q = r * (i % 6 ? 1.21 : 1.27);
      p.push(Math.cos(a) * r * 1.18, 0, Math.sin(a) * r * 1.18, Math.cos(a) * q, 0, Math.sin(a) * q);
    }
    for (let i = -10; i <= 10; i++) {
      const k = (i / 10) * r * 2.6, e = r * 2.6;
      p.push(k, 0, -e, k, 0, e, -e, 0, k, e, 0, k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uInkColor: u.uInkColor, uR: { value: r }, uNight: u.uNight, uDraw: u.uDraw },
      vertexShader: "varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 vP;uniform vec3 uInkColor;uniform float uR,uNight,uDraw;void main(){float d=length(vP)/uR;float a=(1.-smoothstep(.7,2.1,d))*mix(.2,.26,uNight)*smoothstep(-.2,1.,uDraw);if(d>1.1&&d<1.3)a*=1.7;gl_FragColor=vec4(uInkColor,a);\n#include <colorspace_fragment>\n}",
    });
    const o = new THREE.LineSegments(g, m);
    o.position.y = -0.004;
    o.renderOrder = -2;
    return o;
  };

  // ------------------------------------------------------------------ theme: day studio <-> night studio
  const DAY = { expo: 1.0, tint: new THREE.Color(1, 0.99, 0.975), rim: 0, env: 0.95, ink: new THREE.Color("#1c3fae") };
  const NIGHT = { expo: 0.52, tint: new THREE.Color(0.74, 0.88, 1.2), rim: 0.62, env: 0.75, ink: new THREE.Color("#86d8ff") };
  st.applyNight = (n) => {
    u.uNight.value = n;
    u.uExpo.value = lerp(DAY.expo, NIGHT.expo, n);
    u.uTint.value.copy(DAY.tint).lerp(NIGHT.tint, n);
    u.uRim.value.copy(accent).lerp(new THREE.Color("#8fd6ff"), 0.45).multiplyScalar(lerp(0.05, NIGHT.rim, n));
    u.uInkColor.value.copy(DAY.ink).lerp(NIGHT.ink, n);
    scene.environmentIntensity = lerp(DAY.env, NIGHT.env, n);
  };
  st.applyNight(st.night);

  // ------------------------------------------------------------------ framing
  /** Put a sphere (centre c, radius r) inside a region of the canvas: { cx, cy, w, h } as fractions. */
  const dir = new THREE.Vector3(), tgt = new THREE.Vector3();
  st.frame = (c, r, region, az, el, fill = 1) => {
    const px = Math.min(region.w * st.w, region.h * st.h) * 0.5 * fill;
    const dist = (r * (st.h / 2)) / (Math.tan((camera.fov * Math.PI) / 360) * Math.max(40, px));
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    tgt.copy(c);
    camera.position.copy(tgt).addScaledVector(dir, dist);
    camera.near = Math.max(0.05, dist - r * 6);
    camera.far = dist + r * 12;
    camera.lookAt(tgt);
    const cx = st.rtl ? 1 - region.cx : region.cx;
    camera.setViewOffset(st.w, st.h, (0.5 - cx) * st.w, (0.5 - region.cy) * st.h, st.w, st.h);
  };
  const v3 = new THREE.Vector3();
  /** World point -> CSS pixels inside the canvas. */
  st.project = (p) => {
    v3.copy(p).project(camera);
    return { x: (v3.x * 0.5 + 0.5) * st.w, y: (-v3.y * 0.5 + 0.5) * st.h };
  };

  st.resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    st.w = w;
    st.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    st.onResize?.();
    st.redraw?.();
  };
  new ResizeObserver(st.resize).observe(canvas);
  const aim = (e) => {
    st.pointer.x = (e.clientX / innerWidth) * 2 - 1;
    st.pointer.y = (e.clientY / innerHeight) * 2 - 1;
    const r = canvas.getBoundingClientRect();
    st.pointer.px = e.clientX - r.left;
    st.pointer.py = e.clientY - r.top;
  };
  // a tap on a touch screen comes without any movement before it
  ["pointerdown", "pointermove"].forEach((t) => addEventListener(t, aim, { passive: true, capture: true }));

  // ------------------------------------------------------------------ loop, with resolution that adapts to the device
  st.run = (tick) => {
    let raf = 0, last = 0, t = 0, visible = false, slow = 0, count = 0, good = 0, wait = 3, since = 99;
    // Sharpness gives way only when the motion really suffers, and comes back once the device has caught its breath.
    // Below one point per pixel of the screen everything looks out of focus, so that is kept for the slowest machines.
    const adapt = (avg) => {
      const low = Math.min(full, avg > 38 ? 0.8 : 1);
      let next = ratio;
      since++;
      if (avg > 24) {
        good = 0;
        next = Math.min(ratio, Math.max(low, ratio * 0.82));
        if (next < ratio) wait = since < 6 ? Math.min(60, wait * 3) : 3; // it had only just come back: too much for this device, try much later
      } else if (avg < 18 && ratio < full && ++good >= wait) {
        good = 0;
        next = Math.min(full, ratio * 1.25);
        since = 0;
      }
      if (Math.abs(next - ratio) < 0.01) return;
      ratio = next;
      renderer.setPixelRatio(ratio);
      u.uPx.value = ratio;
      st.resize();
    };
    const step = (dt) => {
      t += dt;
      u.uTime.value = t;
      const n = damp(st.night, isDark() ? 1 : 0, reduced ? 1e3 : 3.2, dt);
      if (Math.abs(n - st.night) > 1e-4) st.applyNight((st.night = n));
      tick(t, dt);
      if (st.drawScreen && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) st.drawScreen(t);
    };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const raw = now - last;
      last = now;
      if (raw < 200 && t > 3) {
        slow += raw;
        if (++count === 50) {
          adapt(slow / count); // before drawing: a canvas that changes size is empty until it is drawn again
          slow = count = 0;
        }
      }
      step(clamp(raw / 1000, 0.001, 0.05));
      renderer.render(scene, camera);
    };
    const settle = () => {
      for (let i = 0; i < 90; i++) step(0.05);
      renderer.render(scene, camera);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (!visible || document.hidden) return;
      if (reduced) return settle();
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    new IntersectionObserver(([e]) => ((visible = e.isIntersecting), sync()), { rootMargin: "80px" }).observe(canvas);
    document.addEventListener("visibilitychange", sync);
    st.redraw = () => reduced && visible && settle();
    if (reduced) new MutationObserver(() => st.redraw()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  };
  return st;
}

/** Everything a model can do on its own: fans turn, cartons travel, cameras pan, robots reach. */
export function animator(root) {
  const jobs = [];
  root.traverse((n) => {
    const d = n.userData;
    if (!d) return;
    const p0 = n.position.clone();
    if (d.spin) {
      const ax = new THREE.Vector3(d.spin[0], d.spin[1], d.spin[2]);
      jobs.push((t, dt) => n.rotateOnAxis(ax, d.spin[3] * dt));
    }
    if (d.sway) jobs.push((t) => (n.rotation.z = Math.sin(t * d.sway[1] * TAU) * d.sway[0]));
    if (d.pan) jobs.push((t) => (n.rotation.y = Math.sin(t * d.pan[1] * TAU * 0.5) * d.pan[0]));
    if (d.bob) jobs.push((t) => (n.position.y = p0.y + Math.sin(t * d.bob[1] * TAU) * d.bob[0]));
    const travel = d.conveyor || d.drive;
    if (travel) {
      const [a, b, v] = travel;
      jobs.push((t) => {
        const k = (((p0.x - a) / (b - a) + (t * v) / (b - a)) % 1 + 1) % 1;
        n.position.x = lerp(a, b, k);
        n.scale.setScalar(Math.max(0.001, smooth(0, 0.05, k) * (1 - smooth(0.95, 1, k))));
      });
    }
    if (d.loop) {
      // rounded rectangle circuit: half sizes, speed, corner radius, start
      const [hx, hy, v, r, s0] = d.loop;
      const sx = hx - r, sy = hy - r, q = (Math.PI / 2) * r, len = 4 * sx + 4 * sy + 4 * q;
      jobs.push((t) => {
        let s = (((s0 + (t * v * 7) / len) % 1) + 1) % 1 * len;
        const legs = [[2 * sx, [-sx, -hy], 0], [q, [sx, -sy], -90], [2 * sy, [hx, -sy], 90], [q, [sx, sy], 0], [2 * sx, [sx, hy], 180], [q, [-sx, sy], 90], [2 * sy, [-hx, sy], 270], [q, [-sx, -sy], 180]];
        for (let i = 0; i < 8; i++) {
          const [l, c, a] = legs[i];
          if (s > l) {
            s -= l;
            continue;
          }
          let x, y, h;
          if (i % 2 === 0) {
            h = (a * Math.PI) / 180;
            x = c[0] + Math.cos(h) * s;
            y = c[1] + Math.sin(h) * s;
          } else {
            const an = (a * Math.PI) / 180 + s / r;
            x = c[0] + Math.cos(an) * r;
            y = c[1] + Math.sin(an) * r;
            h = an + Math.PI / 2;
          }
          n.position.set(x, p0.y, -y);
          n.rotation.y = v < 0 ? h + Math.PI : h;
          break;
        }
      });
    }
    if (d.robot) {
      const c = (t) => (t * 0.16) % 1;
      const f = {
        base: (t) => (n.rotation.y = Math.sin(c(t) * TAU) * 0.75),
        shoulder: (t) => (n.rotation.x = 0.16 + Math.sin(c(t) * TAU * 2) * 0.2),
        elbow: (t) => (n.rotation.x = 0.3 + Math.sin(c(t) * TAU * 2 + 0.7) * 0.26),
        wrist: (t) => (n.rotation.x = -0.46 - Math.sin(c(t) * TAU * 2) * 0.2 - Math.sin(c(t) * TAU * 2 + 0.7) * 0.26),
      }[d.robot];
      if (f) jobs.push(f);
    }
  });
  return (t, dt) => jobs.forEach((j) => j(t, dt));
}

export { FAR };
