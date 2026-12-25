// Capture stops of the tour into one contact sheet (development aid).
//   node tools/shots.mjs <out> "<scene>[?query]|<step>|<step>..." ...
// steps: g:<shotId> jump to an authored shot and capture · w:<ms> wait · e:<js> evaluate · m:x,y move the mouse
//        shot capture as is. Options by environment: W, H, DPR, COLS, TILE, UI=1 (keep the interface),
//        GPU=high (discrete card), Q=<graphics level>, BASE, OUT.
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs";

const [out, ...jobs] = process.argv.slice(2);
const E = process.env;
const W = +(E.W || 1440), H = +(E.H || 810), TILE = +(E.TILE || 960), COLS = +(E.COLS || 2), DPR = +(E.DPR || 1);
const BASE = E.BASE || "http://127.0.0.1:5173/";
const dir = path.resolve(E.OUT || "../_work/shots");
fs.mkdirSync(dir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = ["--no-first-run", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"];
if (E.GPU === "high") args.push("--force_high_performance_gpu");
const mobile = W < 700;
const browser = await puppeteer.launch({ executablePath: E.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args, protocolTimeout: 60000, defaultViewport: { width: W, height: H, deviceScaleFactor: DPR, isMobile: mobile, hasTouch: mobile } });
const page = await browser.newPage();
const err = new Set();
page.on("pageerror", (e) => err.add("pageerror " + String(e.stack || e).slice(0, 500)));
page.on("console", (m) => ["error", "warn"].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text()) && err.add(m.type() + " " + m.text().slice(0, 900)));
page.on("response", (r) => r.status() >= 400 && err.add(r.status() + " " + r.url()));
const tiles = [];
const stats = [];
const snap = async (label) => {
  const png = await page.screenshot({ type: "jpeg", quality: 88 });
  tiles.push(await sharp(png).resize({ width: TILE }).toBuffer());
  stats.push(label + " " + (await page.evaluate(() => {
    const e = window.__fast?.engine;
    return e ? `${Math.round(1000 / e.ema)}fps ${e.renderer.info.render.calls}dc ${Math.round(e.renderer.info.render.triangles / 1000)}k pr${e.pixelRatio.toFixed(2)}` : "";
  })));
};
for (const j of jobs) {
  const [where, ...steps] = j.split("|");
  if (where) {
    const [scene, q = ""] = where.split("?");
    await page.goto("about:blank");
    await page.goto(`${BASE}?probe&view=tour${E.Q ? "&gfx=" + E.Q : ""}${q ? "&" + q : ""}${scene && scene !== "arrival" ? "#" + scene : ""}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('.stage[data-ready="true"]', { timeout: 50000 }).catch(() => err.add("never ready: " + where));
    if (!E.UI) await page.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
    await sleep(1800);
  }
  for (const s of steps) {
    const k = s.slice(0, 2), v = s.slice(2);
    if (k === "g:") {
      await page.evaluate((id) => window.__fast.engine.jumpTo(id, true), v);
      await sleep(+(E.SETTLE || 1500));
      await snap(v);
    } else if (k === "w:") await sleep(+v);
    else if (k === "e:") await page.evaluate(v);
    else if (k === "m:") {
      const [x, y] = v.split(",").map(Number);
      await page.mouse.move(x, y, { steps: 5 });
      await sleep(700);
    } else if (s === "shot") await snap(where || "shot");
  }
}
await browser.close();
const th = Math.round((TILE * H) / W), c = Math.min(COLS, tiles.length), G = 6;
if (tiles.length)
  await sharp({ create: { width: c * TILE + (c - 1) * G, height: Math.ceil(tiles.length / c) * (th + G) - G, channels: 3, background: "#ff2d6f" } })
    .composite(tiles.map((input, i) => ({ input, left: (i % c) * (TILE + G), top: Math.floor(i / c) * (th + G) })))
    .jpeg({ quality: 84 })
    .toFile(path.join(dir, out + ".jpg"));
console.log(out, stats.join(" | "), err.size ? "\n" + [...err].join("\n") : "");
