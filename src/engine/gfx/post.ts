import {
  AdditiveBlending,
  Color,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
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

export type PostLevel = { packed?: boolean; /** Gather from five neighbours instead of nine. */ light?: boolean; bloom: boolean; ao: number; shafts: boolean; lens: boolean };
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

// Every frame is drawn a fraction of a pixel aside from the last, and this pass gathers them into one steady
// picture at the size of the canvas: each point looks up where it was a frame ago and keeps what it had
// there, as long as that still fits what stands around it now. Thin lines and glints come out whole instead
// of flickering, and the scene itself can be drawn with fewer pixels than are shown.
const GATHER = /* glsl */ `
uniform sampler2D t, tHist, tDepth, tAO; uniform vec2 uIn, uOut, uJit; uniform mat4 uRe; uniform float uKeep, uAoOn;
vec3 enc( vec3 c ) { c = c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); return vec3( dot( c, vec3( 0.25, 0.5, 0.25 ) ), 0.5 * ( c.r - c.b ), dot( c, vec3( -0.25, 0.5, -0.25 ) ) ); }
vec3 dec( vec3 y ) { float q = y.x - y.z; vec3 c = max( vec3( q + y.y, y.x + y.z, q - y.y ), 0.0 ); return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 0.01 ); }
void main() {
  vec2 q = vUv * uIn + uJit; ivec2 c0 = ivec2( floor( q ) ), hi = ivec2( uIn ) - 1, dp = c0;
  float ratio = uOut.x / uIn.x, ks = 1.9 * ratio * ratio, ws = 0.0, near = 0.0, dz = 2.0;
  float ao = uAoOn > 0.5 ? texture( tAO, ( vec2( c0 ) + 0.5 ) / uIn ).r : 1.0;
  vec3 sum = vec3( 0.0 ), m1 = vec3( 0.0 ), m2 = vec3( 0.0 );
  for ( int y = -1; y < 2; y ++ ) for ( int x = -1; x < 2; x ++ ) {
    #ifdef LIGHT
      if ( x * y != 0 ) continue;
    #endif
    ivec2 s = clamp( c0 + ivec2( x, y ), ivec2( 0 ), hi ); vec3 l = min( texelFetch( t, s, 0 ).rgb, vec3( 60.0 ) );
    l *= mix( ao, 1.0, smoothstep( 1.2, 3.5, dot( l, vec3( 0.3, 0.6, 0.1 ) ) ) );
    vec3 c = enc( l ); vec2 d = vec2( c0 + ivec2( x, y ) ) + 0.5 - q; float w = exp( -ks * dot( d, d ) );
    sum += c * w; ws += w; near = max( near, w ); m1 += c; m2 += c * c;
    #ifndef LIGHT
      if ( ( x + y ) % 2 == 0 )
    #endif
    { float z = texelFetch( tDepth, s, 0 ).r; if ( z < dz ) { dz = z; dp = s; } }
  }
  vec3 cur = sum / max( ws, 1e-5 );
  vec2 now = ( vec2( dp ) + 0.5 - uJit ) / uIn; vec4 was = uRe * vec4( now * 2.0 - 1.0, dz * 2.0 - 1.0, 1.0 );
  vec2 mv = now - ( was.xy / was.w * 0.5 + 0.5 ), h = vUv - mv;
  float have = 0.0; vec3 old = cur;
  if ( uKeep > 0.5 && was.w > 0.0 && all( greaterThan( h, vec2( 0.0 ) ) ) && all( lessThan( h, vec2( 1.0 ) ) ) ) {
    // Catmull-Rom in five taps: a history that is resampled every frame must not go soft
    vec2 p = h * uOut, b = floor( p - 0.5 ) + 0.5, f = p - b, f2 = f * f;
    vec2 w0 = f * ( f - 0.5 * ( f2 + 1.0 ) ), w3 = 0.5 * ( f2 * f - f2 ), w1 = 1.5 * f2 * f - 2.5 * f2 + 1.0, w2 = 1.0 - w0 - w1 - w3, w12 = w1 + w2;
    vec2 a = ( b - 1.0 ) / uOut, m = ( b + w2 / w12 ) / uOut, z = ( b + 2.0 ) / uOut;
    if ( dot( mv * uOut, mv * uOut ) < 1e-4 ) { vec4 same = texelFetch( tHist, ivec2( gl_FragCoord.xy ), 0 ); old = enc( same.rgb ); have = same.a; } // standing still: nothing to resample
    else {
    vec4 mid = texture( tHist, m ); vec3 r = enc( mid.rgb ) * w12.x * w12.y; float k = w12.x * w12.y;
    r += enc( texture( tHist, vec2( m.x, a.y ) ).rgb ) * w12.x * w0.y; k += w12.x * w0.y;
    r += enc( texture( tHist, vec2( m.x, z.y ) ).rgb ) * w12.x * w3.y; k += w12.x * w3.y;
    r += enc( texture( tHist, vec2( a.x, m.y ) ).rgb ) * w0.x * w12.y; k += w0.x * w12.y;
    r += enc( texture( tHist, vec2( z.x, m.y ) ).rgb ) * w3.x * w12.y; k += w3.x * w12.y;
    old = r / k; have = mid.a; }
    float sp = length( mv * uOut ); vec3 mean = m1 / TAPS, dev = sqrt( max( m2 / TAPS - mean * mean, 0.0 ) ) * mix( 1.9, 1.15, clamp( sp * 0.5, 0.0, 1.0 ) ) + 0.002;
    vec3 off = old - mean, u = abs( off / dev ); float over = max( u.x, max( u.y, u.z ) ); if ( over > 1.0 ) { old = mean + off / over; have = min( have, 8.0 ); }
    have = min( have, mix( 14.0, 9.0, clamp( sp * 0.25, 0.0, 1.0 ) ) );
  }
  float w = max( near, 0.02 ); o = vec4( dec( ( old * have + cur * w ) / ( have + w ) ), have + w );
}`;

/** The gathered picture at another size; it counts for less there, so the finer one soon takes over. */
const CARRY = /* glsl */ `
uniform sampler2D t;
void main() { vec4 c = texture( t, vUv ); o = vec4( c.rgb, min( c.a, 3.0 ) ); }`;

const FINAL = /* glsl */ `
${TONE}
uniform sampler2D t, tBloom, tShaft; uniform float uTime, uExposure, uSat, uCon, uVig, uBloom, uShaft, uCrisp; uniform vec2 uPx; uniform vec3 uLift, uGain;
uniform vec4 uFlare; uniform vec3 uFlareCol; uniform float uAsp;
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 at( vec2 uv ) { return texture( t, uv ).rgb; }
void main() {
  vec2 c = vUv - 0.5; float r2 = dot( c * vec2( min( uAsp, 1.6 ), 1.0 ), c * vec2( min( uAsp, 1.6 ), 1.0 ) );
  vec3 col = at( vUv );
  #ifdef LENS
    vec2 ca = c * r2 * 0.0022; col.r = at( vUv + ca ).r; col.b = at( vUv - ca ).b;
  #endif
  if ( uCrisp > 0.0 ) { // give edges back what gathering softened, never brighter or darker than what already stands beside them
    vec3 n = fastTone( at( vUv + vec2( 0, uPx.y ) ) ), s = fastTone( at( vUv - vec2( 0, uPx.y ) ) ), e = fastTone( at( vUv + vec2( uPx.x, 0 ) ) ), w = fastTone( at( vUv - vec2( uPx.x, 0 ) ) );
    vec3 m = fastTone( col ), lo = min( m, min( min( n, s ), min( e, w ) ) ), hi = max( m, max( max( n, s ), max( e, w ) ) );
    col *= clamp( clamp( m + ( m * 4.0 - n - s - e - w ) * uCrisp, lo, hi ) / max( m, vec3( 1e-3 ) ), 0.5, 2.0 );
  }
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
  float g = hash( gl_FragCoord.xy + fract( uTime ) * 911.0 ) - 0.5; col += g * 0.008; // just enough to keep soft skies free of bands
  o = vec4( col, 1.0 );
}`;

/** Everything that has the size the scene is drawn with. */
type SceneSet = { rt: WebGLRenderTarget; mips: WebGLRenderTarget[]; aoA: WebGLRenderTarget | null; aoB: WebGLRenderTarget | null; shA: WebGLRenderTarget | null; shB: WebGLRenderTarget | null };
const drop = (s: SceneSet) => {
  s.rt.depthTexture?.dispose();
  for (const m of [s.rt, ...s.mips, s.aoA, s.aoB, s.shA, s.shB]) m?.dispose();
};

/** Takes a set that fits from the ones kept, or makes it; the one unused for longest goes when there are more than three. */
const reuse = <T>(kept: T[], fits: (t: T) => boolean, make: () => T, discard: (t: T) => void): T => {
  const i = kept.findIndex(fits);
  const set = i < 0 ? make() : kept.splice(i, 1)[0];
  kept.unshift(set);
  while (kept.length > 3) discard(kept.pop()!);
  return set;
};

const LEVELS = 6;
/** Where in the pixel each frame samples: sixteen points that fill it evenly in any order they are cut off. */
const halton = (i: number, b: number) => {
  let f = 1, r = 0;
  for (; i > 0; i = Math.floor(i / b)) (f /= b), (r += f * (i % b));
  return r;
};
const JITTER = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

/** HDR picture -> contact shadows, gathering over time, bloom, sun shafts, lens, film curve -> screen. */
export class Post {
  rt!: WebGLRenderTarget;
  /** The gathered picture, this frame's and the last one's. */
  private hist: WebGLRenderTarget[] = [];
  private keep = false;
  private n = 0;
  private jit = new Vector2();
  private vp = new Matrix4();
  private vpWas = new Matrix4();
  private eyeWas = new Vector3();
  private gather!: Pass;
  private gatherU = { t: { value: null }, tHist: { value: BLACK }, tDepth: { value: null }, tAO: { value: WHITE }, uIn: { value: new Vector2() }, uOut: { value: new Vector2() }, uJit: { value: this.jit }, uRe: { value: new Matrix4() }, uKeep: { value: 0 }, uAoOn: { value: 0 } };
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
  private carry = new Pass(CARRY, { t: { value: null } });
  /** Sizes in use, newest first. A visit goes back and forth between three: moving outdoors, moving in a room, resting. */
  private shownSets: WebGLRenderTarget[][] = [];
  private sceneSets: SceneSet[] = [];
  /** Every pixel of the screen is drawn, and the camera rests: nothing was lost that would have to be given back. */
  whole = false;
  private final!: Pass;
  private w = 0;
  private h = 0;
  private W = 0;
  private H = 0;
  private flare = 0;
  private sunNdc = new Vector3();
  /** Contact shadows can be dropped on a struggling machine. */
  contact = true;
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

  /** The next frame has nothing to do with the last one (another scene, a cut). */
  forget() {
    this.keep = false;
  }

  private build() {
    const f = (v: unknown) => ({ value: v });
    this.gather = new Pass(GATHER, this.gatherU, this.level.light ? { LIGHT: "", TAPS: "5.0" } : { TAPS: "9.0" });
    this.final = new Pass(
      FINAL,
      { t: f(null), tBloom: f(BLACK), tShaft: f(BLACK), uTime: U.uTime, uExposure: f(1), uSat: f(1), uCon: f(1), uVig: f(0.3), uBloom: f(0), uShaft: f(0), uCrisp: f(0), uPx: f(new Vector2()), uLift: f(new Color()), uGain: f(new Color()), uFlare: f(new Vector4()), uFlareCol: f(new Color()), uAsp: f(1) },
      this.level.lens ? { LENS: "" } : {},
    );
    this.ao = this.level.ao ? new Pass(AO, { tDepth: this.depth, uProj: this.proj, uNF: this.nf, uPx: f(new Vector2()), uRadius: f(0.55) }, { TAPS: this.level.ao }) : null;
  }

  /** Pixels the scene is drawn with, and pixels of the canvas it is shown on. */
  setSize(w: number, h: number, W: number, H: number) {
    [w, h, W, H] = [w, h, W, H].map((v) => Math.max(8, Math.round(v)));
    const scene = w !== this.w || h !== this.h;
    const shown = W !== this.W || H !== this.H;
    if (scene) this.sizeScene(w, h);
    if (shown) this.sizeShown(W, H);
  }

  private sizeShown(w: number, h: number) {
    const same = this.keep && this.hist.length > 1 && Math.abs(w / h / (this.W / this.H) - 1) < 0.01;
    this.W = w;
    this.H = h;
    const next = reuse(
      this.shownSets,
      (m) => m[0].width === w && m[0].height === h,
      () => [0, 1].map(() => new WebGLRenderTarget(w, h, { type: HalfFloatType, format: RGBAFormat, depthBuffer: false })),
      (m) => m.forEach((t) => t.dispose()),
    );
    if (same && next !== this.hist) {
      this.carry.u.t.value = this.hist[1].texture;
      this.carry.render(this.r, next[1]);
    }
    this.hist = next;
    this.keep = same;
  }

  private sizeScene(w: number, h: number) {
    this.w = w;
    this.h = h;
    Object.assign(this, reuse(this.sceneSets, (m) => m.rt.width === w && m.rt.height === h, () => this.makeScene(w, h), drop));
  }

  private makeScene(w: number, h: number): SceneSet {
    // 11-11-10 bit floats halve the memory traffic, which is what integrated graphics run out of first
    const type = this.level.packed ? UnsignedInt101111Type : HalfFloatType;
    const format = this.level.packed ? RGBFormat : RGBAFormat;
    const depthTexture = new DepthTexture(w, h, UnsignedIntType);
    depthTexture.minFilter = depthTexture.magFilter = NearestFilter;
    const half = () => (this.level.ao ? new WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { type: UnsignedByteType, format: RedFormat, depthBuffer: false }) : null);
    const mk = (d: number) => new WebGLRenderTarget(Math.max(2, w >> d), Math.max(2, h >> d), { type, format, depthBuffer: false });
    return {
      rt: new WebGLRenderTarget(w, h, { type, format, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture, stencilBuffer: false }),
      aoA: half(),
      aoB: half(),
      mips: this.level.bloom ? Array.from({ length: LEVELS }, (_, i) => mk(i + 1)) : [],
      shA: this.level.shafts ? mk(2) : null,
      shB: this.level.shafts ? mk(2) : null,
    };
  }

  dispose() {
    this.sceneSets.splice(0).forEach(drop);
    this.shownSets.splice(0).forEach((m) => m.forEach((t) => t.dispose()));
    this.mips = [];
    this.hist = [];
    this.aoA = this.aoB = this.shA = this.shB = null;
  }

  begin() {
    U.uHdr.value = 1;
    U.uRes.value.set(this.w, this.h);
    this.r.setRenderTarget(this.rt);
  }

  render(scene: Object3D, camera: PerspectiveCamera, dt: number) {
    const { r, w, h, W, H, level: L } = this;
    this.begin();
    const e = camera.projectionMatrix.elements;
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const [jx, jy] = JITTER[this.n++ % JITTER.length];
    this.jit.set(jx, jy);
    const [e8, e9] = [e[8], e[9]];
    e[8] -= (2 * jx) / w;
    e[9] -= (2 * jy) / h;
    r.render(scene, camera);
    this.depth.value = this.rt.depthTexture;
    this.proj.value.set(e[0], e[5], -e[8], -e[9]);
    this.nf.value.set(camera.near, camera.far);

    const aoB = this.contact ? this.aoB : null;
    if (this.ao && this.aoA && aoB) {
      (this.ao.u.uPx.value as Vector2).set(1 / w, 1 / h);
      this.ao.render(r, this.aoA);
      this.aoBlur.u.t.value = this.aoA.texture;
      (this.aoBlur.u.uPx.value as Vector2).set(2 / w, 2 / h);
      this.aoBlur.render(r, aoB);
    }

    e[8] = e8;
    e[9] = e9;
    // a jump of the camera leaves nothing to carry over
    if (camera.position.distanceTo(this.eyeWas) > 9) this.keep = false;
    this.eyeWas.copy(camera.position);
    const g0 = this.gather.u;
    g0.t.value = this.rt.texture;
    g0.tHist.value = this.hist[1].texture;
    g0.tDepth.value = this.rt.depthTexture;
    g0.tAO.value = aoB ? aoB.texture : WHITE;
    g0.uAoOn.value = aoB ? 1 : 0;
    (g0.uIn.value as Vector2).set(w, h);
    (g0.uOut.value as Vector2).set(W, H);
    (g0.uRe.value as Matrix4).copy(this.vp).invert().premultiply(this.vpWas);
    g0.uKeep.value = this.keep ? 1 : 0;
    this.gather.render(r, this.hist[0]);
    this.vpWas.copy(this.vp);
    this.keep = true;
    const shown = this.hist[0];
    this.hist.reverse();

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
      this.mask.u.t.value = shown.texture;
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
        const src = i ? this.mips[i - 1] : shown;
        d.t.value = src.texture;
        d.first.value = i ? 0 : 1;
        px.set(0.5 / this.mips[i].width, 0.5 / this.mips[i].height);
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
    u.t.value = shown.texture;
    u.tBloom.value = L.bloom ? this.mips[0].texture : BLACK;
    u.tShaft.value = shaftK > 0 ? this.shA!.texture : BLACK;
    u.uShaft.value = shaftK;
    // the coarser the scene is drawn, the more there is to give back
    u.uCrisp.value = this.whole ? 0 : 0.06 + 0.2 * Math.min(1, Math.max(0, W / w - 1) / 0.45);
    (u.uPx.value as Vector2).set(1 / W, 1 / H);
    u.uExposure.value = g.exposure * this.pulse;
    u.uSat.value = g.saturation;
    u.uCon.value = g.contrast;
    u.uVig.value = g.vignette;
    u.uBloom.value = L.bloom ? g.bloom : 0;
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
    for (const p of [this.gather, this.carry, this.down, this.up, this.ao, this.aoBlur, this.mask, this.shaft, this.final]) p?.compile(this.r);
  }
}
const tmp = new Vector3();
