import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearMipmapLinearFilter, MultiplyBlending, NoBlending, SRGBColorSpace, ShaderMaterial, Vector3, type Texture } from "three";
import { U } from "../gfx/shared";
import { PropBuilder, type Rng } from "./build";
import { cityMaterial, TAIL } from "./facade";

/*
 * Everything small and repeated in the city: cars, people, lamps, trees, boats, birds. Moving things are
 * placed by the vertex shader from the clock, so thousands of them cost nothing on the processor.
 */

// iA: start x, z, heading x, z   iB: phase (m), speed (m/s), run length (m), seed
const PATH = /* glsl */ `
attribute vec4 iA, iB;
vec4 place( vec3 p, out vec3 nrm, vec3 n, out float seed ) {
  float s; vec2 h = iA.zw; seed = iB.w;
  #ifdef PED
    float L = iB.z, u = mod( iB.x + uTime * iB.y, 2.0 * L ); s = u < L ? u : 2.0 * L - u; if ( u >= L ) h = -h;
    float a = sin( ( iB.x + uTime * iB.y ) * 4.4 + seed * 20.0 ) * aM.w * step( 0.01, iB.y ); p.x += a * max( 0.95 - p.y, 0.0 ) * 0.62 * step( p.y, 0.95 ) - a * max( 1.4 - p.y, 0.0 ) * 0.5 * step( 0.95, p.y );
    p *= 0.92 + 0.14 * fract( seed * 7.3 );
  #else
    s = mod( iB.x + uTime * iB.y, iB.z );
  #endif
  vec2 o = iA.xy + iA.zw * s; vec2 r = vec2( -h.y, h.x );
  nrm = vec3( n.x * h.x + n.z * r.x, n.y, n.x * h.y + n.z * r.y );
  return vec4( o.x + p.x * h.x + p.z * r.x, p.y, o.y + p.x * h.y + p.z * r.y, 1.0 );
}`;

const VS = /* glsl */ `
attribute vec3 aC; attribute vec4 aM;
uniform float uTime;
#ifdef MOVING
${PATH}
#else
attribute vec4 iT;
#endif
varying vec3 vW, vN, vC; varying vec4 vM; varying float vS;
void main() {
  vec3 n; vec4 w;
  #ifdef MOVING
    w = modelMatrix * place( position, n, normal, vS ); vC = aC;
  #else
    vec3 p = position;
    #ifdef BOB
      p.y += sin( uTime * 0.9 + iT.w * 40.0 ) * 0.18; p.y += p.x * sin( uTime * 0.7 + iT.w * 60.0 ) * 0.012;
    #endif
    w = modelMatrix * instanceMatrix * vec4( p, 1.0 ); n = normalize( mat3( instanceMatrix ) * normal ); vC = aC * mix( vec3( 1.0 ), iT.rgb, step( 0.5, aM.z ) ); vS = iT.w;
  #endif
  vW = w.xyz; vN = n; vM = aM; gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FS = /* glsl */ `
varying vec3 vW, vN, vC; varying vec4 vM; varying float vS;
void main() {
  vec3 n = normalize( vN ), q = vW + vec3( 0.0, uDrop, 0.0 ), c = vC; if ( ! gl_FrontFacing ) n = -n;
  #ifdef CAR
    if ( vM.z > 0.5 ) { float k = fract( vS * 5.77 ); c = k < 0.34 ? vec3( 0.74, 0.74, 0.73 ) : k < 0.5 ? vec3( 0.03, 0.033, 0.04 ) : k < 0.64 ? vec3( 0.3, 0.31, 0.33 ) : k < 0.76 ? vec3( 0.42, 0.35, 0.25 ) : k < 0.86 ? vec3( 0.06, 0.13, 0.28 ) : k < 0.94 ? vec3( 0.36, 0.035, 0.03 ) : vec3( 0.09, 0.13, 0.1 ); }
  #endif
  #ifdef PED
    if ( vM.z > 0.5 ) { vec2 h = fHash2( vec2( vS * 91.0, vM.z * 3.0 ) ); c = vM.z < 1.5 ? ( h.x < 0.36 ? vec3( 0.78, 0.76, 0.72 ) : h.x < 0.6 ? vec3( 0.02, 0.02, 0.024 ) : mix( vec3( 0.12, 0.2, 0.34 ), vec3( 0.5, 0.26, 0.16 ), h.y ) ) : ( h.x < 0.36 ? vec3( 0.78, 0.76, 0.72 ) : h.y < 0.6 ? vec3( 0.025, 0.027, 0.035 ) : vec3( 0.16, 0.14, 0.12 ) ); }
  #endif
  float ao = mix( 1.0, fCityAO( q, vec3( 0.0, 1.0, 0.0 ) ), 0.85 ) * ( 0.55 + 0.45 * smoothstep( -0.2, 1.4, q.y + max( n.y, 0.0 ) ) );
  float sun = fSun( vW + vec3( 0.0, 0.05, 0.0 ), n ); vec3 col = fLit( c, n, vec3( q.x, max( q.y, 5.0 ), q.z ), ao, sun );
  if ( vM.x > 0.02 ) { vec3 v = normalize( vW - cameraPosition ), r = reflect( v, n ); float F = 0.05 + 0.95 * pow( 1.0 - max( -dot( v, n ), 0.0 ), 5.0 );
    r.y = abs( r.y ); col += ( fCube( r, 2.0 ) * ao + uSunCol * sun * 14.0 * pow( max( dot( r, uSunDir ), 0.0 ), 400.0 ) ) * F * vM.x + fCube( r, 2.5 ) * vM.x * 0.06; }
  if ( vM.y > 0.5 ) { col = vM.y < 1.5 ? mix( vec3( 0.5, 0.48, 0.44 ), vec3( 9.0, 6.0, 3.4 ), uLamp ) : vM.y < 2.5 ? mix( vec3( 0.75 ), vec3( 11.0, 10.0, 8.6 ), uLamp ) : vM.y < 3.5 ? mix( vec3( 0.32, 0.02, 0.015 ), vec3( 5.0, 0.16, 0.06 ), uLamp ) : vec3( 5.0, 0.2, 0.1 ) * step( 0.5, fract( uTime * 0.6 + vS ) ) * uLamp; }
  fOut( col, vW, 1.0 );
  ${TAIL}
}`;

export const propMaterial = (o: { car?: boolean; ped?: boolean; bob?: boolean } = {}) =>
  cityMaterial({ vs: VS, fs: FS, double: o.ped, defines: { ...(o.car ? { CAR: "", MOVING: "" } : o.ped ? { PED: "", MOVING: "" } : {}), ...(o.bob ? { BOB: "" } : {}) } });
export const parkedMaterial = () => cityMaterial({ vs: VS, fs: FS, defines: { CAR: "" } });

/** Depth-only twin for the sun map. */
export const movingDepth = (defines: Record<string, string>) =>
  new ShaderMaterial({ uniforms: { uTime: U.uTime }, defines, side: DoubleSide, vertexShader: `attribute vec4 aM; uniform float uTime;\n${PATH}\nvoid main() { vec3 n; float s; gl_Position = projectionMatrix * viewMatrix * modelMatrix * place( position, n, vec3( 0.0, 1.0, 0.0 ), s ); }`, fragmentShader: "void main() { gl_FragColor = vec4( 1.0 ); }" });

/** Pools of headlight on the road and the glow of the lamps themselves, drawn once the lights are on. */
export const beamMaterial = () => {
  const m = cityMaterial({
    vs: `uniform float uTime; attribute vec4 aM; varying vec2 vU; varying vec3 vW; varying float vK;\n${PATH}\nvoid main() { vec3 n; float s; vU = uv; vK = aM.x; vec4 w = modelMatrix * place( position, n, vec3( 0.0, 1.0, 0.0 ), s ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fs: `varying vec2 vU; varying vec3 vW; varying float vK; void main() { vec2 p = vU * 2.0 - 1.0; float a = vK < 0.5 ? exp( -vU.x * 3.4 ) * smoothstep( 0.0, 0.12, vU.x ) * exp( -p.y * p.y * 3.0 ) * 0.5 : pow( max( 1.0 - length( p ), 0.0 ), 2.0 ) * 1.6; vec3 c = vK > 1.5 ? vec3( 1.0, 0.1, 0.04 ) : vec3( 1.0, 0.86, 0.66 ); gl_FragColor = vec4( c * a * uLamp * exp( -distance( vW, cameraPosition ) * 0.0016 ), 1.0 ); ${TAIL} }`,
    transparent: true,
    depthWrite: false,
    defines: { MOVING: "" },
    double: true,
    offset: -2,
  });
  m.blending = AdditiveBlending;
  return m;
};

/** Long low-sun shadows of moving things: a soft dark streak laid on the ground, only where the sun reaches. */
export const streakMaterial = (halfWidth: number, halfLength: number, height: number, ped = false) => {
  const m = cityMaterial({
    vs: `uniform float uTime; uniform vec3 uSunDir, uDim; varying vec2 vU; varying vec3 vW;\n#define aM vec4( 0.0 )\n${PATH}\nvoid main() { vec3 n; float s; vec4 c = place( vec3( 0.0 ), n, vec3( 0.0, 1.0, 0.0 ), s ); vec2 d = -normalize( uSunDir.xz ), h = iA.zw; float side = abs( h.x * d.y - h.y * d.x ), W = mix( uDim.x, uDim.y, side ) * 1.15, B = mix( uDim.y, uDim.x, side ), L = min( uDim.z / max( uSunDir.y, 0.05 ) * 0.95, 14.0 ) + B; vU = uv;
      vec2 q = c.xz + d * ( position.x * ( L + B ) - B ) + vec2( -d.y, d.x ) * position.z * W; vec4 w = modelMatrix * vec4( q.x, 0.02, q.y, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fs: `varying vec2 vU; varying vec3 vW; void main() { float a = smoothstep( 0.0, 0.12, vU.x ) * smoothstep( 1.0, 0.45, vU.x ) * smoothstep( 1.0, 0.72, abs( vU.y * 2.0 - 1.0 ) ); a *= 0.62 * fSun( vW, vec3( 0.0, 1.0, 0.0 ) ) * exp( -distance( vW, cameraPosition ) * 0.002 ); gl_FragColor = vec4( vec3( 1.0 - a * vec3( 0.95, 0.9, 0.82 ) ), 1.0 ); }`,
    uniforms: { uDim: { value: new Vector3(halfWidth, halfLength, height) } },
    transparent: true,
    depthWrite: false,
    double: true,
    offset: -1,
    defines: ped ? { PED: "" } : {},
  });
  m.blending = MultiplyBlending;
  m.premultipliedAlpha = true;
  return m;
};
export function streakGeometry() {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1]), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

export function beamGeometry() {
  const g = new BufferGeometry();
  const p: number[] = [], u: number[] = [], m: number[] = [], i: number[] = [];
  const quad = (v: number[][], k: number) => {
    const b = p.length / 3;
    v.forEach((q) => (p.push(q[0], q[1], q[2]), m.push(k, 0, 0, 0)));
    u.push(0, 0, 1, 0, 1, 1, 0, 1);
    i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  quad([[2, 0.06, -1.9], [15, 0.06, -3.6], [15, 0.06, 3.6], [2, 0.06, 1.9]], 0);
  for (const z of [-0.62, 0.62]) {
    quad([[2.35, 0.1, z - 0.6], [2.35, 0.1, z + 0.6], [2.35, 1.3, z + 0.6], [2.35, 1.3, z - 0.6]], 1);
    quad([[-2.3, 0.35, z - 0.45], [-2.3, 0.35, z + 0.45], [-2.3, 1.25, z + 0.45], [-2.3, 1.25, z - 0.45]], 2);
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(u), 2));
  g.setAttribute("aM", new BufferAttribute(new Float32Array(m), 4));
  g.setIndex(i);
  return g;
}

/** Give a geometry per-instance paths. Rows are [x, z, hx, hz, phase, speed, run, seed]. */
export function paths(geo: BufferGeometry, rows: number[][]) {
  const g = new InstancedBufferGeometry();
  g.index = geo.index;
  for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
  g.setAttribute("iA", new InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(0, 4))), 4));
  g.setAttribute("iB", new InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(4, 8))), 4));
  g.instanceCount = rows.length;
  return g;
}

// ------------------------------------------------------------------------------------------- models
/** A car from its side profile: body shell with a waist, glasshouse, wheels, lamps. Faces +x. */
export function carGeometry(kind: "sedan" | "suv" | "van" = "sedan") {
  const b = new PropBuilder();
  const suv = kind !== "sedan", van = kind === "van";
  const L = van ? 5.2 : suv ? 4.7 : 4.65, W = suv ? 0.95 : 0.9, belt = suv ? 1.04 : 0.88, roof = van ? 2.05 : suv ? 1.74 : 1.43, sill = suv ? 0.32 : 0.24, h = L / 2;
  const strip = (pts: [number, number, number][], half = 1) => {
    // pts: x, y, half width, front to back over the top; mirrored on both sides
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0, w0] = pts[k], [x1, y1, w1] = pts[k + 1];
      const n = new Vector3(y0 - y1, x0 - x1, 0).normalize();
      if (n.y < 0 && Math.abs(n.x) < 0.2) n.negate();
      const v = [b.vert(x0, y0, -w0 * half, n.x, n.y, n.z), b.vert(x0, y0, w0 * half, n.x, n.y, n.z), b.vert(x1, y1, w1 * half, n.x, n.y, n.z), b.vert(x1, y1, -w1 * half, n.x, n.y, n.z)];
      b.i.push(v[0], v[2], v[1], v[0], v[3], v[2]);
    }
  };
  const side = (low: [number, number, number][], high: [number, number, number][]) => {
    for (const s of [-1, 1])
      for (let k = 0; k < low.length - 1; k++) {
        const q = [low[k], low[k + 1], high[k + 1], high[k]].map(([x, y, w]) => new Vector3(x, y, w * s));
        const n = new Vector3().subVectors(q[1], q[0]).cross(new Vector3().subVectors(q[3], q[0])).normalize();
        if (n.z * s < 0) n.negate();
        const v = q.map((p) => b.vert(p.x, p.y, p.z, n.x, n.y, n.z));
        if (s > 0) b.i.push(v[0], v[2], v[1], v[0], v[3], v[2]);
        else b.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
      }
  };
  b.color(0xffffff, 0.9, 0, 1);
  const hood = van ? h - 0.5 : h - 1.25, ws = van ? h - 1.0 : h - 1.95, re = van ? -h + 0.1 : suv ? -h + 0.35 : -h + 1.25, tail = suv ? -h + 0.12 : -h + 0.55;
  const top: [number, number, number][] = [[h, 0.42, W * 0.82], [h - 0.08, belt - 0.22, W * 0.86], [h - 0.35, belt - 0.12, W * 0.92], [hood, belt - 0.02, W * 0.97], [tail, belt + 0.02, W * 0.97], [-h + 0.06, belt - 0.06, W * 0.9], [-h, 0.45, W * 0.84]];
  strip(top);
  const low = top.map(([x, , w]) => [x, sill, w * 0.98] as [number, number, number]);
  const mid = top.map(([x, , w]) => [x, 0.55, Math.min(w * 1.06, W * 1.02)] as [number, number, number]);
  side(low, mid);
  side(mid, top.map(([x, y, w]) => [x, Math.max(y, 0.55), w] as [number, number, number]));
  // glasshouse: dark glass with a painted roof
  const g0: [number, number, number][] = [[hood - 0.1, belt - 0.02, W * 0.9], [ws, roof - 0.03, W * 0.74], [re, roof - 0.03, W * 0.74], [tail + 0.02, belt, W * 0.9]];
  b.color(0x07090c, 1, 0, 0);
  strip([g0[0], g0[1]]);
  strip([g0[2], g0[3]]);
  side([g0[0], [ws, belt, W * 0.93], [re, belt, W * 0.93], g0[3]], [[hood - 0.1, belt - 0.01, W * 0.9], g0[1], g0[2], [tail + 0.02, belt + 0.01, W * 0.9]]);
  b.color(0xffffff, 0.9, 0, 1);
  strip([[ws + 0.05, roof - 0.02, W * 0.75], [(ws + re) / 2, roof + 0.02, W * 0.76], [re - 0.05, roof - 0.02, W * 0.75]]);
  // wheels, bumpers, lamps
  for (const x of [h - 0.86, -h + 0.9])
    for (const s of [-1, 1]) {
      const r = suv ? 0.37 : 0.32;
      for (const [rad, col, off, gl] of [[r, 0x0b0b0c, 0, 0], [r * 0.62, 0x9a9da1, 0.012, 0.6]] as [number, number, number, number][]) {
        b.color(col, gl);
        const c = b.vert(x, r, s * (W * 1.0 + off), 0, 0, s);
        const ring = Array.from({ length: 11 }, (_, k) => b.vert(x + Math.cos((k / 10) * 6.2832) * rad, r + Math.sin((k / 10) * 6.2832) * rad, s * (W * 1.0 + off), 0, 0, s));
        for (let k = 0; k < 10; k++) s > 0 ? b.i.push(c, ring[k], ring[k + 1]) : b.i.push(c, ring[k + 1], ring[k]);
      }
    }
  b.color(0x0c0d0f, 0.2).box(h - 0.02, 0.36, 0, 0.12, 0.2, W * 1.5).box(-h + 0.02, 0.36, 0, 0.12, 0.22, W * 1.5).box(0, 0.24, 0, L - 0.3, 0.1, W * 1.7);
  for (const s of [-1, 1]) {
    b.color(0xffffff, 0.5, 2).box(h - 0.05, belt - 0.27, s * W * 0.66, 0.12, 0.12, 0.36);
    b.color(0xff2010, 0.5, 3).box(-h + 0.04, belt - 0.2, s * W * 0.66, 0.1, 0.13, 0.4);
  }
  return b.geometry();
}

export function personGeometry() {
  const b = new PropBuilder();
  const limb = (x: number, z: number, y0: number, y1: number, r: number, sway: number, paint: number, col = 0xffffff) => b.color(col, 0, 0, paint, sway).cyl(x, y0, z, r * 0.8, r, y1 - y0, 6, false);
  for (const s of [-1, 1]) {
    limb(0, s * 0.09, 0.04, 0.9, 0.085, s, 2);
    b.color(0x14100d, 0, 0, 0, s).box(0.05, 0.04, s * 0.09, 0.26, 0.08, 0.1);
    limb(0, s * 0.235, 0.82, 1.42, 0.052, s, 1);
    b.color(0x9a6a4c, 0, 0, 0, s).box(0, 0.8, s * 0.235, 0.07, 0.1, 0.07);
  }
  b.color(0xffffff, 0, 0, 1).cyl(0, 0.86, 0, 0.155, 0.2, 0.58, 8).cyl(0, 1.43, 0, 0.19, 0.06, 0.07, 8, false);
  b.color(0x9a6a4c).cyl(0, 1.46, 0, 0.055, 0.06, 0.08, 6, false).cyl(0, 1.53, 0, 0.075, 0.1, 0.12, 8, false);
  b.color(0x120d0a).cyl(0, 1.64, 0, 0.104, 0.07, 0.12, 8);
  return b.geometry();
}

export function lampGeometry() {
  const b = new PropBuilder();
  b.color(0x2a2d31, 0.2).cyl(0, 0, 0, 0.14, 0.12, 0.7, 8, false).cyl(0, 0.7, 0, 0.075, 0.05, 7.6, 7, false);
  b.box(0.85, 8.3, 0, 1.75, 0.07, 0.07, 0, 0.06).box(1.7, 8.36, 0, 0.8, 0.08, 0.26);
  b.color(0xffffff, 0, 1).box(1.7, 8.31, 0, 0.66, 0.05, 0.2);
  // underside of the head, the part that shows from the pavement
  const v = [[1.37, -0.1], [2.03, -0.1], [2.03, 0.1], [1.37, 0.1]].map(([x, z]) => b.vert(x, 8.28, z, 0, -1, 0));
  b.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  return b.geometry();
}

export function benchGeometry() {
  const b = new PropBuilder();
  b.color(0x7a4c2a);
  for (let k = 0; k < 4; k++) b.box(0, 0.45, -0.2 + k * 0.13, 1.9, 0.04, 0.1);
  for (let k = 0; k < 3; k++) b.box(0, 0.6 + k * 0.13, 0.28, 1.9, 0.09, 0.03);
  b.color(0x25282c, 0.2).box(-0.75, 0.24, 0, 0.06, 0.46, 0.5).box(0.75, 0.24, 0, 0.06, 0.46, 0.5);
  return b.geometry();
}

export function boatGeometry() {
  const b = new PropBuilder();
  b.color(0xf0efea, 0.6, 0, 1);
  const hull: [number, number][] = [[6, 0], [3.6, 1.25], [-0.5, 1.7], [-5, 1.5], [-5, -1.5], [-0.5, -1.7], [3.6, -1.25]];
  for (let k = 0; k < hull.length; k++) {
    const [x0, z0] = hull[k], [x1, z1] = hull[(k + 1) % hull.length];
    const n = new Vector3(z1 - z0, 0.25, x0 - x1).normalize();
    if (n.x * x0 + n.z * z0 < 0 && k !== 3) n.set(-n.x, n.y, -n.z);
    const v = [b.vert(x0 * 0.85, -0.5, z0 * 0.7, n.x, n.y, n.z), b.vert(x1 * 0.85, -0.5, z1 * 0.7, n.x, n.y, n.z), b.vert(x1, 1.1, z1, n.x, n.y, n.z), b.vert(x0, 1.1, z0, n.x, n.y, n.z)];
    b.i.push(v[0], v[2], v[1], v[0], v[3], v[2]);
  }
  b.color(0xb98a55);
  const c = b.vert(0, 1.08, 0, 0, 1, 0), r = hull.map(([x, z]) => b.vert(x * 0.97, 1.08, z * 0.95, 0, 1, 0));
  for (let k = 0; k < r.length; k++) b.i.push(c, r[(k + 1) % r.length], r[k]);
  b.color(0xf4f3ee, 0.5).box(-0.6, 1.75, 0, 4.6, 1.3, 2.3).box(-1.2, 2.95, 0, 2.6, 0.9, 1.9);
  b.color(0x0a0e13, 1).box(-0.55, 1.95, 0, 4.7, 0.45, 2.34).box(-1.15, 3.05, 0, 2.7, 0.35, 1.94);
  b.color(0xd8d8d6, 0.3).cyl(-1.6, 3.4, 0, 0.05, 0.03, 2.4, 6);
  b.color(0xffffff, 0, 1).box(-1.6, 5.8, 0, 0.16, 0.16, 0.16);
  return b.geometry();
}

// ------------------------------------------------------------------------------------------- foliage
/** Leaf atlas: left half a palm frond (stem along +v), right half a spray of broad leaves. */
export function leafTexture(): Texture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.lineCap = "round";
  // frond: x 0..256, stem from bottom centre to top
  for (let k = 0; k < 92; k++) {
    const t = k / 92, y = 250 - t * 240, len = 118 * Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.8;
    for (const sd of [-1, 1]) {
      const l = 70 + rnd() * 60;
      g.strokeStyle = `rgb(${l * 0.72},${l},${l * 0.34})`;
      g.lineWidth = 3.4 - t * 1.4;
      g.beginPath();
      g.moveTo(128, y);
      g.quadraticCurveTo(128 + sd * len * 0.5, y - 16 - rnd() * 8, 128 + sd * len * (0.92 + rnd() * 0.08), y - 4 - 40 * t + rnd() * 14);
      g.stroke();
    }
  }
  g.strokeStyle = "#8c8a4e";
  g.lineWidth = 4;
  g.beginPath(), g.moveTo(128, 254), g.lineTo(128, 8), g.stroke();
  // leaves: x 256..512
  for (let k = 0; k < 190; k++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 104, x = 384 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = 62 + rnd() * 76;
    g.fillStyle = `rgb(${l * (0.55 + rnd() * 0.25)},${l},${l * 0.32})`;
    g.save(), g.translate(x, y), g.rotate(a + (rnd() - 0.5) * 2), g.beginPath(), g.ellipse(0, 0, 15 + rnd() * 6, 6 + rnd() * 3, 0, 0, 7), g.fill(), g.restore();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/** Geometry with uv into the leaf atlas; aM: x self shade, y bark (1) or leaf (0), z phase, w sway weight. */
class Plant extends PropBuilder {
  u: number[] = [];
  quad(p: Vector3[], n: Vector3[], uv: number[], shade: number, sway: number[], phase: number) {
    this.color(0xffffff);
    const k = p.map((v, j) => {
      this.mat = [shade, 0, phase, sway[j]];
      return this.vert(v.x, v.y, v.z, n[j].x, n[j].y, n[j].z);
    });
    this.u.push(...uv);
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  bark(path: Vector3[], r: number[], seg: number, col: number) {
    this.color(col);
    const rings = path.map((p, j) => {
      this.mat = [0.9, 1, 0, Math.min(1, (p.y / path[path.length - 1].y) ** 2 * 0.35)];
      return Array.from({ length: seg + 1 }, (_, k) => {
        const a = (k / seg) * 6.2832;
        this.u.push(k / seg, p.y);
        return this.vert(p.x + Math.cos(a) * r[j], p.y, p.z + Math.sin(a) * r[j], Math.cos(a), 0, Math.sin(a));
      });
    });
    for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) this.i.push(rings[j][k], rings[j + 1][k], rings[j + 1][k + 1], rings[j][k], rings[j + 1][k + 1], rings[j][k + 1]);
  }
  build() {
    const g = this.geometry();
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.u), 2));
    return g;
  }
}

export function palmGeometry(rnd: Rng, h: number, fronds: number, segs: number) {
  const t = new Plant();
  const lean = rnd.r(0.2, 0.7), n = segs > 2 ? 9 : 3;
  const path = Array.from({ length: n + 1 }, (_, k) => new Vector3(lean * (k / n) ** 2, (k / n) * h, 0));
  t.bark(path, path.map((_, k) => 0.21 - 0.07 * (k / n) + (k % 2 && segs > 2 ? 0.022 : 0) + (k === 0 ? 0.08 : 0)), segs > 2 ? 9 : 5, 0x7a654c);
  const top = path[n];
  for (let f = 0; f < fronds; f++) {
    const ring = f / fronds, a = f * 2.39996, up = 1.15 - ring * 1.75, L = 3.1 + 0.5 * Math.sin(f * 1.7), W = 0.62;
    const dir = new Vector3(Math.cos(a), 0, Math.sin(a)), sd = new Vector3(-dir.z, 0, dir.x);
    let p = top.clone().addScaledVector(dir, 0.1), ang = up;
    const pts = [p.clone()], ups = [new Vector3()];
    for (let k = 0; k < segs; k++) {
      p = p.clone().addScaledVector(dir, Math.cos(ang) * (L / segs)).add(new Vector3(0, Math.sin(ang) * (L / segs), 0));
      ups.push(new Vector3().copy(dir).multiplyScalar(-Math.sin(ang)).setY(Math.cos(ang)));
      ang -= (1.55 + ring * 0.5) / segs;
      pts.push(p);
    }
    ups[0].copy(ups[1]);
    for (let k = 0; k < segs; k++) {
      const v0 = k / segs, v1 = (k + 1) / segs;
      // each frond is folded along its stem, so it catches light on one side and shades on the other
      for (const s of [-1, 1]) {
        const e0 = pts[k].clone().addScaledVector(sd, s * W).addScaledVector(ups[k], -0.22), e1 = pts[k + 1].clone().addScaledVector(sd, s * W).addScaledVector(ups[k + 1], -0.22);
        const nn = [ups[k], ups[k], ups[k + 1], ups[k + 1]].map((v) => v.clone().addScaledVector(sd, s * 0.45).normalize());
        const uo = s > 0 ? 0.498 : 0.002;
        t.quad([pts[k], e0, e1, pts[k + 1]], nn, [0.25, v0, uo, v0, uo, v1, 0.25, v1], 0.6 + 0.4 * v1 - ring * 0.2, [v0, v0, v1, v1].map((v) => 0.35 + v * v * 1.4), f);
      }
    }
  }
  return t.build();
}

export function treeGeometry(rnd: Rng, h: number, cards: number) {
  const t = new Plant();
  const c = new Vector3(0, h * 0.66, 0), R = h * 0.36;
  t.bark([new Vector3(), new Vector3(0.06, h * 0.25, 0.03), new Vector3(0.02, h * 0.62, 0)], [0.2, 0.13, 0.05], 6, 0x54463a);
  for (let k = 0; k < cards; k++) {
    const y = 1 - (2 * (k + 0.5)) / cards, a = k * 2.39996, rr = Math.sqrt(1 - y * y);
    const d = new Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), at = c.clone().add(d.clone().multiply(new Vector3(R, R * 0.82, R)).multiplyScalar(0.52 + 0.4 * rnd()));
    const sz = R * rnd.r(0.62, 0.9), t1 = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(d).normalize(), t2 = new Vector3().crossVectors(d, t1).addScaledVector(d, rnd() * 0.7).normalize();
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => at.clone().addScaledVector(t1, i * sz).addScaledVector(t2, j * sz));
    const n = p.map((v) => v.clone().sub(c).multiply(new Vector3(1, 1.2, 1)).normalize());
    t.quad(p, n, [0.502, 0, 0.998, 0, 0.998, 1, 0.502, 1], 0.45 + 0.55 * Math.min(1, at.distanceTo(c) / R) * (0.7 + 0.3 * d.y), [0.5, 0.5, 0.7, 0.7], k);
  }
  return t.build();
}

export function shrubGeometry(rnd: Rng) {
  const t = new Plant();
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, d = new Vector3(Math.cos(a) * 0.5, 0.5 + rnd() * 0.3, Math.sin(a) * 0.5), t1 = new Vector3(-Math.sin(a), 0, Math.cos(a)), t2 = new Vector3(0, 1, 0).addScaledVector(d, 0.3).normalize();
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => d.clone().addScaledVector(t1, i * 0.62).addScaledVector(t2, j * 0.5));
    t.quad(p, p.map((v) => v.clone().add(new Vector3(0, 0.4, 0)).normalize()), [0.502, 0, 0.998, 0, 0.998, 1, 0.502, 1], 0.75, [0.05, 0.05, 0.25, 0.25], k);
  }
  return t.build();
}

const LEAF_VS = /* glsl */ `
attribute vec3 aC; attribute vec4 aM; attribute vec4 iT; uniform float uTime;
varying vec2 vU; varying vec3 vW, vN, vC; varying vec4 vM;
void main() {
  vU = uv; vC = aC; vM = aM; vec4 w = instanceMatrix * vec4( position, 1.0 ); vec3 o = instanceMatrix[ 3 ].xyz;
  float g = sin( uTime * 0.7 + o.x * 0.05 + o.z * 0.07 ) * 0.5 + 0.6, f = uTime * 2.3 + o.x + o.z * 1.7 + aM.z * 2.1;
  w.xyz += aM.w * vec3( 0.16 * g + 0.05 * sin( f ), 0.06 * sin( f * 1.3 + 1.0 ), 0.09 * g + 0.05 * cos( f * 0.9 ) );
  w = modelMatrix * w; vW = w.xyz; vN = normalize( mat3( instanceMatrix ) * normal ); vM.z = iT.w; gl_Position = projectionMatrix * viewMatrix * w;
}`;

const LEAF_FS = /* glsl */ `
uniform sampler2D tLeaf; varying vec2 vU; varying vec3 vW, vN, vC; varying vec4 vM;
void main() {
  bool bark = vM.y > 0.5; vec3 c = vC; float a = 1.0;
  if ( bark ) { // old leaf bases in rings on palms, long furrows on trees; dust and shade in the gaps
    float ang = vU.x * 6.2831, y = vU.y; bool palm = vC.r > 0.16; float k = palm ? 6.5 : 1.6, tilt = palm ? 0.35 * abs( fract( vU.x * 5.0 + 0.5 * floor( y * k ) ) - 0.5 ) : 0.0;
    float f = fract( y * k + tilt ), id = floor( y * k + tilt ); float gap = palm ? smoothstep( 0.0, 0.2, f ) * ( 0.72 + 0.28 * smoothstep( 1.0, 0.35, f ) ) : 1.0;
    float gr = fNoise( vec2( vU.x * ( palm ? 26.0 : 18.0 ), y * ( palm ? 9.0 : 2.4 ) ) + id * 3.1 ), fine = fNoise( vec2( vU.x * 90.0, y * 40.0 ) );
    float near = smoothstep( 60.0, 15.0, distance( vW, cameraPosition ) ); c *= mix( 0.8, mix( 0.42, 1.0, gap ) * ( 0.62 + 0.5 * gr + 0.22 * fine ), near ); c = mix( c, vec3( dot( c, vec3( 0.4 ) ) ), 0.35 ); }
  if ( ! bark ) { vec4 t = texture2D( tLeaf, vU ); float lod = max( fwidth( vU.x ) * 512.0, fwidth( vU.y ) * 256.0 ); a = t.a * ( 1.0 + max( 0.0, log2( max( lod, 1.0 ) ) ) * 0.32 );
    #ifdef COVER
      a = clamp( ( a - 0.45 ) / max( fwidth( a ), 0.0001 ) + 0.5, 0.0, 1.0 ); if ( uCapture > 1.5 ) { if ( a < 0.5 ) discard; a = 1.0; } if ( a < 0.02 ) discard;
    #else
      if ( a < 0.45 ) discard; a = 1.0;
    #endif
    c = t.rgb / max( t.a, 0.2 ) * mix( vec3( 0.85, 0.95, 0.8 ), vec3( 1.15, 1.05, 0.7 ), vM.z ); }
  vec3 n = normalize( vN ), q = vW + vec3( 0.0, uDrop, 0.0 ), v = normalize( vW - cameraPosition );
  float ao = fCityAO( q, vec3( 0.0, 1.0, 0.0 ) ) * vM.x, sh = fSun( vW, dot( n, uSunDir ) > 0.05 ? n : uSunDir );
  vec3 col = fLit( c, n, vec3( q.x, max( q.y, 4.0 ), q.z ), ao, sh );
  if ( ! bark ) col += c * vec3( 1.05, 1.15, 0.45 ) * uSunCol * 0.31831 * sh * vM.x * ( 0.30 * max( 0.3 - dot( n, uSunDir ), 0.0 ) + 0.5 * pow( max( dot( v, uSunDir ), 0.0 ), 5.0 ) );
  fOut( col, vW, a );
  ${TAIL}
}`;

export function leafMaterial(tex: Texture, cover: boolean) {
  const m = cityMaterial({ vs: LEAF_VS, fs: LEAF_FS, uniforms: { tLeaf: { value: tex } }, defines: cover ? { COVER: "" } : {}, double: true, coverage: cover });
  m.blending = NoBlending;
  return m;
}
export const leafDepth = (tex: Texture) =>
  new ShaderMaterial({ uniforms: { tLeaf: { value: tex } }, side: DoubleSide, vertexShader: "attribute vec4 aM; varying vec2 vU; varying float vB; void main() { vU = uv; vB = aM.y; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }", fragmentShader: "uniform sampler2D tLeaf; varying vec2 vU; varying float vB; void main() { if ( vB < 0.5 && texture2D( tLeaf, vU ).a < 0.4 ) discard; gl_FragColor = vec4( 1.0 ); }" });

// ------------------------------------------------------------------------------------------- birds
export function birdGeometry(n: number, rnd: Rng) {
  const p: number[] = [], k: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = [rnd() * 6.28, rnd(), rnd(), rnd()];
    // body to wing tip triangles: x forward, z wing
    for (const s of [-1, 1]) for (const v of [[0.32, 0, 0], [-0.22, 0, 0], [-0.02, 1, s * 0.85]]) p.push(v[0], v[1], v[2]), k.push(...a);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute("iB", new BufferAttribute(new Float32Array(k), 4));
  return g;
}
export const birdMaterial = () =>
  cityMaterial({
    vs: `attribute vec4 iB; uniform float uTime; varying vec3 vW; void main() { float t = uTime * ( 0.11 + 0.03 * iB.y ) + iB.x * 0.22 + floor( iB.w * 3.0 ) * 2.1; float R = 46.0 + 60.0 * floor( iB.w * 3.0 ) + 16.0 * iB.z; vec3 c = vec3( cos( t ) * R + 6.0 * sin( iB.x * 9.0 ), 44.0 + 22.0 * iB.y + 10.0 * floor( iB.w * 3.0 ) + 4.0 * sin( t * 3.0 + iB.x ), sin( t ) * R + 18.0 ); vec2 h = vec2( -sin( t ), cos( t ) );
      vec3 p = position; float fl = sin( uTime * ( 7.0 + 3.0 * iB.z ) + iB.x * 20.0 ) * step( 0.25, fract( uTime * 0.13 + iB.z ) ); float y = p.y * ( fl * 0.42 + 0.12 ); vec4 w = modelMatrix * vec4( c.x + p.x * h.x - p.z * h.y, c.y + y, c.z + p.x * h.y + p.z * h.x, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fs: `varying vec3 vW; void main() { fOut( vec3( 0.05, 0.045, 0.045 ) + uSkyHor * 0.12, vW, 1.0 ); ${TAIL} }`,
    double: true,
  });
