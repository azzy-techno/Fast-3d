// Copy the served images, logos and documents from the previous site into public/.
//   node tools/sync-assets.mjs <path to the old site folder>
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const LEGACY = process.argv[2];
if (!LEGACY) throw new Error("usage: node tools/sync-assets.mjs <old site folder>");
const PUB = path.resolve("public");
const cp = (rel, to = rel) => {
  const src = path.join(LEGACY, rel), dst = path.join(PUB, to);
  if (!fs.existsSync(src)) return console.log("missing:", rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
};
for (const d of ["assets/img", "assets/gallery", "assets/logos"]) cp(d);
for (const f of fs.readdirSync(path.join(LEGACY, "assets/downloads"))) if (/^FAST-OandM-.*\.pdf$/.test(f)) cp("assets/downloads/" + f);
for (const f of ["assets/about-1.webp", "assets/about-1-sm.webp", "assets/about-group.webp", "assets/cta-bg.webp", "assets/vision-2030.png", "assets/og-image.png", "assets/apple-touch-icon.png", "favicon.ico", "favicon.png", "robots.txt"]) cp(f);

// brand mark at 2x of its largest display size, alpha kept
fs.mkdirSync(path.join(PUB, "assets/brand"), { recursive: true });
const logoSrc = path.join(LEGACY, "assets/downloads/images/Home/fast-om-logo.png");
const meta = await sharp(logoSrc).metadata();
await sharp(logoSrc).resize({ width: Math.min(560, meta.width) }).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(path.join(PUB, "assets/brand/fast-om-logo.png"));
console.log("logo source", meta.width + "x" + meta.height);
const size = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).reduce((n, e) => (e.isFile() ? n + fs.statSync(path.join(e.parentPath, e.name)).size : n), 0);
console.log("public/", (size(PUB) / 1e6).toFixed(1), "MB");
