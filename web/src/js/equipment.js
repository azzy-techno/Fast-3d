// The equipment viewer on every service page: a real model with its drawing inside.
//  - arrives as a drawing, then gets built from the ground up
//  - X-ray lens under the pointer, drag to turn, "open up" to take it apart
//  - scrolling through the anatomy section opens it and walks through its parts
import { THREE, TAU, FAR, clamp, lerp, damp, smooth, loadModel, animator, pause } from "./stage.js";

const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;

/** Points spread evenly over a mesh's surface, coloured like it: the scan of the model. */
function pointCloud(st, meshes, total) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  const jobs = meshes.map((m) => {
    const P = m.geometry.attributes.position, I = m.geometry.index, s = m.getWorldScale(new THREE.Vector3()), cum = [];
    let sum = 0;
    for (let i = 0; i < I.count; i += 3) {
      a.fromBufferAttribute(P, I.getX(i)).multiply(s);
      b.fromBufferAttribute(P, I.getX(i + 1)).multiply(s);
      c.fromBufferAttribute(P, I.getX(i + 2)).multiply(s);
      cum.push((sum += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length()));
    }
    return { m, P, I, cum, sum };
  });
  const all = jobs.reduce((n, j) => n + j.sum, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...st.u },
    vertexShader: "attribute vec3 tone;varying vec3 vC,vW;uniform float uPx,uTime;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vC=tone;vec4 mv=viewMatrix*w;gl_PointSize=uPx*(1.9+.5*sin(uTime*3.+position.x*40.))*(6./-mv.z);gl_Position=projectionMatrix*mv;}",
    fragmentShader: `varying vec3 vC,vW;uniform float uBuild,uDraw,uSplit,uNight;uniform vec4 uLens;uniform vec3 uGlow,uInkColor;
      void main(){if(vW.y>uDraw||length(gl_PointCoord-.5)>.5)discard;
      float s=vW.x*.82+vW.z*.57-uSplit;
      float on=max(step(uBuild,vW.y),1.-step(0.,s));
      if(uLens.z>1.)on=max(on,1.-step(uLens.z,distance(gl_FragCoord.xy,uLens.xy)));
      if(on<.5)discard;
      float hot=smoothstep(-.3,0.,s)*step(s,0.);
      gl_FragColor=vec4(mix(mix(uInkColor,vC,.55),uGlow*1.3,hot),.9);\n#include <colorspace_fragment>\n}`,
  });
  for (const { m, P, I, cum, sum } of jobs) {
    const n = Math.round((total * sum) / all);
    if (!n) continue;
    const pos = new Float32Array(n * 3), tone = new Float32Array(n * 3), col = m.material.color || new THREE.Color("#8fd6ff");
    for (let k = 0; k < n; k++) {
      const r = Math.random() * sum;
      let lo = 0, hi = cum.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        cum[mid] < r ? (lo = mid + 1) : (hi = mid);
      }
      let u = Math.random(), v = Math.random();
      if (u + v > 1) (u = 1 - u), (v = 1 - v);
      a.fromBufferAttribute(P, I.getX(lo * 3));
      b.fromBufferAttribute(P, I.getX(lo * 3 + 1)).sub(a);
      c.fromBufferAttribute(P, I.getX(lo * 3 + 2)).sub(a);
      a.addScaledVector(b, u).addScaledVector(c, v).toArray(pos, k * 3);
      col.toArray(tone, k * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("tone", new THREE.BufferAttribute(tone, 3));
    const pts = new THREE.Points(g, mat);
    pts.renderOrder = 3;
    m.add(pts);
  }
}

function glowSprite(color) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.25, color);
  g.addColorStop(1, "transparent");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  s.renderOrder = 5;
  return s;
}

export async function equipment(st) {
  const { canvas, scene, u, reduced } = st;
  const key = canvas.dataset.model;
  const box = canvas.closest(".rig");
  const anat = box?.querySelector(".anat");
  const gltf = await loadModel(canvas.dataset.src);
  const model = gltf.scene;
  await pause();
  model.updateMatrixWorld(true);

  // ---- parts, anchors and sizes
  const parts = new Map(), nodes = [], anchors = [], fx = [];
  const partFor = (id) => {
    if (!parts.has(id)) parts.set(id, { id, hi: { value: 0 }, dim: { value: 0 } });
    return parts.get(id);
  };
  model.traverse((n) => {
    const d = n.userData;
    if (d.explode) nodes.push({ n, p0: n.position.clone(), off: new THREE.Vector3(...d.explode), part: partFor(d.part || n.name) });
    if (d.kind === "callout") anchors.push(n);
    if (d.kind === "fx") fx.push(n);
  });
  const ownerOf = (o) => {
    for (let p = o; p; p = p.parent) if (p.userData.explode) return nodes.find((x) => x.n === p);
    return null;
  };
  const meshes = [];
  const closed = new THREE.Box3(), open = new THREE.Box3(), bb = new THREE.Box3();
  model.traverse((o) => {
    if (!o.isMesh || o.material.userData.kind === "shadow") return;
    meshes.push(o);
    bb.setFromObject(o);
    closed.union(bb);
    open.union(bb.clone().translate(ownerOf(o)?.off || new THREE.Vector3()));
  });
  const { lines } = st.dress(model, { partOf: (o) => ownerOf(o)?.part || partFor("_") });
  const cc = closed.getCenter(new THREE.Vector3()), cs = closed.getSize(new THREE.Vector3()), oc = open.getCenter(new THREE.Vector3()), os = open.getSize(new THREE.Vector3());
  const flat = Math.hypot(cs.x, cs.z) / 2, k = 1 / Math.hypot(flat * 0.92, cs.y / 2);
  const R0 = Math.hypot(flat * 0.92, cs.y / 2) * k, R1 = Math.hypot((Math.hypot(os.x, os.z) / 2) * 0.86, os.y / 2) * k;
  const rig = new THREE.Group();
  model.scale.setScalar(k);
  model.position.set(-cc.x * k, 0, -cc.z * k);
  rig.add(model, st.floor(flat * k));
  scene.add(rig);
  const H = cs.y * k, top = H + 0.12;
  const maxY = Math.max(0.01, ...nodes.map((p) => p.off.y));

  if (key === "d3") {
    rig.updateMatrixWorld(true);
    pointCloud(st, meshes, FINE ? 30000 : 16000);
    lines.forEach((l) => (l.visible = false));
  }

  // ---- effects
  const effects = [], links = [];
  for (const n of fx) {
    const d = n.userData;
    if (d.fx === "link") {
      const a = n.position.clone(), b = new THREE.Vector3(d.to[0], d.to[1], d.to[2]), mid = a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + 0.55);
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: u.uTime, uGlow: u.uGlow, uInkColor: u.uInkColor, uOn: { value: 1 }, uS: { value: links.length * 0.27 } },
        vertexShader: "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "varying vec2 vU;uniform float uTime,uOn,uS;uniform vec3 uGlow,uInkColor;void main(){float a=fract(vU.x*1.-uTime*.35+uS),b=fract(-vU.x*1.-uTime*.27+uS*2.);float p=smoothstep(.86,1.,a)+smoothstep(.9,1.,b);gl_FragColor=vec4(mix(uInkColor,uGlow*1.2,p),(.32+p)*uOn);\n#include <colorspace_fragment>\n}",
      });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 40, 0.016, 6), m);
      tube.renderOrder = 4;
      model.add(tube);
      links.push(m.uniforms.uOn);
      continue;
    }
    const e = st.fx(d.fx, { radius: d.radius || 1, height: d.height || 1 });
    const host = (d.attach && nodes.find((x) => x.n.name === d.attach)?.n) || model;
    e.position.copy(n.position);
    host.add(e);
    effects.push({ kind: d.fx, on: e.on });
    if (d.fx === "sparks") {
      const s = glowSprite("#ffb35c");
      s.position.copy(n.position);
      model.add(s);
      effects.push({ kind: "flash", s });
    }
  }
  const animate = animator(model);

  // ---- numbered balloons with leader lines, as on an assembly drawing
  const items = anat ? [...anat.querySelectorAll("[data-part]")] : [];
  const layer = box?.querySelector(".balloons"), svg = layer?.querySelector("svg");
  const marks = items.map((li, i) => {
    const n = anchors.find((a) => a.userData.id === li.dataset.part);
    const host = nodes.find((x) => x.n.name === li.dataset.part);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "balloon";
    b.innerHTML = `<i>${i + 1}</i><b></b>`;
    b.setAttribute("aria-label", li.textContent.trim());
    layer?.append(b);
    const ln = document.createElementNS("http://www.w3.org/2000/svg", "path"), dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", "3");
    svg?.append(ln, dot);
    const pick = () => ((hold = i), (holdT = 4));
    b.addEventListener("click", () => {
      pick();
      if (openTo() < 0.4) manual = 1;
      sync();
    });
    b.addEventListener("pointerenter", pick);
    li.addEventListener("pointerenter", pick);
    li.addEventListener("click", pick);
    return { li, b, ln, dot, p0: n?.position.clone() || new THREE.Vector3(), host, part: host?.part || null, x: 0, y: 0 };
  });

  // ---- controls
  let mode = FINE ? "xray" : "built", manual = 0, hold = -1, holdT = 0, active = -1, cur = -2;
  const ctl = box?.querySelector(".rig-ctl");
  const sync = () => {
    ctl?.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    ctl?.querySelector("[data-open]")?.setAttribute("aria-pressed", String(manual === 1));
    canvas.dataset.mode = mode;
    st.redraw?.();
  };
  ctl?.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.mode) mode = b.dataset.mode;
    if (b.hasAttribute("data-open")) manual = manual ? 0 : 1;
    sync();
  });
  sync();

  // ---- pointer: turn it, look inside it
  let yaw = 0, yawT = 0, tilt = 0, tiltT = 0, vel = 0, drag = null, idle = 9, over = false, lens = 0, lx = 0, ly = 0;
  const ring = box?.querySelector(".lens"), disc = box?.querySelector(".lens-bg");
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerenter", () => (over = true));
  canvas.addEventListener("pointerleave", () => (over = false));
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, t: e.pointerType };
    canvas.setPointerCapture(e.pointerId);
    box?.classList.add("turning");
    box?.classList.add("touched");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    vel = dx * 0.0075;
    yawT += vel;
    if (drag.t === "mouse") tiltT = clamp(tiltT + dy * 0.004, -0.28, 0.75);
    idle = 0;
  });
  const drop = () => {
    drag = null;
    box?.classList.remove("turning");
  };
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointercancel", drop);

  // ---- where we are in the page
  let top0 = 0, span = 1, vh = 1;
  const measure = () => {
    vh = innerHeight;
    if (!anat) return;
    const r = anat.getBoundingClientRect();
    top0 = r.top + scrollY;
    span = r.height;
  };
  st.onResize = measure;
  addEventListener("load", measure);
  measure();
  const progress = () => (anat ? clamp((scrollY - top0 + vh * 0.45) / (span - vh * 0.55)) : 0);
  let P = 0;
  const openTo = () => Math.max(manual, smooth(0.02, 0.24, P) * (1 - smooth(0.9, 0.995, P)));

  const REG = () => {
    const phone = st.w < 820;
    return phone
      ? [{ cx: 0.5, cy: 0.27, w: 0.98, h: 0.42 }, { cx: 0.5, cy: 0.36, w: 0.98, h: 0.56 }]
      : [{ cx: 0.725, cy: 0.52, w: 0.54, h: 0.84 }, { cx: 0.66, cy: 0.51, w: 0.66, h: 0.94 }];
  };
  const reg = {}, ctr = new THREE.Vector3(), wp = new THREE.Vector3(), t0 = performance.now();
  let e = 0, build = reduced ? FAR : -1, drawP = reduced ? FAR : -0.05, look = 0, live = false;

  return (t, dt) => {
    P = progress();
    const since = (performance.now() - t0) / 1000;
    // drawing first, then the build
    if (!reduced) {
      drawP = drawP > 90 ? drawP : drawP + dt * (top / 1.15) > top + 0.4 ? FAR : drawP + dt * (top / 1.15);
      u.uDraw.value = drawP;
      const goal = mode === "drawing" ? -0.1 : top + R1 * 2.4;
      if (since > 0.75) build = build > goal ? Math.max(goal, Math.min(build, top + R1 * 2) - dt * 3.4) : Math.min(goal, build + dt * (build < top ? top / 1.25 : 6));
      u.uBuild.value = mode !== "drawing" && build >= goal ? FAR : build;
    } else u.uBuild.value = mode === "drawing" ? -1 : FAR;
    u.uInk.value = damp(u.uInk.value, mode === "built" ? 0 : 0.0, 6, dt);

    // open / close: the top layers leave first
    e = damp(e, openTo(), reduced ? 1e3 : 7, dt);
    u.uOpen.value = e;
    for (const p of nodes) {
      const d = 0.34 * (1 - Math.max(0, p.off.y) / maxY), q = smooth(d, d + 0.66, e);
      p.n.position.copy(p.p0).addScaledVector(p.off, q);
      p.q = q;
    }
    animate(t, reduced ? 0 : dt);

    // which part is being explained
    holdT -= dt;
    if (holdT < 0) hold = -1;
    const n = marks.length, walk = P > 0.24 && P < 0.9 ? Math.min(n - 1, Math.floor(((P - 0.24) / 0.65) * n)) : -1;
    active = hold >= 0 ? hold : walk;
    if (active !== cur) {
      cur = active;
      marks.forEach((m, i) => {
        m.li.classList.toggle("on", i === active);
        m.li.classList.toggle("was", i < active);
        m.b.classList.toggle("on", i === active);
        if (i === active) m.b.lastChild.textContent = m.li.querySelector("b")?.textContent || "";
      });
      anat?.style.setProperty("--at", active < 0 ? 0 : (active + 1) / n);
    }
    const focus = active >= 0 ? marks[active].part : null;
    parts.forEach((p) => {
      p.hi.value = damp(p.hi.value, p === focus ? 1 : 0, 7, dt);
      p.dim.value = damp(p.dim.value, focus && p !== focus ? 1 : 0, 5, dt);
    });

    // turning: by hand, by itself when left alone, or towards the part being shown
    idle += dt;
    if (!drag) {
      yawT += vel * dt * 34;
      vel *= Math.exp(-dt * 4);
      if (focus && idle > 1.2) {
        const a = marks[active].p0, want = clamp(Math.atan2(a.x - cc.x, a.z - cc.z) * -0.35 + 0.2, -0.7, 0.7);
        yawT = damp(yawT, want + Math.round((yawT - want) / TAU) * TAU, 1.8, dt);
        tiltT = damp(tiltT, 0, 1.5, dt);
      } else if (idle > 2.6 && !over && !reduced) yawT += dt * 0.16;
    }
    yaw = damp(yaw, yawT, drag ? 18 : 6, dt);
    tilt = damp(tilt, tiltT, 8, dt);
    rig.rotation.y = yaw + (reduced ? 0 : st.pointer.x * 0.1);

    // framing: hero position -> anatomy position, wider as it opens
    look = smooth(0, 0.22, P);
    const [a, b] = REG();
    for (const q of ["cx", "cy", "w", "h"]) reg[q] = lerp(a[q], b[q], look);
    const r = lerp(R0, R1, e) * 1.02;
    ctr.set(0, lerp(cc.y, oc.y, e) * k + 0.02, 0);
    st.frame(ctr, r, reg, 0.62, 0.34 + tilt - (reduced ? 0 : st.pointer.y * 0.03));

    // X-ray lens
    const cxy = st.project(ctr), pr = Math.min(reg.w * st.w, reg.h * st.h) * 0.52;
    const near = Math.hypot(st.pointer.px - cxy.x, st.pointer.py - cxy.y) < pr;
    const want = FINE && mode === "xray" && over && near && !drag && build > top ? Math.min(st.w, st.h) * 0.135 : 0;
    lens = damp(lens, want, 9, dt);
    lx = damp(lx, st.pointer.px, 16, dt);
    ly = damp(ly, st.pointer.py, 16, dt);
    u.uLens.value.set(lx * st.ratio, (st.h - ly) * st.ratio, lens * st.ratio, 0);
    if (ring) {
      ring.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px)`;
      ring.style.setProperty("--r", lens.toFixed(1) + "px");
      ring.classList.toggle("on", want > 0);
      if (disc) {
        disc.style.transform = ring.style.transform;
        disc.style.setProperty("--r", (lens < 2 ? 0 : lens - 1).toFixed(1) + "px");
      }
      canvas.toggleAttribute("data-lens", want > 0);
    }
    const ink = key !== "d3" && (lens > 1 || u.uBuild.value !== FAR);
    if (lines[0] && lines[0].visible !== ink) lines.forEach((l) => (l.visible = ink));
    if (key === "d3") u.uSplit.value = mode === "xray" && !reduced ? Math.sin(t * 0.5 - 1.2) * 1.15 : mode === "xray" ? 0 : -FAR;

    // effects follow the state of the machine
    for (const f of effects) {
      if (f.kind === "flash") {
        const on = build > top && Math.sin(t * 1.7) > -0.3 ? 0.35 + Math.random() * 0.5 : 0;
        f.s.scale.setScalar(Math.max(0.001, on));
      } else if (f.kind === "mist") f.on.value = (1 - e) * (u.uBuild.value > top ? 1 : 0);
      else if (f.kind === "rain") f.on.value = smooth(0.25, 0.6, e);
      else if (f.kind === "sparks") f.on.value = build > top && Math.sin(t * 1.7) > -0.3 ? 1 : 0;
      else f.on.value = build > top ? 1 : 0;
    }
    links.forEach((l) => (l.value = (1 - e) * smooth(1.8, 2.6, since)));

    if (box) box.classList.toggle("inside", P > 0.02);

    // balloons
    const show = smooth(0.35, 0.75, e);
    if (layer) {
      layer.style.opacity = show.toFixed(2);
      layer.classList.toggle("armed", show > 0.5);
      if (show > 0.01) {
        const c0 = st.project(ctr);
        for (const m of marks) {
          wp.copy(m.p0);
          if (m.host) wp.addScaledVector(m.host.off, m.host.q || 0);
          model.localToWorld(wp);
          const p = st.project(wp);
          let dx = p.x - c0.x, dy = (p.y - c0.y) * 0.5;
          const l = Math.hypot(dx, dy) || 1, reach = st.w < 820 ? 30 : 58;
          const X = clamp(p.x + (dx / l) * reach, 22, st.w - 22), Y = clamp(p.y + (dy / l) * reach * 0.8, 84, st.h - 40);
          m.x = m.x ? damp(m.x, X, 14, dt) : X;
          m.y = m.y ? damp(m.y, Y, 14, dt) : Y;
          m.b.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`;
          m.b.classList.toggle("flip", m.x < c0.x);
          m.ln.setAttribute("d", `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${m.x.toFixed(1)} ${m.y.toFixed(1)}`);
          m.dot.setAttribute("cx", p.x.toFixed(1));
          m.dot.setAttribute("cy", p.y.toFixed(1));
        }
      }
    }
    if (!live && build > top) {
      live = true;
      box?.classList.add("built");
    }
  };
}
