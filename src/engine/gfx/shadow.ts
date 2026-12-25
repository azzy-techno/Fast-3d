import { Box3, Color, DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, Object3D, OrthographicCamera, RedFormat, UnsignedByteType, UnsignedIntType, Vector3, WebGLRenderTarget, type Material, type Texture, type WebGLRenderer } from "three";
import { U } from "./shared";

const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const plain = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
const up = new Vector3(0, 1, 0);

/** A sun shadow map over a fixed box of the world. */
export class SunMap {
  readonly target: WebGLRenderTarget;
  readonly matrix = new Matrix4();
  private cam = new OrthographicCamera();

  constructor(w: number, h: number) {
    const depth = new DepthTexture(w, h, UnsignedIntType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(w, h, { depthTexture: depth, format: RedFormat, type: UnsignedByteType, generateMipmaps: false });
  }

  /** Empty map: everything is in the sun. Also creates the texture, so it can be bound before first use. */
  clear(r: WebGLRenderer) {
    const back = r.getRenderTarget();
    r.setRenderTarget(this.target);
    r.clear();
    r.setRenderTarget(back);
    return this;
  }

  get texture(): Texture {
    return this.target.depthTexture!;
  }

  /** Aim at the box: `size` is the region that receives shadows, `reach` how far casters may stand towards the sun. */
  fit(box: Box3, reach: number) {
    const dir = U.uSunDir.value;
    const c = box.getCenter(new Vector3());
    this.cam.position.copy(c).addScaledVector(dir, 10);
    this.cam.up.copy(up);
    this.cam.lookAt(c);
    this.cam.updateMatrixWorld();
    const inv = this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert();
    const b = new Box3();
    const p = new Vector3();
    for (let i = 0; i < 8; i++) b.expandByPoint(p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv));
    const k = this.cam;
    k.left = b.min.x;
    k.right = b.max.x;
    k.bottom = b.min.y;
    k.top = b.max.y;
    k.near = -b.max.z - reach;
    k.far = -b.min.z + 1;
    k.updateProjectionMatrix();
    this.matrix.copy(BIAS).multiply(k.projectionMatrix).multiply(inv);
  }

  /** Draw the given objects (and what is under them) into the map. */
  render(r: WebGLRenderer, scene: Object3D, casters: (o: Mesh) => boolean) {
    const swapped: [Mesh, Material | Material[]][] = [];
    const hidden: Object3D[] = [];
    scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh && !(o as unknown as { isSprite?: boolean }).isSprite && !(o as unknown as { isPoints?: boolean }).isPoints) return;
      if (!m.isMesh || !casters(m)) {
        if (o.visible) {
          // children of a non-caster may still cast, so only its own drawing is suppressed
          hidden.push(o);
          o.layers.disable(0);
        }
        return;
      }
      swapped.push([m, m.material]);
      m.material = (m.userData.depthMaterial as Material) ?? plain;
    });
    const clear = r.getClearColor(new Color());
    const alpha = r.getClearAlpha();
    const auto = r.shadowMap.autoUpdate;
    r.setClearColor(0xffffff, 1);
    r.setRenderTarget(this.target);
    r.clear();
    r.render(scene, this.cam);
    r.setRenderTarget(null);
    r.setClearColor(clear, alpha);
    r.shadowMap.autoUpdate = auto;
    for (const [m, mat] of swapped) m.material = mat;
    for (const o of hidden) o.layers.enable(0);
  }

  /** Things that move, drawn every frame: only the listed meshes, which also live on layer 1. */
  renderMoving(r: WebGLRenderer, scene: Object3D, list: Mesh[]) {
    const mats = list.map((m) => m.material);
    for (const m of list) (m.material = (m.userData.depthMaterial as Material) ?? plain), m.layers.enable(1);
    this.cam.layers.set(1);
    const back = r.getRenderTarget();
    const auto = scene.matrixWorldAutoUpdate;
    r.setRenderTarget(this.target);
    r.clear();
    r.render(scene, this.cam);
    r.setRenderTarget(back);
    scene.matrixWorldAutoUpdate = auto;
    list.forEach((m, i) => (m.material = mats[i]));
  }

  dispose() {
    this.target.depthTexture?.dispose();
    this.target.dispose();
  }
}

/** Dummy map so the sampler is always bound. */
let none: SunMap | null = null;
export function noShadow(r: WebGLRenderer): Texture {
  if (!none) {
    none = new SunMap(4, 4);
    r.setRenderTarget(none.target);
    r.clear();
    r.setRenderTarget(null);
  }
  return none.texture;
}

export function useShadows(r: WebGLRenderer, a: SunMap | null, b: SunMap | null, c: SunMap | null) {
  const d = noShadow(r);
  U.uShA.value = a?.texture ?? d;
  U.uShB.value = b?.texture ?? d;
  U.uShC.value = c?.texture ?? d;
  if (a) U.uShAM.value.copy(a.matrix);
  if (b) U.uShBM.value.copy(b.matrix);
  if (c) U.uShCM.value.copy(c.matrix);
  U.uShOn.value.set(a ? 1 : 0, b ? 1 : 0, c ? 1 : 0, 1);
}
