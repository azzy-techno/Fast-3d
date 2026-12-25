// Rasterise Natural Earth land (world-atlas, public domain) into an even grid of points for the dotted globe.
import fs from "node:fs";
import { feature } from "topojson-client";
const topo = JSON.parse(fs.readFileSync("node_modules/world-atlas/land-110m.json", "utf8"));
const land = feature(topo, topo.objects.land);
const polys = land.features.flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates));
const boxes = polys.map((p) => {
  let a = 180, b = 90, c = -180, d = -90;
  for (const [x, y] of p[0]) (a = Math.min(a, x)), (b = Math.min(b, y)), (c = Math.max(c, x)), (d = Math.max(d, y));
  return [a, b, c, d];
});
const inRing = (ring, x, y) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const isLand = (x, y) => polys.some((p, k) => x >= boxes[k][0] && x <= boxes[k][2] && y >= boxes[k][1] && y <= boxes[k][3] && inRing(p[0], x, y) && !p.slice(1).some((h) => inRing(h, x, y)));
const STEP = 1.9, out = [];
for (let lat = -56; lat <= 80; lat += STEP) {
  const n = Math.max(1, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP));
  for (let i = 0; i < n; i++) {
    const lon = -180 + (i + 0.5) * (360 / n);
    if (isLand(lon, lat)) out.push(Math.round(lat * 10), Math.round(lon * 10));
  }
}
fs.writeFileSync("src/js/land.json", JSON.stringify(out));
console.log(out.length / 2, "land points", (fs.statSync("src/js/land.json").size / 1024).toFixed(1), "KB");
