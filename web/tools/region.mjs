// Rasterise the Gulf and the way to India (Natural Earth via world-atlas, public domain) into rows of
// hexagon cells for the relief map on the Branches cover. One character per cell:
// "." sea, "a" land, "s" Saudi Arabia, "u" UAE, "b" Bahrain, "i" India.
import fs from "node:fs";
import { feature } from "topojson-client";
const topo = JSON.parse(fs.readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"));
const MARK = { "Saudi Arabia": "s", "United Arab Emirates": "u", Bahrain: "b", India: "i" };
const list = feature(topo, topo.objects.countries).features.flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map((rings) => ({ rings, k: MARK[f.properties.name] || "a" })));
const inRing = (ring, x, y) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const W = 41, E = 83, S = 12.5, N = 34, STEP = 0.86, DY = STEP * 0.866; // rows of a hexagon grid sit closer than its columns
const at = (x, y) => list.find((p) => inRing(p.rings[0], x, y) && !p.rings.slice(1).some((h) => inRing(h, x, y)))?.k || ".";
const rows = [];
for (let r = 0, lat = N; lat >= S; lat -= DY, r++) {
  let row = "";
  for (let lon = W + (r % 2 ? STEP / 2 : 0); lon <= E; lon += STEP) row += at(lon, lat);
  rows.push(row);
}
// Bahrain is smaller than a cell: give it the one it lies in
const r0 = Math.round((N - 26.05) / DY), c0 = Math.round((50.55 - W - (r0 % 2 ? STEP / 2 : 0)) / STEP);
rows[r0] = rows[r0].slice(0, c0) + "b" + rows[r0].slice(c0 + 1);
fs.writeFileSync("src/js/region.json", JSON.stringify({ w: W, n: N, step: STEP, dy: DY, rows }));
console.log(rows.join("\n"), "\n", rows.join("").replace(/\./g, "").length, "land cells", fs.statSync("src/js/region.json").size, "bytes");
