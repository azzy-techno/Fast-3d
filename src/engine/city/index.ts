import { Box3, BoxGeometry, BufferAttribute, CubeCamera, Group, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, Object3D, OrthographicCamera, PMREMGenerator, PlaneGeometry, Quaternion, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector3, WebGLCubeRenderTarget, WebGLRenderTarget, DoubleSide, type BufferGeometry, type Material, type Texture, type WebGLRenderer } from "three";
import { loadTexture } from "../assets";
import { Pass } from "../gfx/pass";
import { SunMap } from "../gfx/shadow";
import { U } from "../gfx/shared";
import { applySky, makeSky, type SkyName } from "../sky";
import { FacadeBuilder, ring, rng, type Rng } from "./build";
import { facadeMaterial } from "./facade";
import { BLOCK, groundMaterial, paintPark, paintPlot, seaMaterial, shore, X0, Z0 } from "./ground";
import { beamGeometry, beamMaterial, benchGeometry, birdGeometry, birdMaterial, boatGeometry, carGeometry, lampGeometry, leafDepth, leafMaterial, leafTexture, movingDepth, palmGeometry, parkedMaterial, paths, personGeometry, propMaterial, shrubGeometry, streakGeometry, streakMaterial, treeGeometry } from "./props";
import { PropBuilder } from "./build";

export type CityDetail = { shadow: number; cube: number; ao: number; life: number; trees: number };

const STONE = [0xd8c6a6, 0xcbb48e, 0xe4dac8, 0xb79e7f, 0xc6b7a4, 0xe8e2d6, 0xa88d6f, 0xd2bfa0, 0xdcd3c4];
const GLASS = [0x9fc0d2, 0x86a9ba, 0xb4c3ca, 0x7da0b4, 0xc2ae8c, 0x9db7b0];
const REACH_X = 8; // blocks to each side
const SOUTH = -2; // street index of the corniche road
const NORTH = 8;

/** JS twin of fHash in gfx/shared.ts, so buildings know what the ground shader painted on their block. */
const hash = (x: number, y: number) => {
  const fr = (v: number) => v - Math.floor(v);
  let a = fr(x * 0.1031), b = fr(y * 0.1031), c = fr(x * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  (a += d), (b += d), (c += d);
  return fr((a + b) * c);
};
const bump = (x: number, z: number, cx: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * r * r));

/** Skyline: calm around the tower, a cluster to the east and one to the north-west, low towards the sea and the sun. */
function heightAt(x: number, z: number) {
  let h = 17 + 118 * bump(x, z, 350, -130, 105) + 92 * bump(x, z, -420, -330, 110) + 44 * bump(x, z, 40, -480, 190) + 10 * bump(x, z, 0, -150, 140);
  if (z > 110) h = Math.min(h, 21);
  if (z > 20 && x < 0) h = Math.min(h, 15);
  return h;
}

/** The district around the tower: built once in the browser, lit by whichever sky the visitor is under. */
export class City {
  readonly group = new Group();
  /** Ground, trees and people of the tower's plot; the arrival scene brings its own plaza. */
  private plot = new Group();
  private boulevard = new Group();
  private beams: Object3D[] = [];
  private streaks: Object3D[] = [];
  private solids: Mesh[] = [];
  private movers: Object3D[] = [];
  private crane: Object3D | null = null;
  private loading: Promise<void> | null = null;
  private sun: SunMap | null = null;
  private cube: WebGLCubeRenderTarget | null = null;
  private cube0: WebGLCubeRenderTarget | null = null;
  private envs = new Map<SkyName, Texture>();
  private lit: SkyName | null = null;
  ready = false;

  constructor(
    private r: WebGLRenderer,
    private detail: CityDetail,
    /** The canvas smooths its own edges: leaves may fade at theirs. */
    private smooth: boolean,
  ) {}

  get shadow() {
    return this.sun;
  }

  load() {
    return (this.loading ??= this.build());
  }

  private async build() {
    const [asphalt, paving] = await Promise.all([loadTexture("tex/asphalt.webp", { repeat: true, anisotropy: 8 }), loadTexture("tex/paving.webp", { repeat: true, anisotropy: 8 })]);
    const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
    this.ground(asphalt, paving);
    await breathe();
    this.buildings();
    await breathe();
    this.green();
    await breathe();
    this.life();
    this.group.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    if (this.crane) this.crane.matrixAutoUpdate = true;
    this.ambient();
    this.ready = true;
  }

  // ------------------------------------------------------------------------------------ ground
  private ground(asphalt: Texture, paving: Texture) {
    const big = this.detail.ao > 600 ? 2048 : 1024;
    const mat = groundMaterial(asphalt, paving, paintPark(big), paintPlot(big / 2));
    const road = new Mesh(new PlaneGeometry(5200, 3400).rotateX(-Math.PI / 2), mat);
    road.position.set(0, -0.15, -1380);
    road.renderOrder = -4;
    this.group.add(road);
    // blocks stand a kerb's height above the carriageway
    const slab = (bi: number, bj: number) => {
      const boulN = bj === 0 ? 8.4 : 5.6, boulS = bj === -1 ? 8.4 : 5.6;
      const south = Z0 - bj * BLOCK - boulN, north = Z0 - (bj + 1) * BLOCK + boulS;
      const g = new BoxGeometry(BLOCK - 11.2, 0.4, south - north).toNonIndexed();
      g.translate((bi + 1) * BLOCK, -0.2, (south + north) / 2);
      return g;
    };
    const rest: BufferGeometry[] = [];
    for (let bi = -REACH_X; bi < REACH_X; bi++) for (let bj = SOUTH; bj < NORTH; bj++) if (bi !== -1 || bj !== 0) rest.push(slab(bi, bj));
    rest.push(new BoxGeometry(2400, 0.4, 60).toNonIndexed().translate(0, -0.2, 257.4));
    const pos = new Float32Array(rest.reduce((n, g) => n + g.attributes.position.array.length, 0));
    let at = 0;
    for (const g of rest) pos.set(g.attributes.position.array as Float32Array, at), (at += g.attributes.position.array.length), g.dispose();
    const all = new PlaneGeometry(1, 1);
    all.setIndex(null);
    all.deleteAttribute("uv");
    all.deleteAttribute("normal");
    all.setAttribute("position", new BufferAttribute(pos, 3));
    all.computeBoundingSphere();
    const blocks = new Mesh(all, mat);
    blocks.renderOrder = -5;
    this.group.add(blocks);
    this.plot.add(new Mesh(slab(-1, 0), mat));
    this.group.add(this.plot, this.boulevard);
    const sea = new Mesh(new PlaneGeometry(9000, 5000).rotateX(-Math.PI / 2), seaMaterial());
    sea.position.set(0, -0.75, 2700);
    sea.renderOrder = -4;
    this.group.add(sea);
  }

  // ------------------------------------------------------------------------------------ buildings
  private buildings() {
    const mat = facadeMaterial();
    const chunks = new Map<string, FacadeBuilder>();
    const chunk = (x: number, z: number) => {
      const k = `${Math.floor(x / 200)},${Math.floor(z / 200)}`;
      let b = chunks.get(k);
      if (!b) chunks.set(k, (b = new FacadeBuilder()));
      return b;
    };
    for (let bi = -REACH_X; bi < REACH_X; bi++)
      for (let bj = SOUTH; bj < NORTH; bj++) {
        if (bi === -1 && (bj === 0 || bj === -1)) continue;
        const cx = (bi + 1) * BLOCK, cz = Z0 - (bj + 0.5) * BLOCK, rnd = rng(9000 + bi * 131 + bj * 17), b = chunk(cx, cz);
        if (bi === -2 && bj === -1) {
          mosque(b, cx, cz, rnd);
          continue;
        }
        const use = hash(bi + 17, bj + 17), H = heightAt(cx, cz);
        if (use < 0.2) {
          if (H < 40) tower(b, cx + rnd.pick([-24, 24]), cz + rnd.pick([-25, 25]), 26, 22, Math.max(9, H * rnd.r(0.5, 0.9)), rnd);
          continue;
        }
        if (use < 0.32) continue;
        this.block(b, cx, cz, H, rnd);
      }
    // low silhouettes out to the haze
    const rnd = rng(77), far = new FacadeBuilder();
    for (let k = 0; k < (this.detail.life > 0.5 ? 620 : 300); k++) {
      const a = rnd() * Math.PI * 2, d = 860 + 1500 * rnd() ** 1.4, x = Math.cos(a) * d, z = -160 + Math.sin(a) * d;
      if (z > 205 || (Math.abs(x) < 800 && z > -740)) continue;
      far.style = rnd.pick([1, 2, 3, 2]);
      far.seed = rnd();
      far.total = 12 + 60 * rnd() ** 3 + 50 * bump(x, z, 900, -500, 260);
      far.tint.set(far.style === 1 ? rnd.pick(GLASS) : rnd.pick(STONE));
      far.box(x, z, rnd.r(16, 40), rnd.r(16, 40), 0, far.total, true, 0);
    }
    chunks.set("far", far);
    for (const [k, b] of chunks) {
      if (!b.i.length) continue;
      const m = new Mesh(b.geometry(), mat);
      m.name = "city:" + k;
      m.userData.solid = k !== "far";
      this.group.add(m);
      if (k !== "far") this.solids.push(m);
    }
  }

  private block(b: FacadeBuilder, cx: number, cz: number, H: number, rnd: Rng) {
    const j = (k = 0.35) => H * rnd.r(1 - k, 1 + k);
    const plan = H > 62 ? rnd.pick([0, 1]) : H > 30 ? rnd.pick([0, 1, 2, 3]) : rnd.pick([1, 2, 3, 4]);
    if (plan === 0) {
      // one tower on a podium with a companion slab
      const s = rnd.pick([-1, 1]);
      tower(b, cx - s * 12, cz + rnd.r(-8, 8), rnd.r(28, 36), rnd.r(26, 34), H * rnd.r(1.05, 1.5), rnd, true);
      tower(b, cx + s * 25, cz + rnd.pick([-14, 14]), 22, 34, j() * 0.55, rnd);
    } else if (plan === 1) {
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (rnd() > 0.1) tower(b, cx + sx * 19.5, cz + sz * 19.5, rnd.r(24, 32), rnd.r(24, 32), j(), rnd);
    } else if (plan === 2) {
      for (const s of [-1, 1]) tower(b, cx, cz + s * 24, rnd.r(56, 70), rnd.r(16, 21), j(0.25), rnd);
      if (rnd() > 0.5) tower(b, cx + rnd.r(-16, 16), cz, 16, 14, j() * 0.5, rnd);
    } else if (plan === 3) {
      tower(b, cx - 25, cz, 20, rnd.r(54, 68), j(0.25), rnd);
      tower(b, cx + 16, cz - 22, 40, 24, j(0.3), rnd);
      tower(b, cx + 18, cz + 22, 34, 22, j(0.3) * 0.8, rnd);
    } else {
      for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) if ((a !== 1 || c !== 1) && rnd() > 0.12) tower(b, cx + (a - 1) * 26, cz + (c - 1) * 26, rnd.r(17, 21), rnd.r(17, 21), rnd.r(7, 15), rnd);
    }
  }

  // ------------------------------------------------------------------------------------ planting and street furniture
  private inst(g: BufferGeometry, m: Material, list: Item[], cast: boolean | Material, parent: Object3D = this.group) {
    if (!list.length) return;
    // one mesh per region, so the parts of the city behind the camera are skipped
    const cells = new Map<string, Item[]>();
    for (const it of list) {
      const k = `${Math.round(it.x / 260)},${Math.round(it.z / 260)}`;
      (cells.get(k) ?? cells.set(k, []).get(k)!).push(it);
    }
    for (const l of cells.values()) {
      const geo = g.clone();
      const mesh = new InstancedMesh(geo, m, l.length);
      const t = new Float32Array(l.length * 4);
      l.forEach((it, i) => {
        mesh.setMatrixAt(i, M4.compose(V.set(it.x, it.y ?? 0, it.z), Q.setFromAxisAngle(UP, it.r ?? 0), S.setScalar(it.s ?? 1)));
        t.set([it.c?.[0] ?? 1, it.c?.[1] ?? 1, it.c?.[2] ?? 1, it.k ?? 0], i * 4);
      });
      geo.setAttribute("iT", new InstancedBufferAttribute(t, 4));
      mesh.computeBoundingSphere();
      mesh.userData.cast = !!cast;
      if (cast && cast !== true) mesh.userData.depthMaterial = cast;
      parent.add(mesh);
    }
  }

  private green() {
    const rnd = rng(5), D = this.detail, tex = leafTexture(), mat = leafMaterial(tex, this.smooth), depth = leafDepth(tex);
    const palms: Item[][] = [[], []], trees: Item[][] = [[], []], shrubs: Item[] = [], lamps: Item[] = [], benches: Item[] = [];
    const plotPalms: Item[] = [], plotShrubs: Item[] = [];
    const put = (l: Item[][], x: number, z: number, s = 1) => {
      const d = Math.hypot(x, z - 10);
      if (d > 520 * D.trees || (d > 260 && rnd() > 0.6 * D.trees)) return;
      l[d < 130 * D.trees ? 0 : 1].push({ x, z, s: s * rnd.r(0.82, 1.15), r: rnd() * 6.28, k: rnd() });
    };
    const inCity = (z: number) => z < 226;
    for (let i = -6; i <= 6; i++)
      for (let j = SOUTH; j <= 6; j++) {
        const ix = X0 + i * BLOCK, iz = Z0 - j * BLOCK;
        for (const s of [-1, 1])
          for (const al of [-38, -26, -20, -14, 14, 20, 26, 38]) {
            const lamp = Math.abs(al) === 14 || Math.abs(al) === 38;
            // north-south street
            if (inCity(iz + al)) {
              if (lamp) Math.abs(ix) < 430 && Math.abs(iz) < 430 && lamps.push({ x: ix + s * 6.7, z: iz + al, r: s > 0 ? Math.PI : 0 });
              else put(trees, ix + s * 7.5, iz + al + rnd.r(-1, 1));
            }
            // east-west street; the modelled street in front of the tower has its own furniture
            const w = j === 0 ? 8.4 : 5.6, ex = ix + al;
            if (j === 0 && Math.abs(ex) < 41 && s < 0) continue;
            if (lamp) Math.abs(ix) < 430 && Math.abs(iz) < 430 && !(j === 0 && Math.abs(ex) < 41) && lamps.push({ x: ex, z: iz + s * (w + 1.1), r: s > 0 ? Math.PI / 2 : -Math.PI / 2 });
            else put(palms, ex, iz + s * (w + 1.7));
          }
        if (j === 0) for (const al of [-40, -30, -20, 20, 30, 40]) if (Math.abs(ix + al) > 44) put(palms, ix + al, Z0);
      }
    // the park: a ring of shade trees, groves in the quarters, palms on the central plaza
    const P = 74.4, keep = (x: number, z: number) => Math.abs(x) > 3 && Math.abs(z - P) > 3 && Math.hypot(x, z - P) > 14.5 && !(x > -34 && x < -4 && z > P + 8 && z < P + 28) && !(x > 9 && x < 33 && z > P + 12 && z < P + 30);
    for (let k = 0; k < 260; k++) {
      const x = rnd.r(-38, 38), z = P + rnd.r(-37.5, 37.5);
      if (!keep(x, z)) continue;
      const edge = Math.max(Math.abs(x), Math.abs(z - P));
      if (Math.abs(edge - 36) < 1.7 || trees[0].some((t) => Math.hypot(t.x - x, t.z - z) < 4.4)) continue;
      trees[0].push({ x, z, s: rnd.r(0.75, 1.25), r: rnd() * 6.28, k: rnd() });
    }
    for (let k = 0; k < 8; k++) palms[0].push({ x: Math.cos(k * 0.785 + 0.39) * 9, z: P + Math.sin(k * 0.785 + 0.39) * 9, s: 0.9, r: k, k: rnd() });
    for (let k = 0; k < 90; k++) {
      const x = rnd.r(-38, 38), z = P + rnd.r(-38, 38);
      if (keep(x, z)) shrubs.push({ x, z, s: rnd.r(0.7, 1.5), r: rnd() * 6, k: rnd() });
    }
    for (let k = 0; k < 12; k++) benches.push({ x: Math.cos(k * 0.5236 + 0.26) * 11.3, z: P + Math.sin(k * 0.5236 + 0.26) * 11.3, r: -(k * 0.5236 + 0.26) + Math.PI / 2 });
    for (const x of [-24, -12, 12, 24]) for (const s of [-1, 1]) benches.push({ x, z: P + s * 2.1, r: s > 0 ? 0 : Math.PI }), lamps.push({ x: x + 4, z: P + s * 2.4, s: 0.55, r: s > 0 ? Math.PI / 2 : -Math.PI / 2 });
    // corniche
    for (let x = -470; x <= 470; x += 11) put(palms, x, shore(x) - 11 + rnd.r(-0.5, 0.5), 1.1), Math.round(x / 11) % 3 === 0 && lamps.push({ x: x + 5, z: 230.5, r: Math.PI / 2 });
    // the tower's plaza and garden
    for (const [x, y] of [[-7.5, -5.5], [7.5, -5.5], [-7.5, -12.5], [7.5, -12.5], [-16, -9], [16, -9], [-25, -6], [25, -6]]) plotPalms.push({ x, z: -y, y: 0.42, s: rnd.r(0.95, 1.1), r: rnd() * 6, k: rnd() }), [0, 1, 2].forEach((k) => plotShrubs.push({ x: x + Math.cos(k * 2.1) * 0.55, z: -y + Math.sin(k * 2.1) * 0.55, y: 0.4, s: 0.5, r: k, k: rnd() }));
    for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) plotShrubs.push({ x: sx * 12 - 4 + k, z: 1.6, y: 0.36, s: rnd.r(0.55, 0.75), r: k, k: rnd() });
    for (let k = 0; k < 16; k++) trees[0].push({ x: rnd.pick([-36, -27]) + rnd.r(-1.5, 1.5), z: -52 + k * 2.9, s: rnd.r(0.8, 1.15), r: rnd() * 6, k: rnd() });
    const hi = D.trees > 0.7;
    const h = rng(3);
    this.inst(palmGeometry(h, 8.4, hi ? 26 : 18, hi ? 5 : 3), mat, [...palms[0], ...plotPalms], depth);
    this.inst(palmGeometry(h, 8.4, 11, 2), mat, palms[1], depth);
    this.inst(treeGeometry(h, 7.4, hi ? 74 : 42), mat, trees[0], depth);
    this.inst(treeGeometry(h, 7.4, 20), mat, trees[1], depth);
    this.inst(shrubGeometry(h), mat, [...shrubs, ...plotShrubs], depth);
    const prop = propMaterial();
    this.inst(lampGeometry(), prop, lamps, true);
    this.inst(benchGeometry(), prop, benches, true);
    this.furniture(prop);
  }

  /** Fountain, pergola, playground, goals and the crane: one-off pieces. */
  private furniture(prop: Material) {
    const P = 74.4, b = new PropBuilder();
    b.color(0xcfc3ab).cyl(0, 0, P, 5.6, 5.5, 0.55, 40).color(0x2f6f80, 1).cyl(0, 0.56, P, 5.1, 5.1, 0.01, 40).color(0xcfc3ab).cyl(0, 0.3, P, 0.9, 0.5, 1.5, 16).cyl(0, 1.7, P, 0.6, 1.7, 0.35, 24).color(0x2f6f80, 1).cyl(0, 2.05, P, 1.55, 1.55, 0.01, 24);
    // pergola along the eastern path
    b.color(0x8a5a34);
    for (let k = 0; k < 9; k++) {
      const x = 15 + k * 2.2;
      b.box(x, 1.4, P - 2.1, 0.16, 2.8, 0.16).box(x, 1.4, P + 2.1, 0.16, 2.8, 0.16).box(x, 2.9, P, 0.14, 0.22, 5.2);
    }
    b.box(23.8, 2.74, P - 2.1, 18.4, 0.16, 0.16).box(23.8, 2.74, P + 2.1, 18.4, 0.16, 0.16);
    // hoops at both ends of the court, floodlights
    for (const s of [-1, 1]) {
      const x = -19 + s * 12.4;
      b.color(0x33383e, 0.2).box(x, 1.7, P + 18, 0.14, 3.4, 0.14).color(0xe9e9e6, 0.2).box(x - s * 0.7, 3.3, P + 18, 0.06, 1.05, 1.8).color(0xd0562c).box(x - s * 1.05, 3.05, P + 18, 0.45, 0.03, 0.45);
      for (const z of [10, 26]) b.color(0x33383e, 0.2).cyl(x, 0, P + z, 0.1, 0.07, 7, 6).color(0xffffff, 0, 1).box(x, 7.05, P + z, 0.5, 0.12, 0.8);
    }
    // playground: tower with slide, swings, climbing dome
    b.color(0xd9542f, 0.2).box(17, 1.5, P + 20, 2, 0.12, 2).color(0x2e7fa8, 0.2);
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) b.box(17 + x, 1.5, P + 20 + z, 0.12, 3, 0.12);
    b.color(0xf0b429, 0.2).box(17, 3.1, P + 20, 2.4, 0.12, 2.4).color(0xe9e2d0, 0.4).box(19.6, 0.85, P + 20, 3.6, 0.06, 0.7, 0, -0.42).color(0xd9542f, 0.2);
    for (const x of [22, 26]) b.box(x, 1.2, P + 24.4, 0.1, 2.4, 0.1).box(x, 1.2, P + 22.2, 0.1, 2.4, 0.1);
    b.box(24, 2.4, P + 23.3, 4.2, 0.1, 0.1);
    this.inst(b.geometry(), prop, [{ x: 0, z: 0 }], true);
    // tower crane on the nearest vacant plot
    let spot: [number, number] | null = null, best = 1e9;
    for (let bi = -5; bi < 5; bi++) for (let bj = 0; bj < 6; bj++) {
      const u = hash(bi + 17, bj + 17), x = (bi + 1) * BLOCK, z = Z0 - (bj + 0.5) * BLOCK, d = Math.hypot(x, z);
      if (u >= 0.2 && u < 0.32 && d < best && d > 110) (best = d), (spot = [x, z]);
    }
    if (!spot) return;
    const mast = new PropBuilder().color(0xe0a21c), jib = new PropBuilder().color(0xe0a21c), H = 58;
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) mast.box(x, H / 2, z, 0.16, H, 0.16);
    for (let y = 1; y < H; y += 2.2) mast.box(0, y, -0.8, 2.2, 0.1, 0.1, 0, 0.8).box(0, y, 0.8, 2.2, 0.1, 0.1, 0, -0.8).box(-0.8, y, 0, 2.2, 0.1, 0.1, Math.PI / 2, 0.8).box(0.8, y, 0, 2.2, 0.1, 0.1, Math.PI / 2, -0.8);
    for (const [y, z] of [[0, -0.6], [0, 0.6], [1.2, 0]]) jib.box(17, y, z, 46, 0.14, 0.14);
    for (let x = -5; x < 39; x += 1.6) jib.box(x, 0.6, 0.3, 1.9, 0.07, 0.07, 0, 0.7).box(x, 0.6, -0.3, 1.9, 0.07, 0.07, 0, -0.7);
    jib.box(0, 3, 0, 0.3, 6, 0.3).box(12, 3.4, 0, 24.6, 0.05, 0.05, 0, -0.2).color(0x77736c).box(-5, -0.8, 0, 2.6, 1.8, 1.4).color(0xe8e8e4, 0.4).box(1.6, -0.9, 0.9, 1.6, 1.7, 1.3).color(0x1b1b1b).box(24, -9, 0, 0.06, 18, 0.06).box(24, -18.5, 0, 1.6, 0.9, 1.6).color(0xffffff, 0, 4).box(39.8, 0.4, 0, 0.4, 0.4, 0.4).box(0, 6.2, 0, 0.4, 0.4, 0.4);
    const top = new Group();
    top.position.set(spot[0], H, spot[1]);
    this.inst(mast.geometry(), prop, [{ x: spot[0], z: spot[1] }], true);
    this.inst(jib.geometry(), prop, [{ x: 0, z: 0 }], false, top);
    this.group.add(top);
    this.crane = top;
    // the frame going up beside it
    const f = new PropBuilder().color(0x9a948a);
    for (let k = 0; k < 6; k++) {
      f.box(18, 3.6 * k + 3.4, 6, 28, 0.35, 22);
      if (k < 5) for (const x of [6, 14, 22, 30]) for (const z of [-3.6, 5.8, 15.4]) f.box(x, 3.6 * k + 5.2, z, 0.6, 3.5, 0.6);
    }
    this.inst(f.geometry(), prop, [{ x: spot[0], z: spot[1], y: -3 }], true);
  }

  // ------------------------------------------------------------------------------------ traffic, people, boats, birds
  private life() {
    const rnd = rng(21), K = this.detail.life, V = 10.6;
    const rows: number[][][] = [[], [], []], boul: number[][][] = [[], [], []];
    // Platoons keep a 96 m rhythm at one speed: north-south traffic crosses in the gaps of the east-west one.
    const lane = (x: number, z: number, hx: number, hz: number, periods: number, slots: number[], fill: number, to = rows) => {
      for (let p = 0; p < periods; p++) for (const s of slots) if (rnd() < fill) to[rnd() < 0.62 ? 0 : rnd() < 0.8 ? 1 : 2].push([x, z, hx, hz, p * BLOCK + s + rnd.r(-0.8, 0.8), V, periods * BLOCK, rnd()]);
    };
    const E = X0 + 7 * BLOCK, W = X0 - 8 * BLOCK;
    for (let j = SOUTH; j <= 6; j++) {
      const z = Z0 - j * BLOCK, near = Math.abs(j) <= 2, f = (near ? 0.62 : 0.4) * K, to = j === 0 ? boul : rows;
      for (const o of j === 0 ? [3, 6.6] : near ? [1.4, 4.2] : [2.8]) {
        lane(W, z + o, 1, 0, 15, [0, 9, 18], f, to);
        lane(E, z - o, -1, 0, 15, [9, 18, 27], f, to);
      }
    }
    const S = Z0 - SOUTH * BLOCK, N = S - 9 * BLOCK;
    for (let i = -6; i <= 5; i++) {
      const x = X0 + i * BLOCK, near = i >= -3 && i <= 2, f = (near ? 0.6 : 0.36) * K;
      for (const o of near ? [1.4, 4.2] : [2.8]) {
        lane(x + o, S, 0, -1, 9, [57, 66, 75], f);
        lane(x - o, N, 0, 1, 9, [48, 57, 66], f);
      }
    }
    const sg = streakGeometry(), streak = streakMaterial(0.95, 2.3, 1.3), mat = propMaterial({ car: true }), dep = movingDepth({}), beam = beamMaterial(), bg = beamGeometry();
    const models = (["sedan", "suv", "van"] as const).map((k) => carGeometry(k));
    const fleet = (l: number[][][], parent: Object3D) =>
      l.forEach((r, k) => {
        if (!r.length) return;
        const m = new Mesh(paths(models[k], r), mat), g = new Mesh(paths(bg, r), beam);
        for (const o of [m, g]) (o.frustumCulled = false), (o.position.y = -0.15);
        m.userData.depthMaterial = dep;
        m.userData.mover = true;
        g.renderOrder = 4;
        g.userData.noSun = true;
        this.beams.push(g);
        const st = new Mesh(paths(sg, r), streak);
        st.frustumCulled = false;
        st.position.y = -0.15;
        st.renderOrder = 2;
        this.streaks.push(st);
        parent.add(m, g, st);
        this.movers.push(m);
      });
    fleet(rows, this.group);
    fleet(boul, this.boulevard);
    // parked cars where the ground shader draws bays
    const parked: Item[][] = [[], [], []];
    for (let bi = -4; bi < 5; bi++) for (let bj = SOUTH; bj < 5; bj++) {
      if (hash(bi + 17, bj + 17) >= 0.2 || (bi === -1 && bj <= 0 && bj >= -1)) continue;
      const cx = (bi + 1) * BLOCK, cz = Z0 - (bj + 0.5) * BLOCK, used = rng(9000 + bi * 131 + bj * 17);
      const bx = used.pick([-24, 24]), bz = used.pick([-25, 25]);
      for (let c = -3; c < 3; c++) for (const s of [-2.6, 2.6]) for (let k = -13; k < 13; k++) {
        const lx = c * 17 + 8.5 + s, ln = k * 2.8 + 1.4;
        if (Math.abs(lx) > 36 || Math.abs(ln) > 35 || rnd() > 0.62 * K || (heightAt(cx, cz) < 40 && Math.abs(lx - bx) < 17 && Math.abs(-ln - bz) < 14)) continue;
        parked[rnd.int(0, 5) % 3].push({ x: cx + lx, z: cz - ln, r: (s > 0 ? 0 : Math.PI) + rnd.r(-0.03, 0.03), k: rnd() });
      }
    }
    const pm = parkedMaterial();
    parked.forEach((l, k) => this.inst(models[k], pm, l, true));
    const own: Item[] = [];
    for (let k = 0; k < 18; k++) if (rnd() > 0.25) own.push({ x: rnd() > 0.5 ? 26.6 : 35.6, z: -57.6 + k * 2.8, r: 0, k: rnd() });
    this.inst(models[1], pm, own, true, this.plot);

    // people
    const walk: number[][] = [], close: number[][] = [], stroll = (l: number[][], x: number, z: number, hx: number, hz: number, run: number, still = false) => l.push([x, z, hx, hz, rnd() * 200, still ? 0.0001 : rnd.r(1.05, 1.5), run, rnd()]);
    const P = 74.4;
    for (let k = 0; k < 150 * K; k++) {
      const i = rnd.int(-3, 2), j = rnd.int(-2, 3), s = rnd.pick([-1, 1]), o = 5.6 + rnd.r(1.9, 2.8);
      if (rnd() > 0.5) stroll(walk, X0 + i * BLOCK + s * o, Z0 - j * BLOCK - 86, 0, 1, 76);
      else if (j !== 0) stroll(walk, X0 + i * BLOCK + 10, Z0 - j * BLOCK + s * o, 1, 0, 76);
      else stroll(close, X0 + i * BLOCK + 10, Z0 + s * (o + 2.8), 1, 0, 76);
    }
    for (let k = 0; k < 70 * K; k++) {
      const q = rnd.int(0, 5), a = rnd() * 6.28;
      if (q < 1) stroll(walk, -38, P + rnd.r(-1, 1), 1, 0, 30);
      else if (q < 2) stroll(walk, 8, P + rnd.r(-1, 1), 1, 0, 30);
      else if (q < 3) stroll(walk, rnd.r(-1, 1), P + rnd.pick([-38, 7]), 0, 1, 30);
      else if (q < 4) stroll(walk, -30, P + rnd.pick([-36, 36]) + rnd.r(-0.8, 0.8), 1, 0, 60);
      else stroll(walk, Math.cos(a) * rnd.r(6.6, 11), P + Math.sin(a) * rnd.r(6.6, 11), Math.cos(a + 2), Math.sin(a + 2), 1, true);
    }
    for (let k = 0; k < 60 * K; k++) { const x = rnd.r(-300, 240); stroll(walk, x, Math.min(shore(x), shore(x + 60)) - rnd.r(9, 20), 1, 0, 60); }
    for (let k = 0; k < 8 * K; k++) stroll(close, rnd.r(-20, 20), rnd.r(4, 16), 1, 0, 14);
    const person = personGeometry(), pmat = propMaterial({ ped: true }), pdep = movingDepth({ PED: "" });
    for (const [l, parent] of [[walk, this.group], [close, this.plot]] as [number[][], Object3D][]) {
      if (!l.length) continue;
      const m = new Mesh(paths(person, l), pmat);
      m.frustumCulled = false;
      m.userData.depthMaterial = pdep;
      m.userData.mover = true;
      const st = new Mesh(paths(sg, l), streakMaterial(0.22, 0.22, 1.7, true));
      st.frustumCulled = false;
      st.renderOrder = 2;
      this.streaks.push(st);
      parent.add(m, st);
      this.movers.push(m);
    }
    // boats at their moorings and out in the bay
    const boats: Item[] = [];
    for (let k = 0; k < 26; k++) { const x = rnd.r(-620, 620), far = rnd() ** 2; boats.push({ x, z: shore(x) + 40 + far * 620, y: -0.75, r: rnd() * 6.28, s: rnd.r(0.9, 1.7) + far * 1.2, k: rnd(), c: rnd.pick([[1, 1, 1], [0.9, 0.85, 0.75], [0.25, 0.4, 0.6], [0.6, 0.42, 0.28]]) }); }
    this.inst(boatGeometry(), propMaterial({ bob: true }), boats, false);
    if (K > 0.4) {
      const birds = new Mesh(birdGeometry(34, rnd), birdMaterial());
      birds.frustumCulled = false;
      birds.userData.noSun = true;
      this.group.add(birds);
    }
  }

  // ------------------------------------------------------------------------------------ light
  /** Sky visibility over the whole district, from a height map, on the graphics card. */
  private ambient() {
    const n = this.detail.ao, half = 520, cz = -100, r = this.r;
    const hm = new WebGLRenderTarget(n, n, { type: HalfFloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter });
    const cam = new OrthographicCamera(-half, half, -half, half, 1, 700);
    cam.position.set(0, 600, cz);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, 0, cz);
    const sc = new Scene();
    const hmat = new ShaderMaterial({ side: DoubleSide, vertexShader: "varying float vH; void main() { vH = position.y; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }", fragmentShader: "varying float vH; void main() { gl_FragColor = vec4( vH, 0.0, 0.0, 1.0 ); }" });
    for (const m of this.solids) sc.add(new Mesh(m.geometry, hmat));
    const own = new Mesh(new BoxGeometry(40, 64.6, 26).translate(0, 32.3, -13), hmat);
    sc.add(own);
    const auto = r.getClearAlpha();
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(hm);
    r.clear();
    r.render(sc, cam);
    const out = new WebGLRenderTarget(n, n, { type: UnsignedByteType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false });
    const p = new Pass(
      `uniform sampler2D t; uniform float k;
      float vis( float h ) { float s = 0.0; for ( int a = 0; a < 14; a ++ ) { float an = float( a ) * 0.448799 + 0.2; vec2 d = vec2( cos( an ), sin( an ) ); float m = 0.0, r = 2.6;
        for ( int i = 0; i < 11; i ++ ) { m = max( m, ( texture( t, vUv + d * r * k ).r - h ) / r ); r *= 1.46; } s += 1.0 / ( 1.0 + m * m ); } return s / 14.0; }
      void main() { o = vec4( vis( 0.0 ), vis( 14.0 ), vis( 45.0 ), 1.0 ); }`,
      { t: { value: hm.texture }, k: { value: 0.5 / half } },
    );
    p.render(r, out);
    r.setRenderTarget(null);
    r.setClearColor(0x000000, auto);
    hm.dispose();
    hmat.dispose();
    own.geometry.dispose();
    U.uAO.value = out.texture;
    U.uAOBox.value.set(0, cz, half);
  }

  /** Sun shadows, reflections and the environment map for a sky. Runs behind the poster or the lift doors. */
  async relight(name: SkyName): Promise<Texture> {
    applySky(name);
    const dusk = name !== "sunset";
    for (const b of this.beams) b.visible = dusk;
    for (const b of this.streaks) b.visible = !dusk;
    if (this.lit !== name) {
      const parent = this.group.parent, y = this.group.position.y, r = this.r, drop = U.uDrop.value, on = U.uShOn.value.clone();
      const sc = new Scene();
      sc.add(this.group);
      this.group.position.y = 0;
      this.group.updateMatrix();
      this.group.updateMatrixWorld(true);
      U.uDrop.value = 0;
      this.sun ??= new SunMap(this.detail.shadow, this.detail.shadow);
      this.sun.fit(new Box3(new Vector3(-400, -0.2, -400), new Vector3(400, 60, 330)), 500);
      this.sun.render(r, sc, (m) => m.userData.solid === true || m.userData.cast === true);
      const d = this.detail.cube, o = { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter } as const;
      this.cube0 ??= new WebGLCubeRenderTarget(64, o);
      this.cube ??= new WebGLCubeRenderTarget(d, o);
      sc.add(await makeSky(name));
      U.uShA.value = this.sun.texture;
      U.uShAM.value.copy(this.sun.matrix);
      U.uShOn.value.set(1, 0, 0, 1);
      const hdr = U.uHdr.value;
      U.uHdr.value = 1;
      U.uCapture.value = 1;
      const hide = [this.plot, this.boulevard].map((g) => [g, g.visible] as const);
      hide.forEach(([g]) => (g.visible = true));
      for (const rt of [this.cube0, this.cube]) {
        U.uCube.value = rt === this.cube ? this.cube0.texture : U.uCube0.value;
        const cc = new CubeCamera(1, 3000, rt);
        cc.position.set(0, 19, 13);
        cc.updateMatrixWorld(true);
        cc.update(r, sc);
      }
      hide.forEach(([g, v]) => (g.visible = v));
      U.uCapture.value = 0;
      U.uHdr.value = hdr;
      U.uShOn.value.copy(on);
      U.uDrop.value = drop;
      if (!this.envs.has(name)) {
        const pm = new PMREMGenerator(r);
        this.envs.set(name, pm.fromCubemap(this.cube.texture).texture);
        pm.dispose();
      }
      this.group.position.y = y;
      this.group.updateMatrix();
      if (parent) parent.add(this.group);
      else sc.remove(this.group);
      this.lit = name;
    }
    U.uCube.value = this.cube!.texture;
    return this.envs.get(name)!;
  }

  /** Put the city under a scene. `drop` is how far below the scene's floor the street lies. */
  attach(root: Object3D, drop: number, ownPlaza: boolean) {
    root.add(this.group);
    this.group.position.y = -drop;
    this.group.updateMatrix();
    this.plot.visible = !ownPlaza;
    this.boulevard.visible = !ownPlaza;
    this.group.updateMatrixWorld(true);
  }

  update(t: number) {
    if (this.crane) this.crane.rotation.y = Math.sin(t * 0.05) * 1.3 + 0.6;
  }
}

type Item = { x: number; z: number; y?: number; r?: number; s?: number; k?: number; c?: number[] };
const M4 = new Matrix4(), V = new Vector3(), Q = new Quaternion(), S = new Vector3(), UP = new Vector3(0, 1, 0);

/** One building: massing, crown and roof plant from its size and a random stream. */
function tower(b: FacadeBuilder, x: number, z: number, w: number, d: number, h: number, rnd: Rng, podium = false) {
  b.seed = rnd();
  const fl = 3.5;
  h = Math.max(2, Math.round(h / fl)) * fl + 1;
  b.total = h;
  b.style = h > 72 ? rnd.pick([1, 1, 5, 1, 5]) : h > 34 ? rnd.pick([1, 2, 3, 4, 4, 5, 2]) : h > 15 ? rnd.pick([2, 2, 3, 4, 4, 6, 2]) : rnd.pick([2, 2, 4, 6]);
  const glassy = b.style === 1, stone = rnd.pick(STONE);
  b.tint.set(glassy ? rnd.pick(GLASS) : stone);
  const trim = rnd.pick([0xefe9dd, 0x8f8a82, 0x4a4b4e, 0xd9cdb8]);
  let y = 0;
  if (podium || (h > 40 && rnd() > 0.45)) {
    const ph = 12, st = b.style;
    b.style = rnd.pick([2, 3, 6]);
    b.tint.set(stone);
    const pw = Math.min(w + 12, 44), pd = Math.min(d + 10, 40);
    b.box(x, z, pw, pd, 0, ph);
    parapet(b, x, z, pw, pd, ph, 0.9, trim);
    b.style = st;
    b.tint.set(glassy ? rnd.pick(GLASS) : stone);
    y = ph;
  }
  const kind = h > 78 ? rnd.int(0, 4) : h > 40 ? rnd.int(0, 2) : 0;
  if (kind === 1) {
    // stepped back twice
    const y1 = h * 0.62, y2 = h * 0.84;
    b.box(x, z, w, d, y, y1), parapet(b, x, z, w, d, y1, 1, trim);
    b.box(x, z, w * 0.78, d * 0.78, y1, y2), parapet(b, x, z, w * 0.78, d * 0.78, y2, 1, trim);
    b.box(x, z, w * 0.54, d * 0.54, y2, h), parapet(b, x, z, w * 0.54, d * 0.54, h, 1.4, trim);
    if (h > 70) mast(b, x, z, h, h * 0.18);
    return;
  }
  if (kind === 3) {
    // slow twist
    const n = 14;
    let o = ring(x, z, w * 0.62, d * 0.62, 4, 0.785);
    for (let k = 0; k < n; k++) {
      const s = 1 - 0.28 * ((k + 1) / n), top = ring(x, z, w * 0.62 * s, d * 0.62 * s, 4, 0.785 + ((k + 1) / n) * 1.2);
      b.prism(o, y + ((h - y) * k) / n, y + ((h - y) * (k + 1)) / n, { top, roof: k === n - 1 });
      o = top;
    }
    mast(b, x, z, h, h * 0.14);
    return;
  }
  if (kind === 4) {
    // round, tapering
    const o = ring(x, z, w * 0.55, d * 0.55, 26), m = ring(x, z, w * 0.52, d * 0.52, 26), t = ring(x, z, w * 0.36, d * 0.36, 26);
    b.prism(o, y, h * 0.7, { top: m, roof: false });
    b.prism(m, h * 0.7, h, { top: t });
    mast(b, x, z, h, h * 0.22);
    return;
  }
  b.box(x, z, w, d, y, h);
  parapet(b, x, z, w, d, h, rnd.r(0.9, 1.6), trim);
  if (kind === 2) {
    // a service core standing proud of the slab, carried above the roof
    b.solid(x + (w / 2 + 1.4) * rnd.pick([-1, 1]), z, 3.2, d * 0.4, 0, h + 6, trim);
  }
  if (b.style === 4 || b.style === 2) for (const s of [-1, 1]) if (rnd() > 0.4) b.solid(x + s * (w / 2 - 1.6), z, 2.4, d + 0.9, 0.2, h + 1.6, trim);
  // roof plant
  const top = h + 0.02;
  b.solid(x + rnd.r(-0.2, 0.2) * w, z + rnd.r(-0.2, 0.2) * d, Math.min(8, w * 0.35), Math.min(6, d * 0.35), top, h + 3.4, 0xc9bda8);
  for (let k = 0; k < (w * d > 700 ? 6 : 3); k++) b.solid(x + rnd.r(-0.38, 0.38) * w, z + rnd.r(-0.38, 0.38) * d, rnd.r(1.4, 3), rnd.r(1.2, 2.4), top, h + rnd.r(1, 1.9), rnd.pick([0x9a9c9e, 0xb7b6b1, 0x7d8083]));
  if (rnd() > 0.55) b.lathe(x + rnd.r(-0.3, 0.3) * w, z + rnd.r(-0.3, 0.3) * d, [[1.1, h], [1.1, h + 2], [0, h + 2.4]], 10, 0xe6e3da);
  if (h > 60 && rnd() > 0.4) mast(b, x, z, h + 3, h * 0.16);
}
function parapet(b: FacadeBuilder, x: number, z: number, w: number, d: number, y: number, h: number, color: number) {
  const t = 0.4, o = 0.18;
  for (const s of [-1, 1]) b.solid(x, z + s * (d / 2 - t / 2 + o), w + 2 * o, t, y - 0.35, y + h, color), b.solid(x + s * (w / 2 - t / 2 + o), z, t, d - 2 * t + 2 * o, y - 0.35, y + h, color);
}
function mast(b: FacadeBuilder, x: number, z: number, y: number, h: number) {
  b.solid(x, z, 1, 1, y, y + h * 0.5, 0xb9bcc0);
  b.solid(x, z, 0.4, 0.4, y + h * 0.5, y + h, 0xd0d2d4);
}

/** The district mosque west of the park: prayer hall, great dome, corner domes, two minarets, arcaded court. */
function mosque(b: FacadeBuilder, x: number, z: number, rnd: Rng) {
  const C = 0xe9e2d3, G = 0xd8cdb6, dome = (cx: number, cz: number, r: number, y: number, col = C) => {
    b.lathe(cx, cz, [[r * 0.98, y - r * 0.45], [r * 0.98, y]], 28, G);
    b.lathe(cx, cz, Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * 1.5708; return [r * Math.cos(a) * (1 + 0.07 * Math.sin(a * 2)), y + r * 1.12 * Math.sin(a)] as [number, number]; }), 28, col);
    b.lathe(cx, cz, [[0.16, y + r * 1.1], [0.1, y + r * 1.1 + 1.6], [0.34, y + r * 1.1 + 1.9], [0, y + r * 1.1 + 2.5]], 8, 0xc9a24d);
  };
  b.seed = rnd();
  b.total = 8;
  b.style = 6;
  b.tint.set(C);
  const hx = x + 10;
  b.box(hx, z - 8, 38, 34, 0, 10.4);
  parapet(b, hx, z - 8, 38, 34, 10.4, 1, G);
  b.box(hx, z - 8, 19, 19, 10.4, 13.6);
  dome(hx, z - 8, 8.6, 16.4, 0x8fa9a2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) dome(hx + sx * 13.6, z - 8 + sz * 11.6, 2.8, 12.2);
  b.solid(hx, z + 25.4, 38, 1, 0, 5.4, G), b.solid(hx - 18.6, z + 17, 1, 16, 0, 5.4, G), b.solid(hx + 18.6, z + 17, 1, 16, 0, 5.4, G);
  for (let k = -3; k <= 3; k++) dome(hx + k * 5.4, z + 23.6, 1.7, 5.6);
  for (const s of [-1, 1]) {
    const mx = hx + s * 21, mz = z + 12;
    b.solid(mx, mz, 4, 4, 0, 13, C);
    b.lathe(mx, mz, [[1.6, 13], [1.5, 27], [2.4, 28.2], [2.4, 29.4], [1.25, 29.4], [1.15, 37], [1.8, 37.8], [1.8, 38.7], [0.9, 38.7], [0.85, 41], [1.15, 42], [0.55, 44.4], [0.1, 45.4], [0.08, 47.4]], 16, C);
  }
}
