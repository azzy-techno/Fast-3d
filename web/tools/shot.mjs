// Viewport screenshots at chosen scroll positions, with console errors reported.
//   node tools/shot.mjs <path> <name> [width=1440] [height=900] [scrolls=0] [wait=1400]
// scrolls: comma list of pixels, or "#id" anchors, or "p50" for 50% of the page.
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const [p = "/", name = "shot", w = "1440", h = "900", scrolls = "0", wait = "1400"] = process.argv.slice(2);
const BASE = process.env.BASE || "http://localhost:4180";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync("_work/shots", { recursive: true });
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new",
  args: ["--no-first-run", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars"],
  defaultViewport: { width: +w, height: +h, deviceScaleFactor: 1, isMobile: +w < 600, hasTouch: +w < 600 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + String(e).slice(0, 300)));
page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text().slice(0, 300)));
page.on("requestfailed", (r) => errors.push("failed: " + r.url().slice(0, 160)));
page.on("response", (r) => r.status() >= 400 && errors.push(r.status() + ": " + r.url().slice(0, 160)));
if (process.env.DARK) await page.evaluateOnNewDocument(() => localStorage.setItem("fast-theme", "dark"));
await page.goto(BASE + p, { waitUntil: "networkidle2", timeout: 60000 });
await sleep(+wait);
let i = 0;
for (const s of scrolls.split(",")) {
  await page.evaluate((s) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const y = s.startsWith("#") ? document.querySelector(s).getBoundingClientRect().top + scrollY - 70 : s.startsWith("p") ? (max * +s.slice(1)) / 100 : +s;
    window.scrollTo({ top: y, behavior: "instant" });
  }, s);
  await sleep(1300);
  await page.screenshot({ path: `_work/shots/${name}-${i++}.jpg`, type: "jpeg", quality: 72 });
}
const info = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, overflow: document.documentElement.scrollWidth - innerWidth, ready: !!window.__fastReady }));
console.log(JSON.stringify(info), errors.length ? "\n" + [...new Set(errors)].slice(0, 12).join("\n") : "no errors");
await browser.close();
