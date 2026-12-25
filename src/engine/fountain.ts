import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Points, Vector3, Vector4 } from "three";
import { cityMaterial, TAIL } from "./city/facade";

/** Water jets drawn entirely on the graphics card: every drop follows its own throw, lit by the real sun. */
export function makeJets(at: Vector3[], perJet: number) {
  const n = at.length * perJet;
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) seed.set([Math.floor(i / perJet), Math.random(), Math.random(), Math.random()], i * 4);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("aS", new BufferAttribute(seed, 4));
  const m = cityMaterial({
    vs: /* glsl */ `attribute vec4 aS; uniform float uTime; uniform vec2 uRes; uniform vec4 uJets[ ${at.length} ]; varying vec3 vW; varying float vA;
void main() {
  vec4 j = uJets[ int( aS.x + 0.5 ) ];
  // the five jets rise and fall in a slow wave
  float v = 4.4 + 1.5 * sin( uTime * 0.7 - aS.x * 0.9 ) + 0.35 * aS.z, life = v / 4.905, t = fract( aS.y + uTime / life ) * life, a = aS.w * 6.2831, r = 0.06 + 0.24 * aS.z * aS.z;
  vec3 p = j.xyz + vec3( cos( a ) * r * t, v * t - 4.905 * t * t, sin( a ) * r * t ); p.xz += vec2( 0.05, -0.03 ) * t * t;
  vW = p; vec4 mv = viewMatrix * vec4( p, 1.0 ); vA = mix( 0.85, 0.3, t / life ) * smoothstep( 0.0, 0.06, t );
  gl_Position = projectionMatrix * mv; gl_PointSize = clamp( uRes.y * mix( 0.012, 0.03, t / life ) / max( -mv.z, 0.5 ), 1.0, 14.0 );
}`,
    fs: /* glsl */ `varying vec3 vW; varying float vA; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot( q, q ); if ( d > 1.0 ) discard; vec3 v = normalize( vW - cameraPosition );
  float a = vA * ( 1.0 - d ) * 0.6, sun = fSun( vW, uSunDir ), fw = max( dot( v, uSunDir ), 0.0 );
  vec3 c = fSky( vec3( 0.0, 1.0, 0.0 ) ) * 0.26 + uSunCol * sun * ( 0.2 + 1.6 * pow( fw, 6.0 ) ) + vec3( 1.0, 0.8, 0.55 ) * uLamp * 0.3;
  gl_FragColor = vec4( c * a, a ); ${TAIL} }`,
    uniforms: { uJets: { value: at.map((p) => new Vector4(p.x, p.y, p.z, 1)) } },
    transparent: true,
    depthWrite: false,
  });
  m.blending = CustomBlending;
  m.blendEquation = AddEquation;
  m.blendSrc = OneFactor;
  m.blendDst = OneMinusSrcAlphaFactor;
  const pts = new Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return pts;
}
