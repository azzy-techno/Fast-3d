import { Color, CubeTexture, DataTexture, LinearFilter, Matrix4, Vector2, Vector3, Vector4, type Texture, type WebGLProgramParametersWithUniforms } from "three";

/**
 * State shared by every shader in the tour: one sun, one sky, one air, one clock. Uniform objects are
 * handed to each program by reference, so changing a value here changes the whole picture.
 */
const black = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
black.needsUpdate = true;
const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;
export const BLACK = black as Texture;
export const WHITE = white as Texture;

const dark = new CubeTexture(Array.from({ length: 6 }, () => new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)) as unknown as HTMLImageElement[]);
dark.minFilter = dark.magFilter = LinearFilter;
dark.generateMipmaps = false;
dark.needsUpdate = true;

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new Vector3(-0.5279, 0.2164, 0.8212) },
  /** Irradiance of the sun on a surface facing it. */
  uSunCol: { value: new Color(4.9, 3.0, 1.5) },
  /** Radiance of the sky overhead, at the horizon away from the sun, and at the horizon below the sun. */
  uSkyUp: { value: new Color(0.34, 0.34, 0.44) },
  uSkyHor: { value: new Color(0.6, 0.47, 0.4) },
  uSkySun: { value: new Color(1.7, 1.0, 0.46) },
  /** Tint of the baked daylight, and strength of the baked lamps. */
  uDayK: { value: new Color(1, 1, 1) },
  uLampK: { value: 1 },
  /** 0 = lamps off, 1 = street lamps, headlights and windows on. */
  uLamp: { value: 0 },
  uDusk: { value: 0 },
  uNight: { value: 0 },
  /** Air: colour away from / towards the sun; x density, y height falloff, z maximum. */
  uFogA: { value: new Color(0.6, 0.5, 0.48) },
  uFogB: { value: new Color(1.9, 1.15, 0.55) },
  uFogK: { value: new Vector4(0.00095, 0.012, 0.92, 0) },
  /** Height of the scene origin above the street (galleries and the roof stand above the city). */
  uDrop: { value: 0 },
  /** Sun shadows: the city (static), the scene itself (static), moving things (every frame). */
  uShA: { value: null as Texture | null },
  uShB: { value: null as Texture | null },
  uShC: { value: null as Texture | null },
  uShAM: { value: new Matrix4() },
  uShBM: { value: new Matrix4() },
  uShCM: { value: new Matrix4() },
  /** 1 where the matching map above is in use; w = shadow filter radius scale. */
  uShOn: { value: new Vector4(0, 0, 0, 1) },
  /** Sky visibility of the city at street level, 14 m and 45 m (rgb), over uAOBox (centre x, z, half size). */
  uAO: { value: WHITE },
  uAOBox: { value: new Vector3(0, 0, 1) },
  /** Surroundings as seen from the tower, for mirror-like glass and car paint. */
  uCube: { value: dark as CubeTexture },
  uCube0: { value: dark as CubeTexture },
  /** 1 while the surroundings are being captured (the sun itself is left out: it is lit analytically). */
  uCapture: { value: 0 },
  /** 1 while drawing into the HDR target, 0 when drawing straight to the screen. */
  uHdr: { value: 0 },
  uExposure: { value: 1 },
  uRes: { value: new Vector2(1, 1) },
  /** Floor mirror. */
  uPlanar: { value: BLACK },
  uPlanarOn: { value: 0 },
  uPlanarM: { value: new Matrix4() },
};
export type SharedUniforms = typeof U;

export const bindShared = (shader: WebGLProgramParametersWithUniforms | { uniforms: Record<string, unknown> }) => Object.assign(shader.uniforms as object, U);

/** Filmic curve and its exact inverse (so signs and logos can be drawn in their own colours). */
export const TONE = /* glsl */ `
vec3 fastTone( vec3 x ) { x = max( x, vec3( 0.0 ) ); return clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 ); }
vec3 fastToneInv( vec3 y ) { y = clamp( y, 0.0, 1.0 ) * 0.94; vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y; return ( -b + sqrt( b * b + 0.56 * a * y ) ) / ( 2.0 * a ); }
`;

export const DECL = /* glsl */ `
#ifndef FAST_DECL
#define FAST_DECL
uniform float uTime, uLampK, uLamp, uDusk, uNight, uDrop, uHdr, uExposure, uPlanarOn, uCapture;
uniform vec3 uSunDir, uSunCol, uSkyUp, uSkyHor, uSkySun, uDayK, uFogA, uFogB, uAOBox;
uniform vec4 uFogK, uShOn;
uniform vec2 uRes;
uniform highp sampler2DShadow uShA, uShB, uShC;
uniform mat4 uShAM, uShBM, uShCM, uPlanarM;
uniform sampler2D uAO, uPlanar;
uniform samplerCube uCube;

float fHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec2 fHash2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ); }
float fNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( fHash( i ), fHash( i + vec2( 1, 0 ) ), f.x ), mix( fHash( i + vec2( 0, 1 ) ), fHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }

// Edges and repeating patterns averaged over the width w that one pixel covers. Anything finer than a pixel
// then settles to its mean, where a hard step would sparkle as soon as the camera moves.
float fEdge( float a, float x, float w ) { return clamp( ( x - a ) / w + 0.5, 0.0, 1.0 ); }
float fBox( float x, float h, float w ) { return clamp( ( min( x + 0.5 * w, h ) - max( x - 0.5 * w, -h ) ) / w, 0.0, 1.0 ); }
float fSum( float x, float a, float b ) { return floor( x ) * ( b - a ) + clamp( fract( x ) - a, 0.0, b - a ); }
float fBand( float x, float a, float b, float w ) { w = max( w, 1e-3 ); return ( fSum( x + 0.5 * w, a, b ) - fSum( x - 0.5 * w, a, b ) ) / w; }

float fPcf( highp sampler2DShadow s, vec3 c, vec2 r ) {
  float v = texture( s, c ) * 2.0;
  v += texture( s, c + vec3( r.x, r.y * 0.35, 0.0 ) ) + texture( s, c + vec3( -r.x * 0.35, r.y, 0.0 ) );
  v += texture( s, c + vec3( -r.x, -r.y * 0.35, 0.0 ) ) + texture( s, c + vec3( r.x * 0.35, -r.y, 0.0 ) );
  return v / 6.0;
}
float fMap( highp sampler2DShadow s, mat4 m, vec3 p, vec2 r ) {
  vec3 c = ( m * vec4( p, 1.0 ) ).xyz;
  vec3 e = abs( c - 0.5 );
  if ( max( e.x, max( e.y, e.z ) ) > 0.497 ) return 1.0;
  return fPcf( s, c, r );
}
/** The tower's own shadow over the city: a ray against its volume, in street coordinates. */
float fTower( vec3 p ) {
  vec3 inv = 1.0 / uSunDir, a = ( vec3( -20.0, 0.0, -26.0 ) - p ) * inv, b = ( vec3( 20.0, 64.6, 0.0 ) - p ) * inv;
  vec3 lo = min( a, b ), hi = max( a, b ); float t0 = max( lo.x, max( lo.y, lo.z ) ), t1 = min( hi.x, min( hi.y, hi.z ) );
  return 1.0 - smoothstep( 0.0, 1.0 + t0 * 0.012, t1 - max( t0, 0.0 ) );
}
/** Share of the sun reaching a point with normal n (world space). */
float fSun( vec3 p, vec3 n ) {
  float nl = dot( n, uSunDir ); if ( nl <= 0.0 || uSunCol.r < 0.01 ) return 0.0;
  float slope = sqrt( 1.0 - nl * nl ), v = 1.0;
  #ifdef FAST_CITY
    vec3 q = p + vec3( 0.0, uDrop, 0.0 );
    if ( uShOn.x > 0.5 ) v *= fMap( uShA, uShAM, q + n * ( 0.12 + 0.35 * slope ), vec2( 0.0004, 0.0008 ) * uShOn.w );
    v *= fTower( q + n * 0.05 );
  #else
    if ( uShOn.x > 0.5 ) v *= fMap( uShA, uShAM, p + vec3( 0.0, uDrop, 0.0 ) + n * 0.3, vec2( 0.0005, 0.001 ) );
  #endif
  if ( uShOn.y > 0.5 && v > 0.0 ) v *= fMap( uShB, uShBM, p + n * ( 0.012 + 0.03 * slope ), vec2( 0.00035, 0.0007 ) * uShOn.w );
  if ( uShOn.z > 0.5 && v > 0.0 ) v *= fMap( uShC, uShCM, p + n * ( 0.02 + 0.03 * slope ), vec2( 0.0005, 0.001 ) );
  return v;
}
/** Light from the open sky on a surface (irradiance). */
vec3 fSky( vec3 n ) {
  vec3 h = normalize( vec3( uSunDir.x, 0.0, uSunDir.z ) );
  vec3 c = mix( uSkyHor * 0.42, uSkyUp * 1.1, n.y * 0.5 + 0.5 ) + uSkyHor * 0.35 * ( 1.0 - n.y * n.y );
  return 3.14159 * ( c + uSkySun * 0.2 * max( dot( n, h ) * 0.7 + 0.3, 0.0 ) );
}
/** Radiance of the sky and haze in a direction: cheap reflections and fog. */
vec3 fAir( vec3 d ) { float s = max( dot( d, uSunDir ), 0.0 ); return mix( uFogA, uFogB, pow( s, 5.0 ) * 0.85 + 0.12 * s ); }
float fCityAO( vec3 q, vec3 n ) {
  vec2 uv = ( q.xz + n.xz * 1.6 - uAOBox.xy ) / uAOBox.z * 0.5 + 0.5;
  vec3 a = texture2D( uAO, uv ).rgb; float h = max( q.y, 0.0 );
  float v = h < 14.0 ? mix( a.r, a.g, h / 14.0 ) : mix( a.g, a.b, clamp( ( h - 14.0 ) / 31.0, 0.0, 1.0 ) );
  return mix( v, 1.0, smoothstep( 45.0, 120.0, h ) );
}
vec3 fFog( vec3 c, vec3 wp ) {
  vec3 d = wp - cameraPosition; float L = length( d );
  float h = max( ( wp.y + cameraPosition.y ) * 0.5 + uDrop, 0.0 );
  float k = ( 1.0 - exp( -pow( L * uFogK.x, 1.3 ) ) ) * mix( 1.0, exp( -h * uFogK.y ), 0.7 ) * uFogK.z;
  k = mix( k, 1.0, smoothstep( 900.0, 3300.0, L ) ); // where sea and sky meet there is no edge, only haze
  return mix( c, fAir( d / L ), clamp( k, 0.0, 1.0 ) );
}
#endif
`;

export const isHdr = () => U.uHdr.value > 0.5;
