import { DoubleSide, FrontSide, ShaderMaterial, type IUniform } from "three";
import { DECL, TONE, U } from "../gfx/shared";

/** Lighting for everything in the city: open sky with occlusion, one sun, warm street light near the ground. */
export const CITY_LIGHT = /* glsl */ `
vec3 fCube( vec3 r, float lod ) { return textureLod( uCube, vec3( r.x, r.y, r.z ), lod ).rgb * mix( vec3( 1.0 ), vec3( 0.16, 0.18, 0.24 ), uNight ); }
vec3 fLit( vec3 alb, vec3 n, vec3 q, float ao, float sun ) {
  vec3 e = fSky( n ) * ao + uSunCol * max( dot( n, uSunDir ), 0.0 ) * sun;
  e += uSunCol * vec3( 0.09, 0.075, 0.06 ) * ( 0.6 - 0.4 * n.y ) * ao;                       // light thrown back by streets and walls
  e += vec3( 1.0, 0.68, 0.38 ) * uLamp * ( 1.5 + uNight ) * exp( -max( q.y, 0.0 ) / 7.0 ) * ( 0.35 + 0.65 * ao );
  return alb * e * 0.31831;
}
void fOut( vec3 c, vec3 wp, float a ) { gl_FragColor = vec4( fFog( c, wp ), a ); }
`;

/** A shader material wired to the shared sun, sky, shadows and fog. */
export function cityMaterial(o: { vs: string; fs: string; uniforms?: Record<string, IUniform>; defines?: Record<string, unknown>; double?: boolean; transparent?: boolean; coverage?: boolean; depthWrite?: boolean; offset?: number }) {
  return new ShaderMaterial({
    uniforms: { ...U, ...(o.uniforms ?? {}) },
    defines: { FAST_CITY: "", ...(o.defines ?? {}) },
    vertexShader: o.vs,
    fragmentShader: `${DECL}\n${TONE}\n${CITY_LIGHT}\n${o.fs}`,
    side: o.double ? DoubleSide : FrontSide,
    transparent: !!o.transparent,
    alphaToCoverage: !!o.coverage,
    depthWrite: o.depthWrite ?? true,
    polygonOffset: !!o.offset,
    polygonOffsetFactor: o.offset ?? 0,
    polygonOffsetUnits: o.offset ?? 0,
  });
}
export const TAIL = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/**
 * Rooms behind glass: a ray from the pane into a box of the given size. rd.z points into the building; e is
 * the width one pixel covers there, in metres. Lamps, shelves and desks melt into the room's own colour as
 * they get too small to see.
 */
export const ROOMS = /* glsl */ `
vec3 fRoom( vec2 p, vec3 rd, vec3 size, vec2 id, float on, float e ) {
  vec2 f = clamp( p, vec2( 0.001 ), size.xy - 0.001 ); vec3 inv = 1.0 / ( abs( rd ) + 1e-4 );
  float tx = ( rd.x > 0.0 ? size.x - f.x : f.x ) * inv.x, ty = ( rd.y > 0.0 ? size.y - f.y : f.y ) * inv.y, tz = size.z * inv.z;
  float t = min( tx, min( ty, tz ) ); vec3 h = vec3( f, 0.0 ) + rd * t;
  vec2 r = fHash2( id * 1.37 + 5.1 ), r2 = fHash2( id * 2.11 + 9.7 );
  vec3 warm = mix( vec3( 1.0, 0.7, 0.42 ), vec3( 0.86, 0.92, 1.0 ), step( 0.62, r.x ) );
  vec3 wall = mix( vec3( 0.62, 0.56, 0.48 ), vec3( 0.46, 0.5, 0.54 ), r.y ), c;
  float fall = 1.0 / ( 1.0 + h.z * h.z * 0.05 );
  float ew = max( e, 0.04 );
  if ( ty <= tx && ty <= tz ) {
    float ez = ew * min( inv.y, 40.0 ); // the ceiling is seen at a slant: a pixel covers a long strip of it
    if ( rd.y > 0.0 ) c = vec3( 0.7 ) + warm * 3.4 * on * fBand( h.x / 2.2, 0.24, 0.76, ew / 2.2 ) * fBand( h.z / 1.6, 0.28, 0.72, ez / 1.6 );
    else c = wall * vec3( 0.5, 0.42, 0.36 );
  } else if ( tz <= tx ) {
    c = wall * ( 0.75 + 0.25 * fBand( h.x / size.x * 2.0 + r.x, 0.5, 1.0, ew / size.x * 2.0 ) );
    float shelf = fBand( h.x / 2.6 + r2.x, 0.3, 0.7, ew / 2.6 ) * fEdge( h.y, 1.9, ew ); c = mix( c, wall * 0.3, shelf );
    float art = fBox( h.x - size.x * ( 0.3 + 0.4 * r2.x ), 0.55, ew ) * fBox( h.y - 1.8, 0.4, ew ); c = mix( c, vec3( r2, 0.4 ) * 0.8, art * ( 1.0 - shelf ) );
  } else c = wall * 0.8;
  // a desk or a sofa halfway in
  float td = size.z * ( 0.3 + 0.25 * r2.y ) * inv.z; if ( td < t ) { vec3 q = vec3( f, 0.0 ) + rd * td; float dx = q.x - size.x * r.y; c = mix( c, vec3( 0.1, 0.09, 0.085 ), fBox( dx, 0.9, ew ) * fEdge( q.y, 0.85 + 0.35 * fBox( dx, 0.25, ew ), ew ) ); }
  // from across the street a room is one tone, a little lighter towards its ceiling
  c = mix( c, mix( wall * 0.5, vec3( 0.7 ) + warm * 0.75 * on, 0.18 + 0.5 * f.y / size.y ), smoothstep( 0.06, 0.34, e ) );
  return c * ( warm * on * 1.7 * fall + vec3( 0.05, 0.055, 0.065 ) * ( uSkyHor * 3.0 + uSunCol * 0.08 ) );
}
`;

const VS = /* glsl */ `
attribute vec4 aB; attribute vec3 aTint;
varying vec2 vU; varying vec4 vB; varying vec3 vT, vW, vN;
void main() {
  vU = uv; vB = aB; vT = aTint; vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vN = normalize( mat3( modelMatrix ) * normal );
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// aB: x style, y seed, z height of this wall's foot above the street, w total height of the building
const FS = /* glsl */ `
varying vec2 vU; varying vec4 vB; varying vec3 vT, vW, vN;
${ROOMS}
float band( float x, float a, float b, float w ) { return clamp( ( x - a ) / w + 0.5, 0.0, 1.0 ) - clamp( ( x - b ) / w + 0.5, 0.0, 1.0 ); }
void main() {
  vec3 n = normalize( vN ), q = vW + vec3( 0.0, uDrop, 0.0 );
  vec3 view = normalize( vW - cameraPosition );
  float st = floor( vB.x + 0.5 ), seed = vB.y, dist = distance( vW, cameraPosition );
  float ao = fCityAO( q, n ), sun = fSun( vW, n );
  float grime = 0.86 + 0.14 * fNoise( vU * vec2( 0.35, 0.09 ) + seed * 31.0 );
  if ( st < 0.5 || n.y > 0.5 ) { // roofs and plain solids
    vec3 a = vT; if ( n.y > 0.5 && st > 0.5 ) { a = mix( vec3( 0.5, 0.47, 0.43 ), vT, 0.35 ) * ( 0.75 + 0.35 * fNoise( vW.xz * 0.35 + seed ) ) * ( 0.9 + 0.1 * fNoise( vW.xz * 2.3 ) ); vec2 j = abs( fract( vW.xz / 6.0 ) - 0.5 ); a *= 0.9 + 0.1 * smoothstep( 0.49, 0.47, max( j.x, j.y ) ); ao = mix( ao, 1.0, 0.75 ); }
    fOut( fLit( a * grime, n, q, ao, sun ), vW, 1.0 );
    ${TAIL}
    return;
  }
  // facade frame: x along the wall, y up, z into the building
  vec3 T = normalize( vec3( -n.z, 0.0, n.x ) );
  vec3 rd = vec3( dot( view, T ), view.y, -dot( view, n ) ); rd.z = max( rd.z, 0.04 );
  vec3 sd = vec3( dot( uSunDir, T ), uSunDir.y, max( dot( uSunDir, n ), 0.02 ) );
  vec2 cell = vec2( 3.2, 3.4 ), lo = vec2( 0.75, 0.9 ), hi = vec2( 2.45, 2.75 ); float dep = 0.32; float refl = 0.12;
  vec3 wall = vT, glassTint = vec3( 0.55, 0.66, 0.72 );
  float shop = step( q.y - vB.z * 0.0, 4.6 ) * step( vB.z, 0.5 ) * step( 9.0, vB.w ) * step( st, 7.5 );
  if ( st == 1.0 ) { cell = vec2( 1.6, 3.7 ); lo = vec2( 0.04, 0.72 ); hi = vec2( 1.56, 3.66 ); dep = 0.06; refl = 0.34; wall = vT * 0.42; glassTint = mix( vec3( 0.42, 0.56, 0.66 ), vT, 0.35 ); }
  else if ( st == 3.0 ) { cell = vec2( 3.0, 3.6 ); lo = vec2( 0.03, 1.0 ); hi = vec2( 2.97, 2.95 ); dep = 0.42; refl = 0.2; }
  else if ( st == 4.0 ) { cell = vec2( 5.6, 3.3 ); lo = vec2( 0.22, 0.16 ); hi = vec2( 5.38, 2.98 ); dep = 1.55; refl = 0.12; }
  else if ( st == 5.0 ) { cell = vec2( 1.35, 3.8 ); lo = vec2( 0.3, 0.3 ); hi = vec2( 1.05, 3.55 ); dep = 0.55; refl = 0.26; }
  else if ( st == 6.0 ) { cell = vec2( 4.2, 7.4 ); lo = vec2( 0.55, 0.7 ); hi = vec2( 3.65, 6.6 ); dep = 0.7; refl = 0.24; }
  if ( shop > 0.5 ) { cell = vec2( 5.0, 4.6 ); lo = vec2( 0.3, 0.25 ); hi = vec2( 4.7, 3.35 ); dep = 0.6; refl = 0.1; wall = mix( vT, vec3( 0.2 ), 0.45 ); }
  vec2 u = vec2( vU.x, shop > 0.5 ? q.y : vU.y );
  vec2 id = floor( u / cell ), f = u - id * cell; vec2 fw = max( fwidth( u ), vec2( 1e-4 ) ); float e = max( fw.x, fw.y ), fine = 1.0 - smoothstep( 0.12, 0.42, e );
  vec2 idh = id + floor( seed * 97.0 ) * vec2( 7.0, 3.0 );
  float near = clamp( 1.6 - max( fw.x / cell.x, fw.y / cell.y ) * 3.2, 0.0, 1.0 );
  // window opening with real depth: follow the view ray to the glass, and the sun ray back out of the reveal
  vec2 s = rd.xy / rd.z * dep * near, g = f + s;
  vec2 gw = fw * ( 1.0 + 0.5 * dep );
  float open = fBand( u.x / cell.x, lo.x / cell.x, hi.x / cell.x, fw.x / cell.x ) * fBand( u.y / cell.y, lo.y / cell.y, hi.y / cell.y, fw.y / cell.y );
  float inside = band( g.x, lo.x, hi.x, gw.x ) * band( g.y, lo.y, hi.y, gw.y );
  float glass = open * mix( 1.0, inside, near );
  vec2 sh = g + sd.xy / sd.z * dep; float recess = band( sh.x, lo.x, hi.x, 0.12 + fw.x ) * band( sh.y, lo.y, hi.y, 0.12 + fw.y );
  recess = mix( 0.72, recess, near );
  // wall surface
  vec2 jt = abs( fract( vU / vec2( 1.6, 0.85 ) + vec2( floor( vU.y / 0.85 ) * 0.5, 0.0 ) ) - 0.5 );
  float joints = st == 2.0 || st == 6.0 ? 1.0 - 0.16 * near * ( 1.0 - smoothstep( 0.0, 0.02 + fw.x, 0.5 - jt.x ) * smoothstep( 0.0, 0.03 + fw.y, 0.5 - jt.y ) ) * step( fw.x, 0.2 ) : 1.0;
  vec3 a = wall * grime * joints; a *= 1.0 - 0.35 * exp( -q.y / 2.5 ) - 0.1 * smoothstep( 0.3, 0.0, abs( f.y - lo.y + 0.18 ) ) * near;
  if ( st == 4.0 && shop < 0.5 ) a = mix( a, vec3( 0.86, 0.84, 0.8 ), 0.5 * step( hi.y, f.y ) );
  vec3 wallC = fLit( a, n, q, ao, sun );
  // the reveal around the opening (or the balcony's side walls, floor and soffit)
  vec3 rn = abs( g.x - clamp( g.x, lo.x, hi.x ) ) / ( abs( s.x ) + 1e-3 ) > abs( g.y - clamp( g.y, lo.y, hi.y ) ) / ( abs( s.y ) + 1e-3 ) ? -sign( s.x ) * T : vec3( 0.0, -sign( s.y ), 0.0 );
  vec3 revC = fLit( a * 0.92, normalize( rn + n * 0.35 ), q, ao * 0.5, sun * 0.45 );
  // glass
  vec2 r = fHash2( idh + 0.5 ); float share = mix( 0.1, 0.42, uLamp ) + 0.2 * uNight; if ( shop > 0.5 ) share = mix( 0.7, 0.95, uLamp );
  float on = mix( share * 0.775, step( 1.0 - share, r.x ) * ( 0.55 + 0.45 * r.y ), near );
  vec3 pn = normalize( n + ( T * ( fHash( idh + 3.3 ) - 0.5 ) + vec3( 0.0, fHash( idh + 7.7 ) - 0.5, 0.0 ) ) * 0.03 * fine );
  vec3 rr = reflect( view, pn ); float c = clamp( -dot( view, pn ), 0.0, 1.0 ); float F = refl + ( 1.0 - refl ) * pow( 1.0 - c, 5.0 );
  vec3 env = fCube( rr, 1.0 + clamp( dist * 0.004, 0.0, 3.0 ) ) * mix( 0.55 + 0.45 * ao, 1.0, smoothstep( 0.0, 40.0, q.y ) );
  float gl = max( dot( rr, uSunDir ), 0.0 ); env += uSunCol * ( 6.0 * smoothstep( 0.9985, 0.9999, gl ) * fine + 0.9 * pow( gl, 160.0 ) ) * sun * recess;
  vec3 flatC = vec3( 0.03 ) + mix( vec3( 1.0, 0.7, 0.42 ), vec3( 0.86, 0.92, 1.0 ), step( 0.62, r.y ) * near ) * on * mix( 0.8, 1.7, uNight ), roomC = flatC;
  if ( fine > 0.0 ) roomC = mix( flatC, fRoom( g + vec2( st == 1.0 ? mod( id.x, 3.0 ) * cell.x : 0.0, 0.0 ), rd, vec3( st == 1.0 ? cell.x * 3.0 : cell.x, cell.y, shop > 0.5 ? 7.0 : 5.0 ), st == 1.0 ? vec2( floor( idh.x / 3.0 ), idh.y ) : idh, on, e ), fine );
  roomC = mix( roomC, ( vec3( 0.03 ) + vec3( 1.0, 0.76, 0.5 ) * share * mix( 0.62, 1.15, uNight ) ), 1.0 - near );
  if ( shop < 0.5 ) { float bl = step( 0.55, fHash( idh + 1.9 ) ) * fEdge( hi.y - ( hi.y - lo.y ) * fHash( idh + 2.9 ) * 0.9, g.y, fw.y ) * near; roomC = mix( roomC, vec3( 0.62, 0.58, 0.52 ) * ( 0.16 + 0.35 * on ), bl * 0.9 ); }
  vec3 glassC = roomC * glassTint * ( 1.0 - F ) + env * F * mix( vec3( 1.0 ), glassTint * 1.35, 0.5 );
  glassC += glassTint * fLit( vec3( 0.05 ), n, q, ao, sun * recess );
  // frames
  float fr = 0.0; if ( st == 2.0 ) fr = 1.0 - band( g.x, lo.x + 0.07, hi.x - 0.07, gw.x ) * band( g.y, lo.y + 0.07, hi.y - 0.07, gw.y ) * ( 1.0 - band( g.x, 1.56, 1.64, gw.x ) );
  if ( st == 3.0 ) fr = 1.0 - fBand( g.x / 1.5, 0.033, 0.967, gw.x / 1.5 );
  if ( st == 6.0 ) { vec2 m = abs( fract( ( g - lo ) / vec2( 0.62, 0.59 ) ) - 0.5 ); float star = max( m.x + m.y * 0.6, m.y + m.x * 0.6 ); fr = smoothstep( 0.44 - fw.x, 0.44 + fw.x, star ) * near * 0.92 + ( 1.0 - near ) * 0.35; }
  if ( st == 4.0 && shop < 0.5 ) { fr = 1.0 - fBand( g.x / 1.72, 0.03, 0.97, gw.x / 1.72 ); float side = step( g.x, 1.4 ) * step( 0.5, r.y ); fr = max( fr, side ); }
  if ( shop > 0.5 ) fr = 1.0 - fBand( g.x / 2.35, 0.017, 0.983, gw.x / 2.35 );
  glassC = mix( glassC, fLit( st == 4.0 || st == 6.0 ? wall * 0.9 : vec3( 0.07 ), n, q, ao * 0.7, sun * recess ), fr );
  vec3 col = mix( mix( wallC, revC, open * near ), glassC, glass );
  if ( st == 4.0 && shop < 0.5 ) { // balustrade in the plane of the facade
    float rail = open * fEdge( f.y, 1.2, fw.y ); float bars = 0.35 + 0.65 * step( 0.5, fract( seed * 13.0 ) );
    vec3 rc = bars < 0.5 ? fLit( vec3( 0.5, 0.6, 0.62 ), n, q, ao, sun ) * 0.5 + env * 0.25 : fLit( vec3( 0.12 ), n, q, ao, sun );
    float cov = bars < 0.5 ? 0.45 : max( fBand( f.x / 0.12, 0.72, 1.0, fw.x / 0.12 ), fEdge( 1.12, f.y, fw.y ) );
    col = mix( col, rc, rail * cov ); }
  if ( shop > 0.5 ) { // sign band and awnings
    float b = band( u.y, 3.5, 4.35, fw.y ) * band( f.x, 0.35, 4.65, fw.x ); vec3 hue = 0.55 + 0.45 * cos( 6.2831 * ( r.y + vec3( 0.0, 0.33, 0.67 ) ) ); hue = mix( hue, vec3( 0.78, 0.7, 0.6 ), 0.35 + 0.65 * smoothstep( 60.0, 240.0, dist ) );
    float txt = fEdge( 0.35, fNoise( vec2( f.x * 5.0 + seed * 40.0, idh.x ) ), 0.05 + fw.x * 5.0 ) * band( u.y, 3.72, 4.12, fw.y ) * band( f.x, 1.1, 3.9, fw.x );
    col = mix( col, fLit( hue * 0.35, n, q, ao, sun ) + hue * mix( 0.12, 1.1, uLamp ) + vec3( 1.0, 0.95, 0.85 ) * txt * mix( 0.5, 2.2, uLamp ) * near, b ); }
  if ( st == 1.0 || st == 5.0 ) { // slim light lines that come on in the evening
    float line = band( mod( vU.y, cell.y * 8.0 ), 0.0, 0.22, fw.y ) * step( 0.55, fract( seed * 7.7 ) ); col += vec3( 0.5, 0.8, 1.0 ) * line * uLamp * 1.8; }
  float crown = smoothstep( 6.0, 0.0, vB.w - q.y ) * step( 60.0, vB.w ) * step( 0.4, fract( seed * 3.3 ) );
  col += mix( vec3( 1.0, 0.62, 0.3 ), vec3( 0.4, 0.7, 1.0 ), step( 0.7, fract( seed * 5.1 ) ) ) * crown * uLamp * ( 0.8 + 0.8 * uNight );
  fOut( min( col, vec3( 9.0 ) ), vW, 1.0 );
  ${TAIL}
}`;

export const facadeMaterial = () => cityMaterial({ vs: VS, fs: FS });
