import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Plane, Vector3, Vector4, WebGLRenderTarget, type Object3D, type WebGLRenderer } from "three";
import { BLACK, U } from "./shared";

const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const pos = new Vector3(), look = new Vector3(), up = new Vector3(), plane = new Plane(), clip = new Vector4(), q = new Vector4();

/** The room mirrored in its polished floor (the plane y = 0), blurred by the floor's own roughness. */
export class FloorMirror {
  private rt = new WebGLRenderTarget(8, 8, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  private cam = new PerspectiveCamera();

  constructor(private r: WebGLRenderer) {}

  setSize(w: number, h: number) {
    this.rt.setSize(Math.max(8, Math.round(w)), Math.max(8, Math.round(h)));
  }

  render(scene: Object3D, camera: PerspectiveCamera, hide: Object3D | null) {
    const c = this.cam;
    pos.copy(camera.position);
    pos.y *= -1;
    camera.getWorldDirection(look);
    look.y *= -1;
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    up.y *= -1;
    c.position.copy(pos);
    c.up.copy(up);
    c.lookAt(look.add(pos));
    c.near = camera.near;
    c.far = camera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    U.uPlanarM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // cut everything below the floor with an oblique near plane
    plane.set(up.set(0, 1, 0), 0.004).applyMatrix4(c.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = c.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;
    const was = hide?.visible;
    if (hide) hide.visible = false;
    U.uPlanarOn.value = 0;
    U.uPlanar.value = BLACK;
    U.uHdr.value = 1;
    this.r.setRenderTarget(this.rt);
    this.r.clear();
    this.r.render(scene, c);
    this.r.setRenderTarget(null);
    if (hide) hide.visible = was!;
    U.uPlanar.value = this.rt.texture;
    U.uPlanarOn.value = 1;
  }
}
