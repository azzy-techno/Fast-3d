import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";

/** Small deterministic random source, so the city is the same on every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(f, { r: (lo: number, hi: number) => lo + (hi - lo) * f(), pick: <T>(l: readonly T[]) => l[Math.floor(f() * l.length)], int: (lo: number, hi: number) => Math.floor(lo + (hi - lo + 1) * f()) });
}
export type Rng = ReturnType<typeof rng>;

/** Walls and roofs of many buildings in one mesh. Coordinates are three.js street coordinates. */
export class FacadeBuilder {
  p: number[] = [];
  n: number[] = [];
  u: number[] = [];
  b: number[] = [];
  t: number[] = [];
  i: number[] = [];
  style = 0;
  seed = 0;
  total = 0;
  tint = new Color(1, 1, 1);

  private quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, n: Vector3, uv: [number, number, number, number], foot: number) {
    const k = this.p.length / 3;
    for (const v of [a, b, c, d]) {
      this.p.push(v.x, v.y, v.z);
      this.n.push(n.x, n.y, n.z);
      this.b.push(this.style, this.seed, foot, this.total);
      this.t.push(this.tint.r, this.tint.g, this.tint.b);
    }
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  /** Upright prism over a closed outline (x, z pairs, counter-clockwise seen from above), optionally tapered or twisted. */
  prism(o: [number, number][], y0: number, y1: number, opts: { top?: [number, number][]; roof?: boolean; smooth?: boolean; u0?: number } = {}) {
    const top = opts.top ?? o;
    let u = opts.u0 ?? 0;
    const N = o.length;
    const e1 = new Vector3();
    const e2 = new Vector3();
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const a = new Vector3(o[i][0], y0, o[i][1]);
      const b = new Vector3(o[j][0], y0, o[j][1]);
      const c = new Vector3(top[j][0], y1, top[j][1]);
      const d = new Vector3(top[i][0], y1, top[i][1]);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = e1.subVectors(b, a).cross(e2.subVectors(d, a)).normalize().clone();
      this.quad(a, b, c, d, n, [u, y0, u + len, y1], y0);
      u += len;
    }
    if (opts.roof !== false) {
      const k = this.p.length / 3;
      for (const [x, z] of top) {
        this.p.push(x, y1, z);
        this.n.push(0, 1, 0);
        this.b.push(this.style, this.seed, y0, this.total);
        this.t.push(this.tint.r, this.tint.g, this.tint.b);
        this.u.push(x, z);
      }
      for (let i = 1; i < N - 1; i++) this.i.push(k, k + i, k + i + 1);
    }
  }

  box(x: number, z: number, w: number, d: number, y0: number, y1: number, roof = true, rot = 0) {
    this.prism(rect(x, z, w, d, rot), y0, y1, { roof });
  }

  /** Plain coloured solid with the current seed (parapets, plant, slabs). */
  solid(x: number, z: number, w: number, d: number, y0: number, y1: number, color: number | Color, rot = 0) {
    const s = this.style;
    const c = this.tint.clone();
    this.style = 0;
    this.tint.set(color as number);
    this.box(x, z, w, d, y0, y1, true, rot);
    this.style = s;
    this.tint.copy(c);
  }

  /** Turned solid with smooth normals (domes, minarets, drums): profile is [radius, height] from the foot up. */
  lathe(x: number, z: number, profile: [number, number][], seg: number, color: number) {
    const c = new Color(color), k0 = this.p.length / 3, N = profile.length;
    for (let j = 0; j <= seg; j++) {
      const a = (-j / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      profile.forEach(([r, y], i) => {
        const [r0, y0] = profile[Math.max(0, i - 1)], [r1, y1] = profile[Math.min(N - 1, i + 1)], l = Math.hypot(r1 - r0, y1 - y0) || 1;
        this.p.push(x + ca * r, y, z + sa * r);
        this.n.push((ca * (y1 - y0)) / l, -(r1 - r0) / l, (sa * (y1 - y0)) / l);
        this.b.push(0, this.seed, 0, this.total);
        this.t.push(c.r, c.g, c.b);
        this.u.push(j, y);
      });
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < N - 1; i++) { const a = k0 + j * N + i, b = a + N; this.i.push(a, b, b + 1, a, b + 1, a + 1); }
  }

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute("aB", new BufferAttribute(new Float32Array(this.b), 4));
    g.setAttribute("aTint", new BufferAttribute(new Float32Array(this.t), 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

export function rect(x: number, z: number, w: number, d: number, rot = 0): [number, number][] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return (
    [
      [-w / 2, d / 2],
      [w / 2, d / 2],
      [w / 2, -d / 2],
      [-w / 2, -d / 2],
    ] as [number, number][]
  ).map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
}
export const ring = (x: number, z: number, rx: number, rz: number, n: number, rot = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = (-i / n) * Math.PI * 2 + rot;
    return [x + Math.cos(a) * rx, z + Math.sin(a) * rz] as [number, number];
  });

/**
 * Small solids with their own colours merged into one geometry, for props drawn many times.
 * aM: x gloss, y light (1 lamp white, 2 head light, 3 tail light, 4 indicator red), z body paint, w sway.
 */
export class PropBuilder {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  m: number[] = [];
  i: number[] = [];
  private col = new Color();
  mat: [number, number, number, number] = [0, 0, 0, 0];

  color(c: number, gloss = 0, light = 0, paint = 0, sway = 0) {
    this.col.set(c);
    this.mat = [gloss, light, paint, sway];
    return this;
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(this.col.r, this.col.g, this.col.b);
    this.m.push(...this.mat);
    return this.p.length / 3 - 1;
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0, tilt = 0) {
    const cy = Math.cos(rotY), sy = Math.sin(rotY), ct = Math.cos(tilt), st = Math.sin(tilt);
    const put = (a: number, b: number, c: number, na: number, nb: number, nc: number) => {
      const r = (px: number, py: number, pz: number) => {
        const x1 = px * ct - py * st, y1 = px * st + py * ct;
        return [x1 * cy + pz * sy, y1, -x1 * sy + pz * cy];
      };
      const v = r(a, b, c), n = r(na, nb, nc);
      return this.vert(x + v[0], y + v[1], z + v[2], n[0], n[1], n[2]);
    };
    const W = w / 2, H = h / 2, D = d / 2;
    const faces: [number[], number[][]][] = [
      [[1, 0, 0], [[W, -H, D], [W, -H, -D], [W, H, -D], [W, H, D]]],
      [[-1, 0, 0], [[-W, -H, -D], [-W, -H, D], [-W, H, D], [-W, H, -D]]],
      [[0, 1, 0], [[-W, H, D], [W, H, D], [W, H, -D], [-W, H, -D]]],
      [[0, 0, 1], [[-W, -H, D], [W, -H, D], [W, H, D], [-W, H, D]]],
      [[0, 0, -1], [[W, -H, -D], [-W, -H, -D], [-W, H, -D], [W, H, -D]]],
    ];
    for (const [nn, vs] of faces) {
      const k = vs.map((v) => put(v[0], v[1], v[2], nn[0], nn[1], nn[2]));
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
    return this;
  }
  cyl(x: number, y0: number, z: number, r0: number, r1: number, h: number, seg = 8, cap = true) {
    const k: number[] = [];
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      k.push(this.vert(x + c * r0, y0, z + s * r0, c, 0, s), this.vert(x + c * r1, y0 + h, z + s * r1, c, 0, s));
    }
    for (let j = 0; j < seg; j++) this.i.push(k[j * 2], k[j * 2 + 1], k[j * 2 + 3], k[j * 2], k[j * 2 + 3], k[j * 2 + 2]);
    if (cap) {
      const o = this.vert(x, y0 + h, z, 0, 1, 0);
      const t = Array.from({ length: seg }, (_, j) => this.vert(x + Math.cos((j / seg) * 6.2832) * r1, y0 + h, z + Math.sin((j / seg) * 6.2832) * r1, 0, 1, 0));
      for (let j = 0; j < seg; j++) this.i.push(o, t[(j + 1) % seg], t[j]);
    }
    return this;
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute("aC", new BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute("aM", new BufferAttribute(new Float32Array(this.m), 4));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
