import { AdditiveBlending, Color, Group, MathUtils, Mesh, PlaneGeometry, Vector3, Vector4, type ShaderMaterial } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cityMaterial, TAIL } from "./city/facade";
import type { Marker } from "./scene";

const VS = /* glsl */ `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;
// light spilling on the floor round the stage, and two arms of light circling its rim
const FS = /* glsl */ `varying vec3 vP; uniform vec3 uAccent; uniform vec4 uS; // radius, focus, reveal, phase
void main() {
  float r = length( vP.xz ), a = atan( vP.z, vP.x ) / 6.2831853, on = uS.z, f = uS.y, v = 0.0;
  if ( vP.y < 0.1 ) v = step( uS.x - 0.03, r ) * exp( -( r - uS.x ) * 3.2 ) * ( 0.16 + 0.5 * f );
  else {
    float ring = smoothstep( 0.03, 0.0, abs( r - ( uS.x - 0.222 ) ) ), q = fract( a * 2.0 - uTime * 0.16 + uS.w ), arm = pow( q, 5.0 ) * smoothstep( 1.0, 0.94, q );
    v = ring * ( 0.25 + arm * ( 0.6 + 3.4 * f ) ) + f * 0.3 * exp( -abs( r - ( uS.x - 0.222 ) ) * 9.0 ) * arm;
    float d = uS.x * fract( uTime * 0.22 + uS.w ); v += f * 0.16 * exp( -pow( ( r - d ) * 9.0, 2.0 ) ) * ( 1.0 - d / uS.x ); // a slow ripple across the deck
  }
  gl_FragColor = vec4( uAccent * v * on, 1.0 ); ${TAIL} }`;

const DOORS = 0.55; // the lift doors are still parting
const STAGGER = 0.26;
const SCAN = 1.7;
const HEIGHT = 4.7;

/** The round stages of a gallery: which one is lit, and the scan that builds the exhibits on arrival. */
export class Stages {
  readonly group = new Group();
  readonly list: { id: string; pos: Vector3; r: number; focus: number; mat: ShaderMaterial }[] = [];
  private t = 99;

  constructor(
    markers: Marker[],
    private bays: { value: Vector4[] },
    accent: Color,
  ) {
    const found = markers.filter((m) => m.kind === "stage").sort((a, b) => Number(a.data.i) - Number(b.data.i));
    found.forEach((m, i) => {
      const r = Number(m.data.r);
      const floor = new PlaneGeometry(2 * r + 3, 2 * r + 3).rotateX(-Math.PI / 2).translate(0, 0.008, 0);
      const deck = new PlaneGeometry(2 * r, 2 * r).rotateX(-Math.PI / 2).translate(0, 0.189, 0);
      const mat = cityMaterial({ vs: VS, fs: FS, uniforms: { uAccent: { value: accent }, uS: { value: new Vector4(r, 0, 1, i * 0.37) } }, transparent: true, depthWrite: false });
      mat.blending = AdditiveBlending;
      const mesh = new Mesh(mergeGeometries([floor, deck])!, mat);
      mesh.position.copy(m.pos);
      mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.group.add(mesh);
      this.list.push({ id: m.id, pos: m.pos.clone(), r, focus: 0, mat });
      bays.value[i].set(m.pos.x, m.pos.z, 1, 99);
    });
  }

  /** The doors open: every exhibit starts as a drawing. */
  reveal() {
    this.t = 0;
    this.wide = 1;
    this.apply();
  }
  get revealed() {
    return this.t > DOORS + STAGGER * 4 + SCAN;
  }

  /** `active`: the stage being visited, or -1 when the whole hall is on view. */
  update(dt: number, active: number) {
    this.t += dt;
    for (const [i, s] of this.list.entries()) s.focus = MathUtils.damp(s.focus, i === active ? 1 : 0, 2.6, dt);
    this.wide = MathUtils.damp(this.wide, active < 0 ? 1 : 0, 2.6, dt);
    this.apply();
  }

  /** 1 while the whole hall is on view, 0 at a stage. */
  private wide = 1;
  private apply() {
    this.list.forEach((s, i) => {
      const u = MathUtils.clamp((this.t - DOORS - i * STAGGER) / SCAN, 0, 1);
      this.bays.value[i].z = MathUtils.lerp(MathUtils.lerp(0.6, 1.05, s.focus), 1, this.wide);
      this.bays.value[i].w = u >= 1 ? 99 : -0.05 + HEIGHT * u * u * (3 - 2 * u);
      (s.mat.uniforms.uS.value as Vector4).set(s.r, s.focus, MathUtils.smoothstep(u, 0, 0.2), i * 0.37);
    });
  }

  /** Keep a walking path outside every stage; returns the points to pass on the way from a to b. */
  route(a: Vector3, b: Vector3, front: (i: number) => Vector3): Vector3[] {
    const out: Vector3[] = [];
    const ab = new Vector3().subVectors(b, a);
    const len = ab.length();
    if (len < 0.5) return out;
    ab.divideScalar(len);
    const hits = this.list
      .map((s, i) => ({ s, i, d: MathUtils.clamp(new Vector3().subVectors(s.pos, a).dot(ab), 0, len) }))
      .sort((p, q) => p.d - q.d);
    for (const { s, i, d } of hits) {
      const near = a.clone().addScaledVector(ab, d);
      const away = near.clone().sub(s.pos).setY(0);
      const clear = s.r + 0.42;
      if (away.length() > clear) continue;
      // round the front, where the visitor stands, unless the path already leans to one side
      const f = front(i);
      if (away.length() < s.r * 0.8 || away.dot(f) < 0) away.copy(f);
      out.push(s.pos.clone().addScaledVector(away.normalize(), clear + 0.25).setY(0));
    }
    return out;
  }
}
