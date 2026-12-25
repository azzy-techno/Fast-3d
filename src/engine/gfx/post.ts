import {
  AdditiveBlending,
  Color,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  NearestFilter,
  PerspectiveCamera,
  RGBAFormat,
  RGBFormat,
  RedFormat,
  UnsignedByteType,
  UnsignedInt101111Type,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { Pass } from "./pass";
import { BLACK, TONE, U, WHITE } from "./shared";

export type PostLevel = { samples: number; packed?: boolean; bloom: boolean; ao: number; shafts: boolean; lens: boolean; sharpen: number };
export type Grade = { exposure: number; lift: Color; gain: Color; saturation: number; contrast: number; vignette: number; bloom: number; shafts: number };
export const makeGrade = (g: Partial<Grade> = {}): Grade => ({
  exposure: 1,
  lift: new Color(0, 0, 0),
  gain: new Color(1, 1, 1),
  saturation: 1.08,
  contrast: 1.05,
  vignette: 0.32,
  bloom: 0.06,
  shafts: 0.5,
  ...g,
});

const DOWN = /* glsl */ `
uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s( vec2 o ) { return min( texture( t, vUv + o * px ).rgb, vec3( 60.0 ) ); }
float w( vec3 c ) { return 1.0 / ( 1.0 + max( c.r, max( c.g, c.b ) ) * first ); }
void main() {
  vec3 a = s( vec2( -1, -1 ) ), b = s( vec2( 1, -1 ) ), c = s( vec2( -1, 1 ) ), d = s( vec2( 1, 1 ) ), e = s( vec2( 0 ) );
  vec3 f = s( vec2( -2, 0 ) ), g = s( vec2( 2, 0 ) ), h = s( vec2( 0, -2 ) ), i = s( vec2( 0, 2 ) );
  float wa = w( a ), wb = w( b ), wc = w( c ), wd = w( d ), we = w( e ), wf = w( f ) * 0.5, wg = w( g ) * 0.5, wh = w( h ) * 0.5, wi = w( i ) * 0.5;
  vec3 r = ( a * wa + b * wb + c * wc + d * wd + e * we + f * wf + g * wg + h * wh + i * wi ) / ( wa + wb + wc + wd + we + wf + wg + wh + wi );
  if ( first > 0.5 ) { float l = max( r.r, max( r.g, r.b ) ); r *= smoothstep( 0.7, 2.6, l ); }
  o = vec4( r, 1.0 );
}`;

const UP = /* glsl */ `
uniform sampler2D t; uniform vec2 px; uniform float k;
void main() {
  vec3 r = texture( t, vUv ).rgb * 4.0;
  r += ( texture( t, vUv + vec2( px.x, 0 ) ).rgb + texture( t, vUv - vec2( px.x, 0 ) ).rgb + texture( t, vUv + vec2( 0, px.y ) ).rgb + texture( t, vUv - vec2( 0, px.y ) ).rgb ) * 2.0;
  r += texture( t, vUv + px ).rgb + texture( t, vUv - px ).rgb + texture( t, vUv + vec2( px.x, -px.y ) ).rgb + texture( t, vUv + vec2( -px.x, px.y ) ).rgb;
  o = vec4( r / 16.0 * k, 1.0 );
}`;

const DEPTH = /* glsl */ `
uniform sampler2D tDepth; uniform vec4 uProj; uniform vec2 uNF;
float linZ( float d ) { return uNF.x * uNF.y / ( uNF.y - d * ( uNF.y - uNF.x ) ); }
vec3 vpos( vec2 uv, float z ) { return vec3( ( ( uv * 2.0 - 1.0 ) - uProj.zw ) / uProj.xy * z, z ); }
`;

// Contact shadows from the depth buffer: a spiral of taps in the hemisphere above each point.
const AO = /* glsl */ `
${DEPTH}
uniform vec2 uPx; uniform float uRadius;
void main() {
  float d = texture( tDepth, vUv ).r; if ( d >= 0.99999 ) { o = vec4( 1.0 ); return; }
  float z = linZ( d ); vec3 p = vpos( vUv, z );
  vec2 q = uPx;
  float zl = linZ( texture( tDepth, vUv - vec2( q.x, 0 ) ).r ), zr = linZ( texture( tDepth, vUv + vec2( q.x, 0 ) ).r );
  float zb = linZ( texture( tDepth, vUv - vec2( 0, q.y ) ).r ), zt = linZ( texture( tDepth, vUv + vec2( 0, q.y ) ).r );
  vec3 dx = abs( zl - z ) < abs( zr - z ) ? p - vpos( vUv - vec2( q.x, 0 ), zl ) : vpos( vUv + vec2( q.x, 0 ), zr ) - p;
  vec3 dy = abs( zb - z ) < abs( zt - z ) ? p - vpos( vUv - vec2( 0, q.y ), zb ) : vpos( vUv + vec2( 0, q.y ), zt ) - p;
  vec3 n = normalize( cross( dy, dx ) );
  float rad = uRadius * clamp( z / 14.0, 0.35, 6.0 ), sr = min( rad * uProj.y * 0.5 / z, 0.16 );
  float ph = 6.2831 * fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) );
  float occ = 0.0; float asp = uPx.x / uPx.y;
  for ( int i = 0; i < TAPS; i ++ ) {
    float r = ( float( i ) + 0.6 ) / float( TAPS ), a = ph + float( i ) * 2.39996;
    vec2 uv = vUv + vec2( cos( a ) * asp, sin( a ) ) * sr * r * sqrt( r );
    float zz = linZ( texture( tDepth, uv ).r ); vec3 v = vpos( uv, zz ) - p; float l2 = dot( v, v ), l = sqrt( l2 ) + 1e-4;
    occ += max( 0.0, dot( v, n ) / l - 0.08 - 0.004 * z / rad ) * max( 0.0, 1.0 - l2 / ( rad * rad ) );
  }
  o = vec4( pow( clamp( 1.0 - occ * 2.3 / float( TAPS ), 0.0, 1.0 ), 1.35 ) );
}`;

const AO_BLUR = /* glsl */ `
${DEPTH}
uniform sampler2D t; uniform vec2 uPx;
void main() {
  float z = linZ( texture( tDepth, vUv ).r ), s = 0.0, w = 0.0;
  for ( int y = -2; y < 2; y ++ ) for ( int x = -2; x < 2; x ++ ) {
    vec2 uv = vUv + ( vec2( x, y ) + 0.5 ) * uPx; float k = 1.0 / ( 0.02 + abs( linZ( texture( tDepth, uv ).r ) - z ) / z * 6.0 );
    s += texture( t, uv ).r * k; w += k; }
  o = vec4( s / w );
}`;

// Sun shafts: bright open sky smeared away from the sun across whatever stands in front of it.
const SHAFT_MASK = /* glsl */ `
uniform sampler2D t, tDepth; uniform vec2 uSun; uniform float uAsp;
void main() {
  float sky = step( 0.99995, texture( tDepth, vUv ).r ); vec3 c = min( texture( t, vUv ).rgb, vec3( 9.0 ) );
  vec2 d = ( vUv - uSun ) * vec2( uAsp, 1.0 ); o = vec4( c * sky * exp( -dot( d, d ) * 5.0 ), 1.0 );
}`;
const SHAFT = /* glsl */ `
uniform sampler2D t; uniform vec2 uSun; uniform float uLen, uDither;
void main() {
  vec2 d = ( uSun - vUv ) * uLen / 14.0; vec3 c = vec3( 0.0 ); float w = 0.0, k = 1.0;
  vec2 uv = vUv + d * uDither * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  for ( int i = 0; i < 14; i ++ ) { c += texture( t, uv ).rgb * k; w += k; k *= 0.94; uv += d; }
  o = vec4( c / w, 1.0 );
}`;

const FINAL = /* glsl */ `
${TONE}
uniform sampler2D t, tBloom, tAO, tShaft; uniform vec2 uPx; uniform float uTime, uExposure, uSat, uCon, uVig, uBloom, uShaft, uSharp, uAoOn, uFade; uniform vec3 uLift, uGain;
uniform vec4 uFlare; uniform vec3 uFlareCol; uniform float uAsp;
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 at( vec2 uv ) { return texture( t, uv ).rgb; }
void main() {
  vec2 c = vUv - 0.5; float r2 = dot( c * vec2( min( uAsp, 1.6 ), 1.0 ), c * vec2( min( uAsp, 1.6 ), 1.0 ) );
  vec3 col = at( vUv );
  #ifdef LENS
    vec2 ca = c * r2 * 0.0022; col.r = at( vUv + ca ).r; col.b = at( vUv - ca ).b;
  #endif
  if ( uSharp > 0.0 ) {
    vec3 n = fastTone( at( vUv + vec2( 0, uPx.y ) ) ), s = fastTone( at( vUv - vec2( 0, uPx.y ) ) ), e = fastTone( at( vUv + vec2( uPx.x, 0 ) ) ), w = fastTone( at( vUv - vec2( uPx.x, 0 ) ) );
    vec3 m = fastTone( col ), lo = min( m, min( min( n, s ), min( e, w ) ) ), hi = max( m, max( max( n, s ), max( e, w ) ) );
    vec3 k = clamp( m + ( m * 4.0 - n - s - e - w ) * uSharp, lo * 0.92, hi * 1.06 ) / max( m, vec3( 1e-3 ) ); col *= clamp( k, 0.6, 1.7 );
  }
  if ( uAoOn > 0.5 ) { float ao = texture( tAO, vUv ).r; float l = dot( col, vec3( 0.3, 0.6, 0.1 ) ); col *= mix( ao, 1.0, smoothstep( 1.2, 3.5, l ) ); }
  vec3 b = texture( tBloom, vUv ).rgb; col += b * uBloom;
  col += texture( tShaft, vUv ).rgb * uShaft;
  #ifdef LENS
    if ( uFlare.z > 0.001 ) { // ghosts strung along the line through the lens centre
      vec2 sp = uFlare.xy - 0.5; vec3 f = vec3( 0.0 );
      for ( int i = 0; i < 5; i ++ ) { float fi = float( i ); vec2 g = -sp * ( 0.35 + fi * 0.36 ); float rr = 0.03 + 0.035 * fract( fi * 1.7 + 0.3 ); float dd = length( ( c - g ) * vec2( uAsp, 1.0 ) );
        f += ( smoothstep( rr, rr * 0.86, dd ) * 0.35 + smoothstep( rr * 1.05, rr, dd ) * smoothstep( rr * 0.8, rr, dd ) * 0.6 ) * mix( vec3( 1.0, 0.55, 0.25 ), vec3( 0.35, 0.75, 1.0 ), fract( fi * 0.37 ) ); }
      vec2 q = ( c - sp ) * vec2( uAsp, 1.0 ); f += vec3( 0.55, 0.72, 1.0 ) * exp( -abs( q.y ) * 260.0 ) * exp( -abs( q.x ) * 3.2 ) * 0.9;
      col += f * uFlareCol * uFlare.z * 0.05; }
  #endif
  col *= uExposure * ( 1.0 - uVig * smoothstep( 0.08, 0.72, r2 ) );
  col = col * uGain + uLift * ( 1.0 - clamp( col, 0.0, 1.0 ) );
  float l = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) ); col = max( mix( vec3( l ), col, uSat ), 0.0 );
  col = fastTone( 0.34 * pow( col / 0.34, vec3( uCon ) ) );
  col = mix( col * 12.92, 1.055 * pow( max( col, vec3( 1e-6 ) ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, col ) );
  float g = hash( gl_FragCoord.xy + fract( uTime ) * 911.0 ) - 0.5; col += g * ( 0.014 + 0.018 * clamp( 1.0 - l, 0.0, 1.0 ) * step( 0.5, uFade ) );
  o = vec4( col, 1.0 );
}`;

const LEVELS = 6;

/** HDR picture -> contact shadows, bloom, sun shafts, lens, film curve -> screen. */
export class Post {
  rt!: WebGLRenderTarget;
  private mips: WebGLRenderTarget[] = [];
  private aoA: WebGLRenderTarget | null = null;
  private aoB: WebGLRenderTarget | null = null;
  private shA: WebGLRenderTarget | null = null;
  private shB: WebGLRenderTarget | null = null;
  private down = new Pass(DOWN, { t: { value: null }, px: { value: new Vector2() }, first: { value: 0 } });
  private up = new Pass(UP, { t: { value: null }, px: { value: new Vector2() }, k: { value: 1 } }, {}, AdditiveBlending);
  private proj = { value: new Vector4() };
  private nf = { value: new Vector2() };
  private depth = { value: null as unknown };
  private ao: Pass | null = null;
  private aoBlur = new Pass(AO_BLUR, { t: { value: null }, tDepth: this.depth, uProj: this.proj, uNF: this.nf, uPx: { value: new Vector2() } });
  private mask = new Pass(SHAFT_MASK, { t: { value: null }, tDepth: this.depth, uSun: { value: new Vector2() }, uAsp: { value: 1 } });
  private shaft = new Pass(SHAFT, { t: { value: null }, uSun: { value: new Vector2() }, uLen: { value: 0.5 }, uDither: { value: 0 } });
  private final!: Pass;
  private w = 0;
  private h = 0;
  private flare = 0;
  private sunNdc = new Vector3();
  grade: Grade = makeGrade();
  /** Extra exposure used by transitions (arriving on a floor, stepping into the sun). */
  pulse = 1;
  /** How visible the sun is to the lens, set by the scene (0 when indoors with no view of it). */
  sunSeen = 1;

  constructor(
    private r: WebGLRenderer,
    public level: PostLevel,
  ) {
    this.build();
  }

  setLevel(l: PostLevel) {
    this.level = l;
    const { w, h } = this;
    this.build();
    this.w = this.h = 0;
    this.setSize(w, h);
  }

  private build() {
    const f = (v: unknown) => ({ value: v });
    this.final = new Pass(
      FINAL,
      { t: f(null), tBloom: f(BLACK), tAO: f(WHITE), tShaft: f(BLACK), uPx: f(new Vector2()), uTime: U.uTime, uExposure: f(1), uSat: f(1), uCon: f(1), uVig: f(0.3), uBloom: f(0), uShaft: f(0), uSharp: f(0), uAoOn: f(0), uFade: f(1), uLift: f(new Color()), uGain: f(new Color()), uFlare: f(new Vector4()), uFlareCol: f(new Color()), uAsp: f(1) },
      this.level.lens ? { LENS: "" } : {},
    );
    this.ao = this.level.ao ? new Pass(AO, { tDepth: this.depth, uProj: this.proj, uNF: this.nf, uPx: f(new Vector2()), uRadius: f(0.55) }, { TAPS: this.level.ao }) : null;
  }

  setSize(w: number, h: number) {
    w = Math.max(8, Math.round(w));
    h = Math.max(8, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.dispose();
    // 11-11-10 bit floats halve the memory traffic, which is what integrated graphics run out of first
    const type = this.level.packed ? UnsignedInt101111Type : HalfFloatType;
    const format = this.level.packed ? RGBFormat : RGBAFormat;
    const depthTexture = new DepthTexture(w, h, UnsignedIntType);
    depthTexture.minFilter = depthTexture.magFilter = NearestFilter;
    this.rt = new WebGLRenderTarget(w, h, { type, format, minFilter: LinearFilter, magFilter: LinearFilter, samples: this.level.samples, depthTexture, stencilBuffer: false });
    const mk = (d: number, o: object = {}) => new WebGLRenderTarget(Math.max(2, w >> d), Math.max(2, h >> d), { type, format, depthBuffer: false, ...o });
    if (this.level.bloom) this.mips = Array.from({ length: LEVELS }, (_, i) => mk(i + 1));
    if (this.level.ao) {
      this.aoA = mk(1, { type: UnsignedByteType, format: RedFormat });
      this.aoB = mk(1, { type: UnsignedByteType, format: RedFormat });
    }
    if (this.level.shafts) {
      this.shA = mk(2);
      this.shB = mk(2);
    }
  }

  dispose() {
    this.rt?.depthTexture?.dispose();
    this.rt?.dispose();
    for (const m of [...this.mips, this.aoA, this.aoB, this.shA, this.shB]) m?.dispose();
    this.mips = [];
    this.aoA = this.aoB = this.shA = this.shB = null;
  }

  begin() {
    U.uHdr.value = 1;
    U.uRes.value.set(this.w, this.h);
    this.r.setRenderTarget(this.rt);
  }

  render(scene: Object3D, camera: PerspectiveCamera, dt: number) {
    const { r, w, h, level: L } = this;
    this.begin();
    r.render(scene, camera);
    this.depth.value = this.rt.depthTexture;
    const e = camera.projectionMatrix.elements;
    this.proj.value.set(e[0], e[5], -e[8], -e[9]);
    this.nf.value.set(camera.near, camera.far);

    if (this.ao && this.aoA && this.aoB) {
      (this.ao.u.uPx.value as Vector2).set(1 / w, 1 / h);
      this.ao.render(r, this.aoA);
      this.aoBlur.u.t.value = this.aoA.texture;
      (this.aoBlur.u.uPx.value as Vector2).set(2 / w, 2 / h);
      this.aoBlur.render(r, this.aoB);
    }

    // where the sun is on the picture
    const n = this.sunNdc.copy(U.uSunDir.value).multiplyScalar(2000).add(camera.position).project(camera);
    const ahead = U.uSunDir.value.dot(camera.getWorldDirection(tmp)) > 0.05;
    const sx = n.x * 0.5 + 0.5;
    const sy = n.y * 0.5 + 0.5;
    const edge = Math.max(Math.abs(n.x), Math.abs(n.y));
    const near = ahead ? Math.max(0, 1 - Math.max(0, edge - 0.9) / 0.9) : 0;
    let shaftK = 0;
    if (this.shA && this.shB && near > 0 && this.grade.shafts > 0) {
      const sun = this.mask.u.uSun.value as Vector2;
      sun.set(sx, sy);
      this.mask.u.uAsp.value = w / h;
      this.mask.u.t.value = this.rt.texture;
      this.mask.render(r, this.shA);
      (this.shaft.u.uSun.value as Vector2).copy(sun);
      this.shaft.u.t.value = this.shA.texture;
      this.shaft.u.uLen.value = 0.16;
      this.shaft.u.uDither.value = 1;
      this.shaft.render(r, this.shB);
      this.shaft.u.t.value = this.shB.texture;
      this.shaft.u.uLen.value = 0.85;
      this.shaft.u.uDither.value = 0;
      this.shaft.render(r, this.shA);
      shaftK = near * this.grade.shafts;
    }

    if (L.bloom) {
      const d = this.down.u;
      const px = d.px.value as Vector2;
      for (let i = 0; i < LEVELS; i++) {
        const src = i ? this.mips[i - 1] : this.rt;
        d.t.value = src.texture;
        d.first.value = i ? 0 : 1;
        px.set(1 / src.width, 1 / src.height);
        this.down.render(r, this.mips[i]);
      }
      const ac = r.autoClear;
      r.autoClear = false;
      const upx = this.up.u.px.value as Vector2;
      for (let i = LEVELS - 1; i > 0; i--) {
        const src = this.mips[i];
        this.up.u.t.value = src.texture;
        this.up.u.k.value = 0.95;
        upx.set(1 / src.width, 1 / src.height);
        this.up.render(r, this.mips[i - 1]);
      }
      r.autoClear = ac;
    }

    const g = this.grade;
    const u = this.final.u;
    u.t.value = this.rt.texture;
    u.tBloom.value = L.bloom ? this.mips[0].texture : BLACK;
    u.tAO.value = this.aoB ? this.aoB.texture : WHITE;
    u.uAoOn.value = this.aoB ? 1 : 0;
    u.tShaft.value = shaftK > 0 ? this.shA!.texture : BLACK;
    u.uShaft.value = shaftK;
    (u.uPx.value as Vector2).set(1 / w, 1 / h);
    u.uExposure.value = g.exposure * this.pulse;
    u.uSat.value = g.saturation;
    u.uCon.value = g.contrast;
    u.uVig.value = g.vignette;
    u.uBloom.value = L.bloom ? g.bloom : 0;
    u.uSharp.value = L.sharpen;
    (u.uLift.value as Color).copy(g.lift);
    (u.uGain.value as Color).copy(g.gain);
    u.uAsp.value = w / h;
    this.flare += ((ahead && edge < 1.05 ? this.sunSeen : 0) - this.flare) * Math.min(1, dt * 5);
    (u.uFlare.value as Vector4).set(sx, sy, this.flare, 0);
    (u.uFlareCol.value as Color).copy(U.uSunCol.value);
    U.uHdr.value = 0;
    this.final.render(r, null);
  }

  warm() {
    for (const p of [this.down, this.up, this.ao, this.aoBlur, this.mask, this.shaft, this.final]) p?.compile(this.r);
  }
}
const tmp = new Vector3();
