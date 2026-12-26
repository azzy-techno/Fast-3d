import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace, type Texture } from "three";
import { cityMaterial, TAIL } from "./facade";

/** Street grid shared with the layout: blocks of 96 m, streets 16 m wide. Three.js street coordinates. */
export const BLOCK = 96;
export const STREET = 16;
export const X0 = 48; // a street runs along x = 48 + i * 96
export const Z0 = 26.4; // the boulevard in front of the tower; streets run along z = 26.4 - j * 96
/** Shoreline (three z) as a function of x: a gentle bay. */
export const shore = (x: number) => 266 + 14 * Math.sin(x * 0.0052 + 0.6) + 5 * Math.sin(x * 0.017);
export const SHORE_GLSL = /* glsl */ `float shore( float x ) { return 266.0 + 14.0 * sin( x * 0.0052 + 0.6 ) + 5.0 * sin( x * 0.017 ); }`;

/**
 * The park and the tower's plot, painted once on a canvas: 4 cm per pixel is enough for the roof and the
 * galleries, and it costs no download. Canvas y runs south (three +z).
 */
export function paintPark(size: number): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const S = size / 80;
  g.scale(S, S);
  g.translate(40, 40);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#48652f";
  g.fillRect(-40, -40, 80, 80);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${60 + rnd() * 60},${95 + rnd() * 45},${35 + rnd() * 25},0.10)`;
    g.beginPath();
    g.ellipse(-40 + rnd() * 80, -40 + rnd() * 80, 1 + rnd() * 4, 1 + rnd() * 3, rnd() * 3, 0, 7);
    g.fill();
  }
  // mown stripes
  g.fillStyle = "rgba(255,255,200,0.035)";
  for (let i = -40; i < 40; i += 5) g.fillRect(i, -40, 2.5, 80);
  const path = (w: number, col: string, draw: () => void) => {
    g.lineCap = "round";
    g.lineWidth = w + 0.5;
    g.strokeStyle = "#8d8473";
    g.beginPath();
    draw();
    g.stroke();
    g.lineWidth = w;
    g.strokeStyle = col;
    g.beginPath();
    draw();
    g.stroke();
  };
  const all = () => {
    g.moveTo(-40, 0), g.lineTo(40, 0), g.moveTo(0, -40), g.lineTo(0, 40);
    g.moveTo(-36, -30), g.quadraticCurveTo(-36, -36, -30, -36), g.lineTo(30, -36), g.quadraticCurveTo(36, -36, 36, -30), g.lineTo(36, 30), g.quadraticCurveTo(36, 36, 30, 36), g.lineTo(-30, 36), g.quadraticCurveTo(-36, 36, -36, 30), g.closePath();
    g.moveTo(-36, -20), g.bezierCurveTo(-20, -30, -14, -8, 0, -12), g.moveTo(36, 22), g.bezierCurveTo(24, 26, 16, 10, 0, 13);
  };
  path(3, "#cbb995", all);
  // central plaza: concentric stone rings
  for (const [r, col] of [[12, "#d8ccb4"], [10.6, "#b9a887"], [9.9, "#d8ccb4"], [7.4, "#a8977a"], [6.7, "#d8ccb4"]] as [number, string][]) (g.fillStyle = col), g.beginPath(), g.arc(0, 0, r, 0, 7), g.fill();
  g.strokeStyle = "rgba(90,75,55,0.4)";
  g.lineWidth = 0.08;
  for (let i = 0; i < 24; i++) (g.beginPath(), g.moveTo(Math.cos(i * 0.2618) * 5.6, Math.sin(i * 0.2618) * 5.6), g.lineTo(Math.cos(i * 0.2618) * 12, Math.sin(i * 0.2618) * 12), g.stroke());
  // games court (south-west) and playground (south-east)
  g.fillStyle = "#a34a31";
  g.fillRect(-33, 9, 28, 18);
  g.fillStyle = "#2f6f78";
  g.fillRect(-31, 11, 24, 14);
  g.strokeStyle = "#f2efe6";
  g.lineWidth = 0.14;
  g.strokeRect(-30.6, 11.4, 23.2, 13.2);
  g.beginPath(), g.moveTo(-19, 11.4), g.lineTo(-19, 24.6), g.stroke();
  g.beginPath(), g.arc(-19, 18, 1.9, 0, 7), g.stroke();
  for (const sx of [-30.6, -7.4]) (g.beginPath(), g.arc(sx, 18, 5.4, sx < -19 ? -1.35 : 1.8, sx < -19 ? 1.35 : 4.5), g.stroke(), g.strokeRect(sx < -19 ? sx : sx - 4.4, 16.2, 4.4, 3.6));
  g.fillStyle = "#d9b26a";
  g.beginPath(), g.ellipse(21, 21, 10, 7.5, 0.2, 0, 7), g.fill();
  for (const [x, y, r, col] of [[17, 20, 2.6, "#3c8fb0"], [24, 23, 2, "#d0643c"], [23, 17.5, 1.5, "#e3c24a"]] as [number, number, number, string][]) (g.fillStyle = col), g.beginPath(), g.arc(x, y, r, 0, 7), g.fill();
  // flower beds
  for (let i = 0; i < 26; i++) {
    const a = i * 0.785 + 0.39, r = i < 8 ? 14.2 : 0;
    const x = r ? Math.cos(a) * r : -34 + rnd() * 68, y = r ? Math.sin(a) * r : (rnd() > 0.5 ? 1 : -1) * (31 + rnd() * 2);
    for (let k = 0; k < 40; k++) (g.fillStyle = ["#c74a63", "#e2ad35", "#e9e2ef", "#b15aa0"][(i + (k & 1)) % 4]), g.beginPath(), g.arc(x + (rnd() - 0.5) * 2.4, y + (rnd() - 0.5) * 1.6, 0.16, 0, 7), g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/** The tower's own plot as seen from above: forecourt, pool, planters, garden and car park. */
export function paintPlot(size: number): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.scale(size / 80, size / 80);
  g.translate(40, 61.6); // origin at the entrance, y runs south
  const box = (col: string, x: number, y: number, w: number, h: number) => ((g.fillStyle = col), g.fillRect(x, y, w, h));
  box("#a8a093", -40, -62, 80, 80);
  box("#4d4a48", -3, 1, 6, 17);
  box("#48652f", -39, -58, 16, 50);
  box("#3c5a28", -37, -56, 12, 46);
  box("#c6b592", -32, -58, 2.4, 50);
  box("#4b4b4e", 23, -60, 16, 56);
  g.fillStyle = "#d8d6cf";
  for (let y = -59; y < -6; y += 2.8) g.fillRect(24, y, 5.2, 0.14), g.fillRect(33, y, 5.2, 0.14);
  box("#5b5148", -22, 11.3, 9, 4.4);
  box("#2b5a66", -21.7, 11.6, 8.4, 3.8);
  for (const [x, y] of [[-7.5, 5.5], [7.5, 5.5], [-7.5, 12.5], [7.5, 12.5], [-16, 9], [16, 9], [-25, 6], [25, 6]]) box("#6e675d", x - 1.1, y - 1.1, 2.2, 2.2), box("#3f5a2a", x - 0.9, y - 0.9, 1.8, 1.8);
  for (const x of [-16.5, 7.5]) box("#3f5a2a", x, 1, 9, 1.2);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

const VS = /* glsl */ `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const FS = /* glsl */ `
varying vec3 vW; uniform sampler2D tPark, tPlot, tAsphalt, tPaving;
${SHORE_GLSL}
float ln( float d, float w, float aa ) { return fBox( d, w, aa ); }
void main() {
  vec2 p = vW.xz;
  float sh = shore( p.x ) - p.y; if ( sh < -1.0 ) discard;
  vec2 fw = fwidth( p ); float aa = max( fw.x, fw.y ) + 0.01, dist = distance( vW, cameraPosition ), nearK = clamp( 1.0 - aa * 1.6, 0.0, 1.0 );
  // distance to the nearest street axis in both directions, and position along it
  vec2 g = vec2( p.x - ${X0.toFixed(1)}, ${Z0.toFixed(1)} - p.y ); vec2 id = floor( g / 96.0 + 0.5 ), a = g - id * 96.0; vec2 ad = abs( a );
  bool city = p.y < 230.0 && sh > 16.0; float boul = step( abs( id.y ), 0.1 );
  float rx = 5.6, ry = mix( 5.6, 8.4, boul );                                   // half carriageway width: north-south, east-west
  float n1 = mix( 0.5, fNoise( p * 0.9 ), clamp( 1.6 - aa * 1.2, 0.0, 1.0 ) ), n2 = fNoise( p * 0.11 ), n3 = mix( 0.5, fNoise( p * 5.0 ), clamp( 1.5 - aa * 7.0, 0.0, 1.0 ) );
  vec2 blk = floor( ( g ) / 96.0 ); float bh = fHash( blk + 17.0 );
  vec3 asph = texture2D( tAsphalt, p / 3.0 ).rgb, pave = texture2D( tPaving, p / 2.4 ).rgb;
  asph = mix( vec3( 0.75 ), asph, nearK ); pave = mix( vec3( 0.72 ), pave, nearK );
  float dR = min( ad.x - rx, ad.y - ry );                                        // < 0 on the carriageway
  vec3 c; float gloss = 0.0, walk = 0.0;
  if ( city && dR < 0.0 ) {
    c = vec3( 0.072, 0.073, 0.078 ) * asph * ( 0.8 + 0.45 * n2 ) * ( 0.92 + 0.16 * n1 );
    bool ew = ad.y - ry < 0.0, ns = ad.x - rx < 0.0; bool cross = ew && ns;
    float along = ew ? a.x : a.y, acr = ew ? a.y : a.x, half0 = ew ? ry : rx; float acrA = abs( acr ), alA = abs( along ), stopD = alA - ( ew ? rx : ry );
    c *= 0.93 + 0.14 * smoothstep( 0.25, 0.9, abs( fract( acrA / ( half0 * 0.5 ) ) - 0.5 ) * 2.0 );    // tyre-polished tracks
    if ( ! cross ) {
      float wear = 0.55 + 0.45 * smoothstep( 0.2, 0.7, n1 ); vec3 white = vec3( 0.62, 0.61, 0.57 ), yel = vec3( 0.62, 0.4, 0.06 );
      float zeb = fBox( stopD - 2.6, 1.6, aa ) * fBand( acrA / 1.1, 0.5, 1.0, aa / 1.1 );
      float stopL = ln( stopD - 5.4, 0.22, aa ) * step( acr * sign( along ) * ( ew ? -1.0 : 1.0 ), 0.0 );
      float dash = ln( acrA - half0 * 0.5, 0.07, aa ) * fBand( along / 8.0, 0.0, 0.4, aa / 8.0 ) * step( 7.0, stopD ), edge = ln( acrA - half0 + 0.35, 0.06, aa );
      c = mix( c, white, clamp( zeb + stopL + dash + edge, 0.0, 1.0 ) * wear * 0.85 );
      if ( boul * float( ew ) < 0.5 ) c = mix( c, yel, ( ln( acrA - 0.16, 0.055, aa ) ) * step( 6.0, stopD ) * wear );
    }
    gloss = 0.32;
    if ( boul > 0.5 && ew && acrA < 1.2 && stopD > 6.0 ) { c = acrA < 0.95 ? vec3( 0.07, 0.1, 0.035 ) * ( 0.7 + 0.6 * n3 ) : vec3( 0.42, 0.4, 0.36 ); gloss = 0.0; }
  } else if ( city && dR < 3.2 ) { // kerb and pavement
    c = dR < 0.28 ? vec3( 0.4, 0.38, 0.35 ) : vec3( 0.36, 0.32, 0.27 ) * pave * 1.15 * ( 0.88 + 0.2 * n2 ); walk = 1.0; gloss = 0.08;
  } else {
    vec2 bc = ( blk + 0.5 ) * 96.0; vec2 lp = g - bc;                            // inside a block, metres from its centre
    if ( blk == vec2( -1.0, -1.0 ) ) c = texture2D( tPark, vec2( lp.x, -lp.y ) / 80.0 * vec2( 1.0, -1.0 ) + 0.5 ).rgb * ( 0.85 + 0.25 * n1 );
    else if ( blk == vec2( -1.0, 0.0 ) ) c = texture2D( tPlot, vec2( lp.x, lp.y ) / 80.0 + 0.5 ).rgb * mix( vec3( 1.0 ), pave * 1.3, 0.6 ) * ( 0.9 + 0.2 * n1 );
    else if ( bh < 0.2 ) { // open parking with bays
      c = vec3( 0.085 ) * asph * ( 0.8 + 0.4 * n2 ); vec2 b = vec2( mod( lp.x, 17.0 ), lp.y ); float bay = ln( abs( fract( b.y / 2.8 ) - 0.5 ) - 0.5, 0.025, aa / 2.8 ) * step( abs( b.x - 8.5 ), 5.2 ); c = mix( c, vec3( 0.55 ), bay * 0.8 );
    } else if ( bh < 0.32 ) c = mix( vec3( 0.42, 0.33, 0.22 ), vec3( 0.33, 0.25, 0.16 ), n2 ) * ( 0.85 + 0.25 * n1 );
    else { c = vec3( 0.3, 0.28, 0.25 ) * pave * ( 0.85 + 0.3 * n2 ); float lawn = step( 0.55, fHash( floor( lp / 13.0 ) + blk ) ) * smoothstep( 6.3, 5.8, max( abs( mod( lp.x, 13.0 ) - 6.5 ), abs( mod( lp.y, 13.0 ) - 6.5 ) ) ); c = mix( c, vec3( 0.075, 0.11, 0.035 ) * ( 0.7 + 0.6 * n3 ), lawn ); }
  }
  if ( ! city && p.y > 120.0 ) { // corniche: promenade, then the beach
    c = sh > 7.0 ? vec3( 0.46, 0.41, 0.34 ) * pave * ( 0.92 + 0.16 * fBand( ( p.x + sin( p.y * 1.4 ) * 0.7 ) / 3.0, 0.5, 1.0, aa / 3.0 ) ) : mix( vec3( 0.16, 0.125, 0.085 ), vec3( 0.6, 0.48, 0.33 ), smoothstep( 0.0, 4.5, sh ) ) * ( 0.9 + 0.2 * n1 ); gloss = sh < 2.0 ? 0.5 : 0.0; }
  vec3 n = vec3( 0.0, 1.0, 0.0 ), q = vW + vec3( 0.0, uDrop, 0.0 );
  float ao = fCityAO( vec3( q.x, 0.0, q.z ), n ), sun = fSun( vW, n );
  vec3 col = fLit( c, n, vec3( q.x, 30.0, q.z ), ao, sun );
  // pools of light under the street lamps
  if ( uLamp > 0.01 && city ) { float al = ad.x < ad.y ? a.y : a.x, ac = min( ad.x, ad.y ); float aa1 = abs( al ); vec2 lq = vec2( min( abs( aa1 - 14.0 ), abs( aa1 - 38.0 ) ), ac - 5.2 ); col += c * vec3( 1.0, 0.66, 0.34 ) * uLamp * ( 2.1 + 1.1 * uNight ) * exp( -dot( lq, lq ) * 0.016 ) * step( ac, 26.0 ); }
  if ( gloss > 0.0 && dist < 420.0 ) { vec3 v = normalize( vW - cameraPosition ), r = reflect( v, normalize( vec3( ( n1 - 0.5 ) * 0.05, 1.0, ( n3 - 0.5 ) * 0.05 ) ) ); float F = pow( 1.0 - max( -v.y, 0.0 ), 4.0 ); col += ( fCube( r, 4.5 ) * 0.7 + uSunCol * sun * pow( max( dot( r, uSunDir ), 0.0 ), 26.0 ) * 0.35 ) * F * gloss * ao; }
  fOut( col, vW, 1.0 );
  ${TAIL}
}`;

export function groundMaterial(asphalt: Texture, paving: Texture, park: Texture, plot: Texture) {
  return cityMaterial({ vs: VS, fs: FS, uniforms: { tPark: { value: park }, tPlot: { value: plot }, tAsphalt: { value: asphalt }, tPaving: { value: paving } } });
}

// The Gulf: two scales of moving swell, sky and city mirrored, the sun's path glittering across it.
const SEA_FS = /* glsl */ `
varying vec3 vW;
${SHORE_GLSL}
vec2 wv( vec2 p, vec2 d, float f, float s ) { float a = dot( p, d ) * f + uTime * s; return d * cos( a ) * f; }
void main() {
  vec2 p = vW.xz; float sh = p.y - shore( p.x ); if ( sh < -1.2 ) discard;
  float dist = distance( vW, cameraPosition ), k = clamp( 1.0 - dist / 900.0, 0.0, 1.0 );
  vec2 s = vec2( 0.0 ); vec2 q = p + 2.6 * vec2( fNoise( p * 0.06 + uTime * 0.05 ), fNoise( p * 0.06 + 31.0 ) );
  s += wv( q, vec2( 0.31, 0.95 ), 0.21, 0.9 ) * 0.22 + wv( q, vec2( -0.52, 0.85 ), 0.37, 1.2 ) * 0.12 + wv( q, vec2( 0.86, 0.5 ), 0.61, 1.6 ) * 0.07;
  float a1 = fNoise( p * 0.8 + vec2( uTime * 0.6, uTime * 0.35 ) ), a2 = fNoise( p * 0.8 + vec2( 9.0 - uTime * 0.45, uTime * 0.5 ) ), b1 = fNoise( p * 2.7 + uTime * vec2( 0.9, -0.6 ) ), b2 = fNoise( p * 2.7 + vec2( 5.0 + uTime * 0.7, uTime * 0.8 ) );
  s += ( vec2( a1, a2 ) - 0.5 ) * 0.17 + ( vec2( b1, b2 ) - 0.5 ) * 0.13 * k;
  vec3 v = normalize( vW - cameraPosition ); float gr = max( -v.y, 0.02 ); s *= mix( 0.35, 1.0, k );
  vec3 n = normalize( vec3( -s.x, 1.0, -s.y ) ), r = reflect( v, n ); r.y = abs( r.y ) + 0.01; r = normalize( r );
  float F = 0.03 + 0.97 * pow( 1.0 - max( dot( -v, n ), 0.0 ), 5.0 );
  float sun = fSun( vW, vec3( 0.0, 1.0, 0.0 ) );
  vec3 deep = mix( vec3( 0.012, 0.05, 0.062 ), vec3( 0.05, 0.19, 0.18 ), exp( -max( sh, 0.0 ) / 26.0 ) );
  vec3 col = deep * ( fSky( vec3( 0.0, 1.0, 0.0 ) ) + uSunCol * uSunDir.y * sun ) * 0.5 * ( 1.0 - F ) + fCube( r, 1.5 + ( 1.0 - k ) * 1.5 ) * F;
  float g = max( dot( r, uSunDir ), 0.0 ); col += uSunCol * F * ( 26.0 * pow( g, 900.0 ) + 3.5 * pow( g, 90.0 ) ) * sun;
  float foam = smoothstep( 0.55, 0.8, fNoise( p * 0.7 + uTime * 0.2 ) + 0.7 * exp( -abs( sh - 1.6 - 1.4 * sin( uTime * 0.5 + p.x * 0.05 ) ) * 1.1 ) - 0.25 ); col = mix( col, fLit( vec3( 0.8 ), vec3( 0.0, 1.0, 0.0 ), vec3( 0.0, 50.0, 0.0 ), 1.0, sun ), foam * smoothstep( 7.0, 0.5, sh ) * 0.8 );
  fOut( col, vW, 1.0 );
  ${TAIL}
}`;
export const seaMaterial = () => cityMaterial({ vs: VS, fs: SEA_FS });
