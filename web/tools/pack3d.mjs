// Turn raw Blender exports into web models:
//   - weld, quantise and meshopt-compress the geometry
//   - add the drawing: every hard edge becomes a line primitive that shares the mesh's own vertices
// and turn the rendered frames into one sprite strip per model for the service cards.
//   node tools/pack3d.mjs [key ...]        (default: everything found in _work/3d)
import { NodeIO, Primitive } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, prune, weld, reorder, quantize } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const RAW = "_work/3d", OUT = "public/models", TURN = "public/assets/turn";
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TURN, { recursive: true });
const want = process.argv.slice(2);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const COS = Math.cos((30 * Math.PI) / 180);

/** Index pairs for the edges a draughtsman would draw: creases over 30 degrees and open boundaries. */
function hardEdges(pos, idx) {
  const key = new Map(), canon = new Uint32Array(pos.length / 3);
  for (let i = 0; i < canon.length; i++) {
    const k = `${Math.round(pos[i * 3] * 2000)},${Math.round(pos[i * 3 + 1] * 2000)},${Math.round(pos[i * 3 + 2] * 2000)}`;
    if (!key.has(k)) key.set(k, i);
    canon[i] = key.get(k);
  }
  const edges = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], c = v.map((x) => canon[x]);
    if (c[0] === c[1] || c[1] === c[2] || c[0] === c[2]) continue;
    const p = v.map((x) => [pos[x * 3], pos[x * 3 + 1], pos[x * 3 + 2]]);
    const a = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], b = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((x) => x / l);
    for (let e = 0; e < 3; e++) {
      const i = e, j = (e + 1) % 3, lo = Math.min(c[i], c[j]), hi = Math.max(c[i], c[j]), k = lo * 4294967 + hi;
      const g = edges.get(k);
      if (g) g.n.push(n);
      else edges.set(k, { a: v[i], b: v[j], n: [n] });
    }
  }
  const out = [];
  for (const { a, b, n } of edges.values()) {
    const crease = n.length === 1 || n.some((x) => x[0] * n[0][0] + x[1] * n[0][1] + x[2] * n[0][2] < COS);
    if (crease) out.push(a, b);
  }
  return out;
}

async function pack(file) {
  const name = file.replace(".raw.glb", "");
  const doc = await io.read(path.join(RAW, file));
  const keep = { keepExtras: true, keepLeaves: true, keepAttributes: true };
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) for (const s of ["TEXCOORD_0", "TEXCOORD_1", "TANGENT"]) if (p.getAttribute(s) && !/sign|screen|facade/.test(p.getMaterial()?.getName() || "")) p.setAttribute(s, null);
  await doc.transform(dedup(), prune(keep), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 12 }));
  // the group node owns the motion settings; the copies on its meshes would apply them twice
  for (const node of doc.getRoot().listNodes()) if (node.getMesh() && node.getExtras().group) node.setExtras({});
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) {
      const c = p.getAttribute("COLOR_0");
      if (!c || p.getMaterial()?.getExtras().kind === "shadow") continue;
      const n = c.getCount(), e = [], lum = new Float32Array(n);
      for (let i = 0; i < n; i++) lum[i] = Math.max(...c.getElement(i, e).slice(0, 3));
      const ref = Float32Array.from(lum).sort()[Math.floor(n * 0.7)] || 0.5, low = Math.max(0.36, ref) * 0.62;
      for (let i = 0; i < n; i++) {
        if (lum[i] >= low) continue;
        const to = low * (0.86 + 0.14 * (lum[i] / low));
        c.getElement(i, e);
        c.setElement(i, lum[i] < 0.02 ? [to, to, to, 1] : [Math.min(1, (e[0] * to) / lum[i]), Math.min(1, (e[1] * to) / lum[i]), Math.min(1, (e[2] * to) / lum[i]), 1]);
      }
    }
  const buffer = doc.getRoot().listBuffers()[0];
  const ink = doc.createMaterial("ink");
  let tris = 0, lines = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    const node = doc.getRoot().listNodes().find((n) => n.getMesh() === mesh);
    const s = node ? node.getWorldScale() : [1, 1, 1];
    for (const p of mesh.listPrimitives()) {
      const kind = p.getMaterial()?.getExtras().kind || "";
      tris += p.getIndices().getCount() / 3;
      if (["shadow", "water", "sign", "screen"].includes(kind) || /^(skin|wear_|rebar|holo)/.test(p.getMaterial()?.getName() || "") || /leaf|canopy|grass/.test(p.getMaterial()?.getName() || "")) continue;
      const P = p.getAttribute("POSITION"), n = P.getCount(), pos = new Float32Array(n * 3), e = [];
      for (let i = 0; i < n; i++) {
        P.getElement(i, e);
        pos[i * 3] = e[0] * s[0];
        pos[i * 3 + 1] = e[1] * s[1];
        pos[i * 3 + 2] = e[2] * s[2];
      }
      const ed = hardEdges(pos, p.getIndices().getArray());
      if (!ed.length) continue;
      lines += ed.length / 2;
      const ix = doc.createAccessor().setType("SCALAR").setArray(n > 65535 ? new Uint32Array(ed) : new Uint16Array(ed)).setBuffer(buffer);
      mesh.addPrimitive(doc.createPrimitive().setMode(Primitive.Mode.LINES).setAttribute("POSITION", P).setIndices(ix).setMaterial(ink));
    }
  }
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const out = path.join(OUT, `${name}.glb`);
  await io.write(out, doc);
  return `${name}.glb ${(fs.statSync(out).size / 1024).toFixed(0)} KB · ${Math.round(tris / 1000)}k tris · ${Math.round(lines / 1000)}k edges`;
}

async function strip(key) {
  const dir = path.join(RAW, "turn", key);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
  const W = 420, H = 345, cols = 5;
  const tiles = await Promise.all(files.map((f) => sharp(path.join(dir, f)).resize(W, H).toBuffer()));
  const out = path.join(TURN, `${key}.webp`);
  await sharp({ create: { width: W * cols, height: H * Math.ceil(files.length / cols), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(tiles.map((input, i) => ({ input, left: (i % cols) * W, top: Math.floor(i / cols) * H })))
    .webp({ quality: 74, alphaQuality: 80, effort: 5 })
    .toFile(out);
  await sharp(path.join(dir, files[0])).resize(560).webp({ quality: 80, alphaQuality: 85 }).toFile(path.join(TURN, `${key}-0.webp`));
  return `turn/${key}.webp ${(fs.statSync(out).size / 1024).toFixed(0)} KB (${files.length} frames), still ${(fs.statSync(path.join(TURN, `${key}-0.webp`)).size / 1024).toFixed(0)} KB`;
}

const raws = fs.readdirSync(RAW).filter((f) => f.endsWith(".raw.glb") && (!want.length || want.some((w) => f === `eq_${w}.raw.glb` || f === `${w}.raw.glb`)));
const turns = fs.existsSync(path.join(RAW, "turn")) ? fs.readdirSync(path.join(RAW, "turn")).filter((k) => !want.length || want.includes(k)) : [];
for (const line of await Promise.all([...raws.map(pack), ...turns.map(strip)])) console.log(line);
