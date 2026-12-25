// Smoothness and load timing on this machine. Run it alone: other work skews the numbers.
//   node tools/perf.mjs          desktop (about 40 s)
//   node tools/perf.mjs phone    390 px, 4x slower CPU
import puppeteer from "puppeteer-core";
const phone = process.argv[2] === "phone", BASE = "http://localhost:4180";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--no-first-run", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"], defaultViewport: phone ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1536, height: 864, deviceScaleFactor: 1.25 } });
const p = await b.newPage(), cdp = await p.createCDPSession();
if (phone) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await p.evaluateOnNewDocument(() => {
  window.__long = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => __long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = Math.round(e.startTime)))).observe({ type: "largest-contentful-paint", buffered: true });
  window.__cls = 0;
  new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__cls += e.value))).observe({ type: "layout-shift", buffered: true });
});
const frames = (from, to, ms) => p.evaluate((from, to, ms) => new Promise((done) => {
  const t0 = performance.now(), d = [];
  let last = t0;
  const f = (t) => {
    d.push(t - last);
    last = t;
    const k = Math.min(1, (t - t0) / ms);
    if (to != null) scrollTo({ top: from + (to - from) * k, behavior: "instant" });
    if (k < 1) return requestAnimationFrame(f);
    d.shift();
    d.sort((a, b) => a - b);
    done({ fps: Math.round(1000 / (d.reduce((a, b) => a + b, 0) / d.length)), p95: Math.round(d[Math.floor(d.length * 0.95)]), worst: Math.round(d.at(-1)) });
  };
  requestAnimationFrame(f);
}), from, to, ms);
const out = [];
for (const [path, parts] of [["/", [["hero", null], [".dir"], ["#partners"]]], ["/services/mechanical", [["hero", null], [".anat"], ["#gallery"]]], ["/services/electrical", [["hero", null]]]]) {
  const t = Date.now();
  await p.goto(BASE + path, { waitUntil: "domcontentloaded" });
  const live = await p.waitForFunction(() => document.querySelector(".holo.is-live"), { timeout: 30000, polling: 30 }).then(() => Date.now() - t, () => -1);
  await sleep(2600);
  const m = await p.evaluate(() => ({ lcp: window.__lcp, cls: +window.__cls.toFixed(3), long: __long.length, longest: Math.max(0, ...__long), gpu: (() => { const g = document.createElement("canvas").getContext("webgl"); const e = g?.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL).slice(0, 60) : ""; })(), kb: Math.round(performance.getEntriesByType("resource").reduce((n, r) => n + (r.encodedBodySize || 0), 0) / 1024) }));
  if (!out.length) console.log("GPU:", m.gpu);
  console.log(`\n${path}  3D live ${live} ms · LCP ${m.lcp} ms · CLS ${m.cls} · ${m.kb} KB · ${m.long} long tasks, longest ${m.longest} ms`);
  for (const [sel, still] of parts) {
    let r;
    if (sel === "hero") r = await frames(0, null, 2000);
    else {
      const [a, z] = await p.evaluate((s) => { const q = document.querySelector(s).getBoundingClientRect(); return [q.top + scrollY - innerHeight * 0.5, q.bottom + scrollY - innerHeight * 0.6]; }, sel);
      r = await frames(a, z, 4200);
    }
    console.log(`  ${sel.padEnd(10)} ${r.fps} fps · 95% of frames under ${r.p95} ms · worst ${r.worst} ms`);
    out.push(r);
  }
}
await b.close();
