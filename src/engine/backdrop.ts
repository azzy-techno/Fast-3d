import { BackSide, BoxGeometry, CubeCamera, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, Scene, ShaderMaterial, Vector3, WebGLCubeRenderTarget, type Object3D, type WebGLRenderer } from "three";
import { TAIL } from "./city/facade";
import { DECL, TONE, U } from "./gfx/shared";

/**
 * The city as seen from a gallery. Nothing out there moves enough to notice through glass from eight storeys
 * up, so it is drawn once into a cube behind the lift doors and then costs one draw call instead of two
 * hundred. The lookup follows the street and a ring of facades around the tower, so the view still slides
 * with the visitor. Open sky stays clear: the real dome and its clouds show through.
 */
export class Backdrop {
  private rt: WebGLCubeRenderTarget;
  private scene = new Scene();
  readonly mesh: Mesh<BoxGeometry, ShaderMaterial>;

  constructor(size: number) {
    this.rt = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    const m = new ShaderMaterial({
      uniforms: { ...U, tCity: { value: this.rt.texture }, uEye: { value: new Vector3() } },
      vertexShader: "varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; gl_Position.z = p.w * 0.99999; }",
      fragmentShader: `${DECL}\n${TONE}
varying vec3 vD; uniform samplerCube tCity; uniform vec3 uEye;
void main() {
  vec3 d = normalize( vD ), p = cameraPosition; vec2 o = p.xz + vec2( 0.0, 12.0 );
  float a = max( dot( d.xz, d.xz ), 1e-4 ), b = dot( o, d.xz ), t = ( -b + sqrt( max( b * b - a * ( dot( o, o ) - 13000.0 ), 0.0 ) ) ) / a;
  if ( d.y < -0.001 ) t = min( t, ( -uDrop - p.y ) / d.y );
  gl_FragColor = textureCube( tCity, p + d * t - uEye );
  ${TAIL}
}`,
      side: BackSide,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
    });
    this.mesh = new Mesh(new BoxGeometry(20, 20, 20), m);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = -1; // first of the see-through things, behind the glass
    this.mesh.userData.noSun = true;
  }

  /** Draw the city, already placed for this floor, from the middle of the hall. */
  capture(r: WebGLRenderer, city: Object3D, eye: Vector3) {
    const parent = city.parent;
    this.scene.add(city);
    const alpha = r.getClearAlpha();
    const hdr = U.uHdr.value;
    r.setClearAlpha(0);
    U.uHdr.value = 1;
    U.uCapture.value = 2; // leaves with hard edges: there is no sky behind them to fade into
    const cam = new CubeCamera(1, 3000, this.rt);
    cam.position.copy(eye);
    cam.updateMatrixWorld(true);
    cam.update(r, this.scene);
    U.uHdr.value = hdr;
    U.uCapture.value = 0;
    r.setClearAlpha(alpha);
    (this.mesh.material.uniforms.uEye.value as Vector3).copy(eye);
    if (parent) parent.add(city);
  }
}
