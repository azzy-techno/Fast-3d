// Review sheets: several pages / scroll positions captured in one browser and tiled into one image.
//   node tools/review.mjs <name> <width> <height> <cols> "<path>@<scroll>" ...
// scroll: pixels, "#id", or "p50" (percent of the page). Env: DARK=1, TILE=<tile width>.
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import fs from "node:fs";
const [name, w, h, cols, ...targets] = process.argv.slice(2);
const BASE = process.env.BASE || "http://localhost:4180";
const TILE = +(process.env.TILE || 720);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync("_work/shots", { recursive: true });
const mobile = +w < 600;
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new",
  args: ["--no-first-run", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars"],
  defaultViewport: { width: +w, height: +h, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile },
});
const page = await browser.newPage();
const errors = new Set();
page.on("pageerror", (e) => errors.add("pageerror: " + String(e).slice(0, 240)));
page.on("console", (m) => m.type() === "error" && errors.add("console: " + m.text().slice(0, 240)));
page.on("response", (r) => r.status() >= 400 && errors.add(r.status() + ": " + r.url().slice(0, 140)));
if (process.env.DARK) await page.evaluateOnNewDocument(() => localStorage.setItem("fast-theme", "dark"));
const tiles = [];
let last = "";
for (const t of targets) {
  const [p, s = "0"] = t.split("@");
  if (p !== last) {
    await page.goto(BASE + p, { waitUntil: "networkidle2", timeout: 60000 });
    await sleep(1800);
    last = p;
    const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (o > 1) errors.add(`overflow ${o}px on ${p}`);
  }
  await page.evaluate((s) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const y = s.startsWith("#") ? document.querySelector(s).getBoundingClientRect().top + scrollY - 70 : s.startsWith("p") ? (max * +s.slice(1)) / 100 : +s;
    window.scrollTo({ top: y, behavior: "instant" });
  }, s);
  await sleep(1200);
  const buf = await page.screenshot({ type: "jpeg", quality: 80 });
  tiles.push(await sharp(buf).resize({ width: TILE }).toBuffer());
}
await browser.close();
const th = Math.round((TILE * +h) / +w), c = +cols, rows = Math.ceil(tiles.length / c), G = 6;
await sharp({ create: { width: c * TILE + (c - 1) * G, height: rows * th + (rows - 1) * G, channels: 3, background: "#ff2d6f" } })
  .composite(tiles.map((input, i) => ({ input, left: (i % c) * (TILE + G), top: Math.floor(i / c) * (th + G) })))
  .jpeg({ quality: 78 })
  .toFile(`_work/shots/${name}.jpg`);
console.log(`_work/shots/${name}.jpg`, tiles.length, "tiles", errors.size ? "\n" + [...errors].join("\n") : "· no errors");
