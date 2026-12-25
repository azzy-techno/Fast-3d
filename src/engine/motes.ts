import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3, type Box3 } from "three";
import { DECL, U } from "./gfx/shared";

/** Dust in the air of a room: only the grains that drift through a sunbeam light up. */
export function makeMotes(box: Box3, count: number) {
  const size = box.getSize(new Vector3());
  const p = new Float32Array(count * 3);
  for (let i = 0; i < p.length; i++) p[i] = Math.random();
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(p, 3));
  const m = new ShaderMaterial({
    uniforms: { ...U, uMin: { value: box.min.clone() }, uSize: { value: size } },
    vertexShader: `${DECL}\nuniform vec3 uMin, uSize; varying float vL;
void main() {
  vec3 q = position; float t = uTime * 0.012; q += vec3( sin( t * 5.0 + position.z * 40.0 ) * 0.02 + t * ( 0.4 + position.y ) , sin( t * 7.0 + position.x * 50.0 ) * 0.03 - t * 0.5 * position.z, cos( t * 6.0 + position.y * 60.0 ) * 0.03 );
  vec3 w = uMin + fract( q ) * uSize; vec4 v = viewMatrix * vec4( w, 1.0 ); float d = max( 0.3, -v.z );
  float tw = 0.45 + 0.55 * sin( uTime * ( 0.6 + 2.0 * position.x ) + position.y * 60.0 );
  vL = fSun( w, uSunDir ) * tw * smoothstep( 14.0, 4.0, d ) * smoothstep( 0.4, 1.0, d ) * ( 0.25 + 3.0 * pow( max( dot( normalize( w - cameraPosition ), uSunDir ), 0.0 ), 3.0 ) );
  gl_Position = vL > 0.004 ? projectionMatrix * v : vec4( 2.0, 2.0, 2.0, 1.0 ); gl_PointSize = clamp( uRes.y * 0.0042 / d, 1.0, 7.0 );
}`,
    fragmentShader: `uniform vec3 uSunCol; varying float vL; void main() { float r = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( uSunCol * vL * smoothstep( 0.5, 0.05, r ) * 0.16, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const pts = new Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  pts.userData.noSun = true;
  return pts;
}
