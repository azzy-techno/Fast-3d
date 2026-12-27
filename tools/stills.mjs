// The poster and the floor pictures of the overview page, photographed in the tour itself.
//   npx vite --port 5173   then   node tools/stills.mjs [id ...]
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const BASE = process.env.BASE || "http://127.0.0.1:5173/";
const JOBS = {
  poster: { scene: "arrival", shot: "street", hold: 0, w: 1600, h: 1000, file: "poster", q: 74 },
  "poster-night": { scene: "arrival", shot: "street", hold: 0, w: 1600, h: 1000, file: "poster-night", q: 74, sky: "night" },
  ...Object.fromEntries(Object.entries({ about: "overview", electrical: "transformer", mechanical: "pumps", fabrication: "structure", civil: "road", fire: "pumps", ict: "servers", digital: "control" }).map(([id, shot]) => [id, { scene: id, shot, w: 1200, h: 825, file: `floor-${id}`, q: 72 }])),
  roof: { scene: "roof", shot: "tower", w: 1200, h: 825, file: "floor-roof", q: 72 },
};
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JOBS);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu", "--hide-scrollbars"] });
const page = await browser.newPage();
for (const id of ids) {
  const j = JOBS[id];
  await page.setViewport({ width: j.w, height: j.h, deviceScaleFactor: 1.5 });
  await page.goto("about:blank");
  await page.goto(`${BASE}?probe&view=tour&gfx=3${j.sky ? "&sky=" + j.sky : ""}${j.scene === "arrival" ? "" : "#" + j.scene}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('.stage[data-ready="true"]', { timeout: 50000 });
  await page.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
  await page.evaluate((shot, centre, hold) => {
    const e = window.__fast.engine;
    e.jumpTo(shot, true);
    if (hold !== undefined) e.current.holdOpening(hold);
    if (centre) (e.setLayout(0, 0), (e.setLayout = () => {}));
  }, j.shot, !id.startsWith("poster"), j.hold);
  await new Promise((r) => setTimeout(r, 6500));
  const out = await sharp(await page.screenshot({ type: "png" })).resize(j.w, j.h).webp({ quality: j.q, effort: 6 }).toFile(`public/img/${j.file}.webp`);
  console.log(j.file, Math.round(out.size / 1024) + " KB");
}
await browser.close();
