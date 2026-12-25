// Contact sheet of images: node tools/sheet.mjs <out.jpg> <cols> <file> [...]
import sharp from "sharp";
import path from "node:path";
const [out, colsArg, ...files] = process.argv.slice(2);
const cols = +colsArg;
const W = 300, H = 200, LAB = 22;
const rows = Math.ceil(files.length / cols);
const tiles = await Promise.all(
  files.map(async (f, i) => {
    const img = await sharp(f).resize(W, H, { fit: "cover" }).jpeg({ quality: 70 }).toBuffer();
    const label = Buffer.from(`<svg width="${W}" height="${LAB}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#111"/><text x="6" y="16" font-family="Arial" font-size="13" fill="#fff">${path.basename(f)}</text></svg>`);
    const x = (i % cols) * W, y = Math.floor(i / cols) * (H + LAB);
    return [
      { input: img, left: x, top: y },
      { input: label, left: x, top: y + H },
    ];
  }),
);
await sharp({ create: { width: cols * W, height: rows * (H + LAB), channels: 3, background: "#222" } }).composite(tiles.flat()).jpeg({ quality: 78 }).toFile(out);
console.log(out, files.length);
