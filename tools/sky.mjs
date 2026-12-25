// Renders the tour's skies: single-scattering atmosphere plus ray-marched volumetric clouds, on the GPU
// through the installed Chrome. One sun direction is shared by the picture, the Blender bakes and the
// real-time light in the browser.
//   public/tex/sky_<name>.webp    dome, zenith .. -6 degrees, stored as sqrt(linear / SKY_RANGE); no sun disc
//   _work/world_<name>.hdr        the same sky as light source for Blender (also without the sun)
//   _work/sky.json                sun direction and mean colours
//   node tools/sky.mjs [--preview] [--half] [--only dusk]
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import puppeteer from "puppeteer-core";

const HERE = path.resolve(import.meta.dirname, "..");
const WORK = path.resolve(HERE, "../_work");
const SKY_RANGE = 6;
const BOTTOM = 6;
const argv = process.argv.slice(2);
const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null;
const W = argv.includes("--try") ? 1024 : argv.includes("--half") ? 2048 : 4096, H = Math.round((W / 360) * (90 + BOTTOM));

// Direction towards the sun in Blender axes (x east, y north, z up): south-west, over the park and the sea.
const AZ = Math.atan2(-0.84, -0.54);
const SKIES = {
  sunset: { elev: 12.5, expo: 1.25, cover: 0.52, seed: 7, warm: 2.3, cirrus: 0.9 },
  dusk: { elev: 0.6, expo: 3.2, cover: 0.44, seed: 2, warm: 1.0, cirrus: 1.0 },
};

const FS = /* glsl */ `#version 300 es
precision highp float; precision highp int;
uniform vec3 uSun; uniform vec4 uTile; uniform vec2 uRes; uniform float uExpo, uCover, uSeed, uCirrus, uDusk, uWarm;
out vec4 o;
const float PI = 3.14159265, RE = 6371.0, RA = 6431.0;
const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3); const vec3 BO = vec3(0.65e-3, 1.88e-3, 0.085e-3);
const float BM = 5.2e-3;
float hash(vec3 p){ uvec3 q = uvec3(ivec3(floor(p)) + 100000); q = q*1664525u + 1013904223u; q.x += q.y*q.z; q.y += q.z*q.x; q.z += q.x*q.y; q ^= q >> 16u; q.x += q.y*q.z; return float(q.x)*(1.0/4294967295.0); }
vec3 hash3(vec3 p){ uvec3 q = uvec3(ivec3(floor(p)) + 100000); q = q*1664525u + 1013904223u; q.x += q.y*q.z; q.y += q.z*q.x; q.z += q.x*q.y; q ^= q >> 16u; q.x += q.y*q.z; q.y += q.z*q.x; q.z += q.x*q.y; return vec3(q)*(1.0/4294967295.0); }
float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float worley(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 1.0; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z); vec3 r = g + hash3(i+g) - f; d = min(d, dot(r,r)); } return 1.0 - sqrt(d); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; } return s/0.97; }
float wfbm(vec3 p){ return worley(p)*0.6 + worley(p*2.1+3.7)*0.28 + worley(p*4.3+9.1)*0.12; }
vec2 sph(vec3 ro, vec3 rd, float r){ float b = dot(ro,rd), c = dot(ro,ro)-r*r, h = b*b-c; if(h<0.0) return vec2(1e9,-1e9); h = sqrt(h); return vec2(-b-h,-b+h); }
vec3 depth2(vec3 p, vec3 d){ // optical depth towards the sun: rayleigh, mie, ozone
  float t = sph(p,d,RA).y; vec3 s = vec3(0); float dt = t/16.0;
  for(int i=0;i<16;i++){ float h = length(p+d*(float(i)+0.5)*dt)-RE; h = max(h, 0.0); s += vec3(exp(-h/8.0), exp(-h/1.2), max(0.0, 1.0-abs(h-25.0)/15.0))*dt; }
  return s; }
vec3 ext(vec3 od){ return exp(-(BR*od.x + BM*1.1*od.y + BO*od.z)); }
vec3 sunAt(vec3 p){ // sunlight reaching p, with a soft planet shadow
  float b = dot(p,uSun), h = sqrt(max(0.0, dot(p,p)-b*b)); float vis = b > 0.0 ? 1.0 : smoothstep(RE-6.0, RE+1.0, h);
  return ext(depth2(p,uSun)*uWarm)*vis*mix(1.0,1.28,step(1.01,uWarm)); }
vec3 atmosphere(vec3 ro, vec3 rd, float tmax){
  float t = min(sph(ro,rd,RA).y, tmax); vec2 g = sph(ro,rd,RE); if(g.x>0.0 && g.x<1e8) t = min(t,g.x);
  float mu = dot(rd,uSun), pr = 3.0/(16.0*PI)*(1.0+mu*mu), gg=0.78, pm = 3.0/(8.0*PI)*((1.0-gg*gg)*(1.0+mu*mu))/((2.0+gg*gg)*pow(1.0+gg*gg-2.0*gg*mu,1.5));
  vec3 od = vec3(0), sR = vec3(0), sM = vec3(0), ms = vec3(0); float prev = 0.0;
  for(int i=0;i<40;i++){ float a = (float(i)+1.0)/40.0; float te = t*a*a, dt = te-prev, tm = 0.5*(te+prev); prev = te;
    vec3 p = ro+rd*tm; float h = max(0.0,length(p)-RE); vec3 dn = vec3(exp(-h/8.0),exp(-h/1.2),max(0.0,1.0-abs(h-25.0)/15.0))*dt; od += dn*0.5;
    vec3 tr = ext(od), sl = sunAt(p); sR += tr*sl*dn.x; sM += tr*sl*dn.y; ms += tr*dn.x*(sl*0.5+vec3(0.10,0.12,0.17)*mix(1.0,0.35,uDusk)); od += dn*0.5; }
  return 20.0*(sR*BR*pr + sM*BM*pm + ms*BR*0.045); }
const float C0 = 1.15, C1 = 4.3;
float cloud(vec3 q, float h, bool fine){ // q: km on the ground plane, h: height fraction
  vec3 s = q + vec3(uSeed*7.3,0.0,uSeed*3.1);
  float big = fbm(vec3(s.x*0.085,1.0,s.z*0.085)), type = noise(vec3(s.x*0.19+40.0,2.0,s.z*0.19));
  float cov = smoothstep(1.0-uCover-0.09, 1.0-uCover+0.16, big);
  if(cov<=0.0) return 0.0;
  float top = mix(0.24,1.0,type*type*cov);
  float prof = smoothstep(0.0,0.05,h)*smoothstep(top,top*0.45,h);
  if(prof<=0.0) return 0.0;
  float b = wfbm(s*vec3(0.42,0.55,0.42))*0.68 + fbm(s*0.9)*0.42;
  float d = b*prof - (1.0-cov*0.62);
  d = smoothstep(0.0,0.2,d+0.15*prof*cov);
  if(d<=0.0) return 0.0;
  if(fine){ float e = wfbm(s*2.9)*0.5 + wfbm(s*8.5)*0.22 + fbm(s*7.0)*0.28; float er = mix(0.62,0.38,h); d = clamp(d - (1.0-e)*er*(1.0-d*0.55),0.0,1.0); }
  return d*mix(0.55,1.25,h); }
float hg(float mu,float g){ return (1.0-g*g)/(4.0*PI*pow(1.0+g*g-2.0*g*mu,1.5)); }
vec4 clouds(vec3 ro, vec3 rd, vec3 skyc, out float dist){
  dist = 1e3; if(rd.y < 0.002) return vec4(0,0,0,1);
  float t0 = sph(ro,rd,RE+C0).y, t1 = sph(ro,rd,RE+C1).y; t1 = min(t1, t0+34.0); if(t0>120.0) return vec4(0,0,0,1);
  const int N = 112; float dt = (t1-t0)/float(N); float mu = dot(rd,uSun);
  float t = t0 + dt*hash(vec3(gl_FragCoord.xy+uTile.xy,1.0)); vec3 L = vec3(0); float T = 1.0, wd = 0.0, ws = 0.0;
  vec3 zen = mix(vec3(0.24,0.38,0.72),vec3(0.05,0.065,0.15),uDusk);
  for(int i=0;i<N;i++){ vec3 p = ro+rd*t; float r = length(p); float h = (r-RE-C0)/(C1-C0); vec3 q = vec3(p.x,r-RE,p.z);
    float d = cloud(q,h,true);
    if(d>0.003){ float od = 0.0, st = 0.09; vec3 lp = q; for(int j=0;j<7;j++){ lp += uSun*st; st *= 1.55; float lh = (lp.y-C0)/(C1-C0); if(lh>1.0) break; od += cloud(lp, max(lh,0.0), j<3)*st; }
      vec3 sl = sunAt(p); float sig = 6.5; float a=1.0,bb=1.0,cc=1.0, e=0.0;
      for(int k=0;k<4;k++){ e += a*exp(-od*sig*bb)*mix(hg(mu,0.78*cc),hg(mu,-0.22*cc),0.42); a*=0.55; bb*=0.42; cc*=0.55; }
      float powder = 1.0-0.6*exp(-d*7.0);
      vec3 amb = mix(zen*0.24+skyc*0.12, zen*0.85+skyc*0.3, smoothstep(0.0,0.75,h)) ;
      vec3 S = 20.0*sl*e*powder*1.02 + amb*0.52*mix(1.0,0.8,uDusk);
      float at = exp(-d*sig*dt); L += T*(1.0-at)*S; wd += T*(1.0-at)*t; ws += T*(1.0-at); T *= at; if(T<0.01) break; }
    t += dt; }
  dist = ws>0.0 ? wd/ws : 1e3; return vec4(L,T); }
void main(){
  vec2 uv = (gl_FragCoord.xy + uTile.xy)/uRes; // y up
  vec3 acc = vec3(0);
  for(int s=0;s<2;s++){ vec2 u = uv + (s==0?vec2(-0.25):vec2(0.25))/uRes;
  float el = mix(-${BOTTOM.toFixed(1)},90.0,u.y)*PI/180.0, az = (0.5-u.x)*2.0*PI;
  vec3 rd = vec3(cos(az)*cos(el), sin(el), -sin(az)*cos(el)); // x east, y up, z south
  float under = max(0.0,-rd.y); vec3 rs = normalize(vec3(rd.x,max(rd.y,0.0006),rd.z));
  vec3 ro = vec3(0,RE+0.06,0); vec3 c = atmosphere(ro,rs,1e9);
  float mu = dot(rs,uSun);
  // high ice cloud: long streaks combed by the wind
  float tc = sph(ro,rs,RE+8.6).y; if(tc<260.0){ vec3 p = ro+rs*tc; vec2 q = p.xz*mat2(0.86,0.5,-0.5,0.86); vec3 w = vec3(fbm(vec3(p.xz*0.05,uSeed)),0.0,fbm(vec3(p.zx*0.06,uSeed+4.0)))*5.0;
    float f = fbm(vec3(q.x*0.055,q.y*0.34,uSeed*2.0)+w*0.55); float m = smoothstep(0.42,0.75,fbm(vec3(p.xz*0.028,uSeed+9.0)));
    float ci = smoothstep(0.44,0.86,f)*m*uCirrus; vec3 sl = sunAt(p); vec3 cc = 20.0*sl*(0.052+0.16*hg(mu,0.62)) + vec3(0.2,0.26,0.4)*0.2*(1.0-uDusk*0.7);
    float ap = exp(-tc/150.0); c = mix(c, mix(c,cc,ap), clamp(ci*0.8,0.0,0.85)); }
  float cd; vec4 cl = clouds(ro,rs,c,cd); if(cl.a<0.999){ vec3 air = atmosphere(ro,rs,cd); float ap = exp(-cd/52.0); vec3 cc = cl.rgb/(1.0-cl.a+1e-4); cc = cc*ap + c*(1.0-ap)*0.95; c = mix(c, cc, 1.0-cl.a); }
  // sea haze sitting on the horizon
  float hz = exp(-max(rs.y,0.0)*26.0); vec3 hc = mix(vec3(0.5,0.42,0.42),vec3(1.5,0.86,0.42),pow(max(0.0,mu*0.5+0.5),6.0)); hc = mix(hc, mix(vec3(0.07,0.055,0.1),vec3(0.46,0.17,0.07),pow(max(0.0,mu*0.5+0.5),7.0)),uDusk); c = mix(c,hc,hz*0.42);
  acc += c; }
  o = vec4(acc*0.5*uExpo,1.0);
}`;

const TRY = argv.includes("--try") ? argv[argv.indexOf("--try") + 1].split(",").map(Number) : null;
if (TRY) {
  const base = SKIES[only];
  for (const k of Object.keys(SKIES)) delete SKIES[k];
  for (const sd of TRY) SKIES[only + "_try" + sd] = { ...base, seed: sd };
}
const page = `<!doctype html><body><script>
window.run=(FS,W,H,u)=>{const c=document.createElement('canvas');const g=window.g||(window.g=c.getContext('webgl2',{powerPreference:'high-performance'}));
g.getExtension('EXT_color_buffer_float');const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(x));return x};
if(!window.p){const p=window.p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,'#version 300 es\\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}'));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));
const T=window.T=256;const tx=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA32F,T,T);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tx,0);g.viewport(0,0,T,T);}
g.useProgram(p);const U=n=>g.getUniformLocation(p,n);g.uniform3fv(U('uSun'),u.sun);g.uniform2f(U('uRes'),W,H);for(const k of ['uExpo','uCover','uSeed','uCirrus','uDusk','uWarm'])g.uniform1f(U(k),u[k]);g.uniform4f(U('uTile'),u.x,u.y,0,0);
g.drawArrays(g.TRIANGLES,0,3);const a=new Float32Array(T*T*4);g.readPixels(0,0,T,T,g.RGBA,g.FLOAT,a);const h=new Uint16Array(T*T*3);for(let i=0;i<T*T;i++)for(let k=0;k<3;k++)h[i*3+k]=Math.min(65535,Math.sqrt(Math.max(0,a[i*4+k])/16)*65535);
let s='';const b=new Uint8Array(h.buffer);for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s)};
</script>`;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
function writeHdr(file, w, h, d) {
  const out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const r = d[i * 3], g = d[i * 3 + 1], b = d[i * 3 + 2], m = Math.max(r, g, b);
    if (m < 1e-32) continue;
    const e = Math.ceil(Math.log2(m)), s = 256 / Math.pow(2, e);
    out[i * 4] = Math.min(255, r * s);
    out[i * 4 + 1] = Math.min(255, g * s);
    out[i * 4 + 2] = Math.min(255, b * s);
    out[i * 4 + 3] = e + 128;
  }
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`), out]));
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--force_high_performance_gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"], protocolTimeout: 120000 });
const tab = await browser.newPage();
await tab.setContent(page);
const infoFile = path.join(WORK, "sky.json");
const info = JSON.parse(fs.readFileSync(infoFile, "utf8"));
const rad = Math.PI / 180;
for (const [name, c] of Object.entries(SKIES)) {
  if (only && !TRY && only !== name) continue;
  const el = c.elev * rad;
  const sun = [Math.cos(AZ) * Math.cos(el), Math.sin(AZ) * Math.cos(el), Math.sin(el)];
  const lin = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y += 256)
    for (let x = 0; x < W; x += 256) {
      const s = await tab.evaluate((FS, W, H, u) => window.run(FS, W, H, u), FS, W, H, { sun: [sun[0], sun[2], -sun[1]], x, y, uExpo: c.expo, uCover: c.cover, uSeed: c.seed, uCirrus: c.cirrus, uWarm: c.warm, uDusk: name.startsWith("dusk") ? 1 : 0 });
      const b = Buffer.from(s, "base64"), a = new Uint16Array(b.buffer, b.byteOffset, b.length / 2);
      for (let j = 0; j < 256 && y + j < H; j++)
        for (let i = 0; i < 256 && x + i < W; i++)
          for (let k = 0; k < 3; k++) lin[((H - 1 - y - j) * W + x + i) * 3 + k] = (a[(j * 256 + i) * 3 + k] / 65535) ** 2 * 16;
    }
  const raw = Buffer.alloc(W * H * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = clamp(Math.sqrt(lin[i] / SKY_RANGE)) * 255 + 0.5;
  if (TRY) {
    for (let i = 0; i < raw.length; i++) {
      const x = lin[i] * 0.75;
      raw[i] = 255 * clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)) ** (1 / 2.2);
    }
    (globalThis.sheet ??= []).push(await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer());
    continue;
  }
  const img = sharp(raw, { raw: { width: W, height: H, channels: 3 } });
  await img.clone().webp({ quality: 91, smartSubsample: true, effort: 5 }).toFile(path.join(HERE, `public/tex/sky_${name}.webp`));

  const w2 = 1024, h2 = 512, world = new Float32Array(w2 * h2 * 3), q = W / w2;
  const mean = [0, 0, 0], hor = [0, 0, 0], horS = [0, 0, 0];
  let n = 0, nh = 0, ns = 0;
  for (let y = 0; y < h2; y++) {
    const e = 90 - ((y + 0.5) / h2) * 180;
    for (let x = 0; x < w2; x++) {
      const az = (0.5 - (x + 0.5) / w2) * 2 * Math.PI;
      const sy = clamp(Math.floor(((90 - Math.max(e, 0.2)) / (90 + BOTTOM)) * H), 0, H - 1);
      const o = (sy * W + Math.floor((x + 0.5) * q)) * 3, i = (y * w2 + x) * 3, t = clamp(-e / 8);
      const wgt = e > 0 ? Math.sin(e * rad) * Math.cos(e * rad) : 0;
      const near = Math.abs(Math.atan2(Math.sin(az - AZ), Math.cos(az - AZ))) < 0.35;
      for (let k = 0; k < 3; k++) {
        const s = lin[o + k];
        world[i + k] = s * (1 - t) + [0.2, 0.17, 0.14][k] * (name.startsWith("dusk") ? 0.3 : 1) * t;
        mean[k] += s * wgt;
        if (e > 0.5 && e < 4) hor[k] += s;
        if (e > 0.5 && e < 5 && near) horS[k] += s;
      }
      n += wgt;
      if (e > 0.5 && e < 4) nh++;
      if (e > 0.5 && e < 5 && near) ns++;
    }
  }
  writeHdr(path.join(WORK, `world_${name}.hdr`), w2, h2, world);
  const f = (a, m) => a.map((v) => +(v / m).toFixed(3));
  info[name] = { rot_z: 0, sun_dir: sun, elev: c.elev, sky: f(mean, n), horizon: f(hor, nh), horizonSun: f(horS, ns), three: [sun[0], sun[2], -sun[1]].map((v) => +v.toFixed(4)) };
  console.log(name, JSON.stringify(info[name]));
}
await browser.close();
if (TRY) {
  const n = sheet.length;
  await sharp({ create: { width: 2 * W + 6, height: Math.ceil(n / 2) * (H + 6), channels: 3, background: "#f0f" } }).composite(sheet.map((input, i) => ({ input, left: (i % 2) * (W + 6), top: (i >> 1) * (H + 6) }))).jpeg({ quality: 88 }).toFile(path.join(WORK, "shots/skytry_" + only + ".jpg"));
  process.exit(0);
}
fs.writeFileSync(infoFile, JSON.stringify(info, null, 1));

if (argv.includes("--preview")) {
  const tiles = [];
  for (const n of Object.keys(SKIES)) {
    const { data, info: m } = await sharp(path.join(HERE, `public/tex/sky_${n}.webp`)).resize(1900).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i++) {
      const x = ((data[i] / 255) ** 2 * SKY_RANGE) * 0.75;
      data[i] = 255 * clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)) ** (1 / 2.2);
    }
    tiles.push(await sharp(data, { raw: { width: m.width, height: m.height, channels: m.channels } }).png().toBuffer());
  }
  const mh = (await sharp(tiles[0]).metadata()).height;
  await sharp({ create: { width: 1900, height: mh * 2 + 8, channels: 3, background: "#f0f" } }).composite(tiles.map((input, i) => ({ input, left: 0, top: i * (mh + 8) }))).jpeg({ quality: 85 }).toFile(path.join(WORK, "shots/sky.jpg"));
}
