// Shader-drawn photo rail. The page's own links stay in charge (scroll, drag, keyboard, lightbox);
// this canvas only paints each photo where its link is, on a curved wall that bends with speed,
// splits its colours when flung, and ripples under the pointer. Without WebGL2 the plain photos show.
const VERT = `#version 300 es
in vec2 a; uniform vec4 uRect; uniform vec2 uRes; uniform float uVel; out vec2 vUv; out float vX;
void main(){
  vec2 p = uRect.xy + a * uRect.zw;
  float n = p.x / uRes.x * 2. - 1.;
  float mid = uRes.y * .5;
  p.y = mid + (p.y - mid) * (.9 + .2 * n * n);
  p.x += sin(a.y * 3.14159) * uVel * -26.;
  vUv = a; vX = n;
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in float vX; out vec4 o;
uniform sampler2D uTex; uniform vec4 uRect; uniform vec2 uCover, uMouse; uniform float uVel, uHov, uTime, uDim;
vec2 cover(vec2 u){ return (u - .5) * uCover + .5; }
void main(){
  vec2 u = vUv; float asp = uRect.z / uRect.w;
  vec2 d = (u - uMouse) * vec2(asp, 1.); float l = length(d);
  float w = sin(l * 34. - uTime * 7.) * exp(-l * 5.5) * uHov;
  vec2 z = (u - .5) * (1. - .07 * uHov) + .5 + normalize(d + 1e-4) * w * .014;
  float s = uVel * .022;
  vec3 c = vec3(texture(uTex, cover(z + vec2(s, 0.))).r, texture(uTex, cover(z)).g, texture(uTex, cover(z - vec2(s, 0.))).b);
  c *= 1. - .3 * vX * vX; c += w * .22; c *= mix(1., .55, uDim);
  vec2 q = abs(u - .5) * uRect.zw - uRect.zw * .5 + 16.;
  float r = length(max(q, 0.)) - 16.;
  float a = 1. - smoothstep(-1., 1., r);
  o = vec4(c * a, a);
}`;

export function shaderRail(rail, canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
  if (!gl) return;
  const mk = (t, src) => {
    const s = gl.createShader(t);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, mk(gl.VERTEX_SHADER, VERT));
  gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("link");
  gl.useProgram(pr);
  const N = 14, v = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) v.push((x + i) / N, (y + j) / N);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(["uRect", "uRes", "uVel", "uCover", "uMouse", "uHov", "uTime", "uDim"].map((n) => [n, gl.getUniformLocation(pr, n)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const shots = [...rail.querySelectorAll(".shot")].map((el) => ({ el, img: el.querySelector("img"), tex: null, hov: 0, on: false, mx: 0.5, my: 0.5 }));
  for (const s of shots) {
    const up = () => {
      if (s.tex || !s.img.naturalWidth) return;
      s.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, s.img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      s.asp = s.img.naturalWidth / s.img.naturalHeight;
      s.el.classList.add("gl");
    };
    s.img.loading = "eager";
    s.img.decode?.().then(up, () => s.img.addEventListener("load", up));
    s.el.addEventListener("pointermove", (e) => {
      const r = s.el.getBoundingClientRect();
      s.mx = (e.clientX - r.left) / r.width;
      s.my = (e.clientY - r.top) / r.height;
      s.on = true;
    });
    s.el.addEventListener("pointerleave", () => (s.on = false));
    s.el.addEventListener("focus", () => (s.on = true));
    s.el.addEventListener("blur", () => (s.on = false));
  }
  let raf = 0, last = rail.scrollLeft, vel = 0, W = 0, H = 0;
  const size = () => {
    const k = Math.min(devicePixelRatio || 1, 1.75);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  new ResizeObserver(size).observe(canvas);
  size();
  const frame = (t) => {
    raf = requestAnimationFrame(frame);
    const x = rail.scrollLeft;
    vel += (Math.max(-1, Math.min(1, (x - last) / 42)) - vel) * 0.14;
    last = x;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const c = canvas.getBoundingClientRect(), any = shots.some((s) => s.on);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform1f(U.uVel, vel);
    gl.uniform1f(U.uTime, t / 1000);
    for (const s of shots) {
      if (!s.tex) continue;
      s.hov += ((s.on ? 1 : 0) - s.hov) * 0.1;
      s.dim = (s.dim || 0) + ((any && !s.on ? 1 : 0) - (s.dim || 0)) * 0.08;
      const r = s.el.getBoundingClientRect();
      if (r.right < c.left - 60 || r.left > c.right + 60) continue;
      const a = r.width / r.height;
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform4f(U.uRect, r.left - c.left, r.top - c.top, r.width, r.height);
      gl.uniform2f(U.uCover, s.asp > a ? a / s.asp : 1, s.asp > a ? 1 : s.asp / a);
      gl.uniform2f(U.uMouse, s.mx, s.my);
      gl.uniform1f(U.uHov, s.hov);
      gl.uniform1f(U.uDim, s.dim);
      gl.drawArrays(gl.TRIANGLES, 0, v.length / 2);
    }
  };
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) raf = requestAnimationFrame(frame);
  }).observe(canvas);
}
