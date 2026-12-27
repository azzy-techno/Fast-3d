// End-to-end checks against the production build, driven through the real controls.
//   node tools/serve.mjs dist 4180     (in another terminal; set OUT=<folder> if the build is elsewhere)
//   BASE=http://127.0.0.1:4173/Fast-3d OUT=../_site node tools/test.mjs   the whole published site, 3D tour included
//   node tools/test.mjs                all groups, three browsers at a time
//   node tools/test.mjs nav form       only these groups
// Nothing is ever posted to the CRM: requests to it are intercepted and inspected, then dropped.
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const BASE = process.env.BASE || "http://localhost:4180";
/** Folder the site is served from ("" at a domain root). */
const ROOT = new URL(BASE).pathname.replace(/\/$/, "");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const GPU = ["--no-first-run", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const only = process.argv.slice(2);
const noisy = (e) => /ERR_FAILED|googletagmanager|net::ERR_ABORTED|GPU stall/.test(e);

const pages = [...new Set(fs
  .readdirSync(process.env.OUT || "dist", { recursive: true })
  .map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => f.endsWith(".html") && !/^(static|3d)\//.test(f))
  .map((f) => "/" + f.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, ""))
  .map((p) => (/\/(services|insights)$/.test(p) || p === "/ar" ? p + "/" : p))
  .filter((p) => !p.endsWith("/404")))];

async function world(name, args = GPU) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args });
  const ok = (label, pass, detail = "") => {
    results.push({ group: name, name: label, pass: !!pass, detail: String(detail) });
    console.log(`${pass ? "PASS" : "FAIL"}  [${name}] ${label}${detail && !pass ? "  - " + detail : ""}`);
  };
  const open = async (path, { w = 1440, h = 900, mobile = false, settle = 700, before } = {}) => {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
    page.errors = [];
    page.posts = [];
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 200)));
    page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 200)));
    page.on("response", (r) => r.status() >= 400 && page.errors.push(r.status() + " " + r.url().slice(0, 120)));
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      if (/crm\.zoho\.com/.test(r.url())) {
        page.posts.push({ url: r.url(), method: r.method(), body: r.postData() || "" });
        return r.respond({ status: 200, contentType: "text/html", body: "intercepted" });
      }
      if (/googletagmanager|google-analytics/.test(r.url())) return r.abort();
      r.continue();
    });
    if (before) await page.evaluateOnNewDocument(before);
    page.visit = async (p, ms = settle) => {
      await page.goto(BASE + p, { waitUntil: "load", timeout: 45000 });
      await page.waitForFunction(() => window.__fastReady || !document.documentElement.classList.contains("js"), { timeout: 15000 }).catch(() => {});
      await sleep(ms);
    };
    page.until = (fn, ms = 9000, ...a) => page.waitForFunction(fn, { timeout: ms, polling: 60 }, ...a).then(() => true, () => false);
    page.show = (sel, block = "center") => page.evaluate((s, b) => document.querySelector(s).scrollIntoView({ block: b, behavior: "instant" }), sel, block).then(() => sleep(500));
    page.go = (path) => page.until((p) => location.pathname === p, 9000, ROOT + path);
    await page.visit(path);
    return page;
  };
  return { browser, ok, open };
}

/** Every page of one language at one size: loads, one h1, no sideways scroll, no errors, 3D links. */
const sweep = (lang, w, h, mobile) => async ({ ok, open }) => {
  const list = pages.filter((p) => (lang === "ar") === p.startsWith("/ar/"));
  const page = await open(list[0], { w, h, mobile });
  const bad = [];
  for (const p of list) {
    page.errors.length = 0;
    await page.visit(p, 260);
    const i = await page.evaluate(() => ({ h1: document.querySelectorAll("h1").length, over: document.documentElement.scrollWidth - innerWidth, ready: !!window.__fastReady, dir: document.documentElement.dir, tour: document.querySelectorAll('a[href*="/3d/"]').length, title: document.title.length }));
    const errs = page.errors.filter((e) => !noisy(e)), why = [];
    if (i.h1 !== 1) why.push(`h1=${i.h1}`);
    if (i.over > 1) why.push(`overflow ${i.over}px`);
    if (!i.ready) why.push("script not ready");
    if (i.tour < 3) why.push(`only ${i.tour} 3D links`);
    if ((lang === "ar") !== (i.dir === "rtl")) why.push("wrong direction");
    if (i.title < 10) why.push("no title");
    if (errs.length) why.push(errs[0]);
    if (why.length) bad.push(`${p}: ${why.join(", ")}`);
  }
  ok(`${list.length} ${lang === "ar" ? "Arabic" : "English"} pages load clean at ${w}px`, !bad.length, bad.slice(0, 5).join(" | "));
};

const GROUPS = {
  "pages-en": sweep("en", 1440, 900, false),
  "pages-ar": sweep("ar", 1440, 900, false),
  "pages-en-phone": sweep("en", 390, 844, true),
  "pages-ar-phone": sweep("ar", 390, 844, true),

  async nav({ ok, open }) {
    const page = await open("/", { before: () => addEventListener("pagereveal", (e) => (window.__vt = !!e.viewTransition)) });
    await page.hover(".has-mega > .nl");
    await sleep(700);
    ok("services panel opens on hover and shows equipment", await page.evaluate(() => getComputedStyle(document.querySelector(".mega")).visibility === "visible" && !!document.querySelector(".mega-prev img.on")));
    await page.click('.mega a[href$="/services/civil"]');
    ok("panel link navigates to the civil page", await page.go("/services/civil"));
    await sleep(900);
    ok("the move between pages is a native view transition", await page.evaluate(() => window.__vt === true));
    ok("Services is marked current in the nav", await page.evaluate(() => document.querySelector(".has-mega > .nl").hasAttribute("aria-current")));
    await page.visit("/services/");
    const front = () => page.evaluate(() => document.querySelector(".ring-i.front")?.dataset.svc);
    const f0 = await front();
    await page.mouse.move(1000, 470);
    await page.mouse.down();
    await page.mouse.move(820, 470, { steps: 12 });
    await sleep(200);
    await page.mouse.up();
    await sleep(900);
    ok("dragging the ring brings another machine to the front", f0 && (await front()) !== f0 && page.url().endsWith("/services/"), f0);
    await page.show('.scard[data-svc="mech"]');
    await page.hover('.scard[data-svc="mech"]');
    ok("service card turns its equipment under the pointer", await page.until(() => document.querySelector('.scard[data-svc="mech"] .tt').classList.contains("spin")));
    await page.click('.scard[data-svc="mech"] .scard-a');
    ok("service card opens its page", await page.go("/services/mechanical"));
    await sleep(900);
    ok("nothing is left over after the transition", await page.evaluate(() => window.__vt === true && !document.documentElement.matches(".vt-run, .pt-out, .pt-in")));
    await page.goBack();
    await sleep(900);
    ok("back returns to the services page", page.url().endsWith("/services/"));
    await page.visit("/services/mechanical");
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href*="/3d/"]')].map((a) => [a.getAttribute("href"), a.target, a.rel]));
    ok("the 3D button leads to the mechanical floor of the tour", hrefs.some((h) => h[0].endsWith("?lang=en#mechanical")));
    if (ROOT) ok("3D tour links stay in the tab, as part of the site", hrefs.every((h) => h[0].startsWith(ROOT + "/3d/") && !h[1]));
    else ok("3D tour links open in a new tab", hrefs.every((h) => h[1] === "_blank" && h[2].includes("noopener")));
    await page.visit("/ar/services/fire-protection");
    const ar = await page.evaluate(() => document.querySelector(".hero .btn-tour").getAttribute("href"));
    ok("the Arabic 3D button opens the fire floor in Arabic", ar.endsWith("?lang=ar#fire"), ar);
  },

  /** From the website into the 3D tour and back, through the real buttons. Only when both are served together. */
  async tour({ ok, open }) {
    if (!ROOT) return;
    const page = await open("/");
    const inTour = (floor) => page.until((f) => location.pathname.endsWith("/3d/") && document.querySelector('.stage[data-ready="true"]')?.dataset.scene === f, 60000, floor);
    ok("the link opens the 2D website first", (await page.evaluate(() => !!document.querySelector("#hdr") && !document.querySelector(".stage[data-scene]"))) && (await page.evaluate(() => location.pathname)) === ROOT + "/");
    await page.click(".tourpill");
    ok("the 3D button opens the 3D tour in the same tab", await inTour("arrival"), page.url());
    ok("the tour's Website button points at the 2D home page", (await page.$eval(".to-site", (a) => new URL(a.href).pathname)) === ROOT + "/");
    await page.click(".to-site");
    ok("the Website button returns to the 2D home page", await page.go("/"));
    await page.visit("/services/fabrication");
    await page.click(".hero .btn-tour");
    ok("View in 3D on the fabrication page opens the fabrication floor", await inTour("fabrication"), page.url());
    await page.click(".top-nav button.btn.ghost");
    await page.waitForSelector("dialog.menu[open]");
    const ext = await page.$$eval("dialog.menu .menu-ext, dialog.menu .menu-site a", (l) => l.map((a) => new URL(a.href).pathname));
    const answers = await page.evaluate((l) => Promise.all(l.map((p) => fetch(p).then((r) => r.status))), ext);
    ok("every page the tour's menu names exists on the website", ext.length === 16 && ext.every((p) => p.startsWith(ROOT + "/")) && answers.every((s) => s === 200), ext.join(" ") + " " + answers.join());
    await page.click('dialog.menu .menu-ext[href$="/services/fabrication"]');
    ok("the floor's page link returns to the fabrication page", await page.go("/services/fabrication"));
    await page.visit("/ar/services/fire-protection");
    await page.click(".hero .btn-tour");
    ok("the Arabic button opens the fire floor in Arabic", (await inTour("fire")) && (await page.evaluate(() => document.documentElement.lang)) === "ar");
    await page.click(".to-site");
    ok("and leads back to the Arabic website", await page.go("/ar/"));
    await page.goto(BASE + "/#roof", { waitUntil: "load" });
    ok("an old 3D link still opens its floor", await inTour("roof"), page.url());
    await page.goto("about:blank");
    await page.goto(BASE + "/?view=list", { waitUntil: "load" });
    ok("an old overview link still opens the overview", await page.until(() => location.pathname.endsWith("/3d/") && !!document.querySelector(".lite h1"), 20000), page.url());
    await page.goto(BASE + "/no-such-page", { waitUntil: "load" }).catch(() => {});
    ok("an unknown address gets the 404 page, styled", await page.evaluate(() => !!document.querySelector(".e404") && getComputedStyle(document.querySelector(".hdr")).position === "fixed"));
    ok("no errors on either side", !page.errors.filter((e) => !noisy(e) && !/404/.test(e)).length, page.errors.join(" | "));
  },

  async tower({ ok, open }) {
    const page = await open("/", { settle: 200 });
    // the floors are open-plan: no lift block, and a ceiling that hides the level below
    const mats = await page.evaluate(async () => { const b = await (await fetch(document.querySelector('[data-holo="tower"]').dataset.src)).arrayBuffer(); return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, new DataView(b).getUint32(12, true)))).materials.map((m) => m.name); });
    ok("the open floors have no lift block and a closed ceiling", !mats.includes("core_wall") && mats.includes("level_cap"), mats.length + " materials");
    ok("home tower goes live", await page.until(() => document.querySelector('[data-holo="tower"]').classList.contains("is-live"), 15000));
    await sleep(2600);
    await page.mouse.move(1000, 430);
    await page.mouse.move(1062, 452, { steps: 5 });
    ok("pointing at a floor names it", await page.until(() => document.querySelector(".tip3d.on")?.textContent.length > 4));
    await page.mouse.click(1062, 452);
    ok("clicking a floor opens it in the directory", await page.until(() => !!document.querySelector(".floor.on") && scrollY > 500));
    await sleep(1700);
    await page.show('.floor[data-floor="3"]');
    await sleep(700);
    // the open floor must be see-through: a pale deck and coloured equipment, not a wall of blue panes
    await sleep(1600);
    const shot = await page.screenshot({ type: "png" });
    if (process.env.SHOW) fs.writeFileSync(process.env.SHOW, shot);
    const blue = await page.evaluate(async (b64) => {
      const im = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob()), c = new OffscreenCanvas(260, 80).getContext("2d");
      c.drawImage(im, -980, -560);
      const d = c.getImageData(0, 0, 260, 80).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 2] - d[i] > 90) n++;
      return Math.round((n / (d.length / 4)) * 100);
    }, Buffer.from(shot).toString("base64"));
    ok("the glass of an open floor turns clear", blue < 40, blue + "% blue");
    if (process.env.SHOW) console.log("blue", blue);
    const hud = await page.evaluate(() => [document.querySelector("#hudNo").textContent, document.querySelector(".floor.on")?.dataset.floor]);
    ok("scrolling the directory selects a floor (04)", hud[0] === "04" && hud[1] === "3", hud.join("/"));
    await page.evaluate(() => { const r = document.querySelector(".dir-end").getBoundingClientRect(); scrollTo({ top: scrollY + r.top + innerHeight * 0.3, behavior: "instant" }); });
    ok("after the last service the building closes and stands whole", await page.until(() => document.querySelector("#run").classList.contains("at-end") && !document.querySelector(".floor.on")));
    ok("it stays pinned for the rest of that screen", await page.evaluate(() => Math.abs(document.querySelector(".stage").getBoundingClientRect().top) < 2 && document.querySelector("#run").getBoundingClientRect().bottom > innerHeight * 1.2));
    await page.show("#partners");
    ok("globe goes live and tours the partners by itself", await page.until(() => document.querySelector('[data-holo="globe"]').classList.contains("is-live") && !!document.querySelector("[data-globe-go].on"), 15000));
    ok("no errors on the home page", !page.errors.filter((e) => !noisy(e)).length, page.errors.join(" | "));
  },

  async equipment({ ok, open }) {
    const page = await open("/services/mechanical", { settle: 200 });
    ok("equipment model builds itself", await page.until(() => document.querySelector(".rig.built .holo.is-live"), 15000));
    await page.mouse.move(980, 420);
    await page.mouse.move(1040, 440, { steps: 6 });
    ok("X-ray lens follows the pointer", await page.until(() => document.querySelector(".lens.on") && document.querySelector(".holo[data-lens]")));
    await page.mouse.down();
    await page.mouse.move(1160, 450, { steps: 6 });
    ok("dragging turns the model", await page.evaluate(() => document.querySelector(".rig").classList.contains("turning")));
    await page.mouse.up();
    await page.click('.seg [data-mode="built"]');
    await page.mouse.move(1040, 440, { steps: 4 });
    await sleep(500);
    ok("solid view switches the lens off", await page.evaluate(() => !document.querySelector(".lens.on") && document.querySelector('.seg [data-mode="built"]').getAttribute("aria-pressed") === "true"));
    await page.click("[data-open]");
    ok("'Open up' takes it apart and shows the numbers", await page.until(() => document.querySelector(".balloons.armed") && document.querySelectorAll(".balloon").length === 8));
    await page.click("[data-open]");
    await page.mouse.move(300, 860);
    const at = async (f) => {
      await page.evaluate((f) => {
        const a = document.querySelector(".anat").getBoundingClientRect();
        scrollTo({ top: a.top + scrollY - innerHeight * 0.45 + f * (a.height - innerHeight * 0.55), behavior: "instant" });
      }, f);
      await sleep(900);
      return page.evaluate(() => [...document.querySelectorAll(".anat-l li")].findIndex((l) => l.classList.contains("on")));
    };
    const seq = [await at(0.3), await at(0.55), await at(0.85)];
    ok("scrolling walks through the parts in order", seq[0] >= 0 && seq[0] < seq[1] && seq[1] < seq[2], seq.join(","));
  },

  async models({ ok, open }) {
    const page = await open("/services/civil", { settle: 100 });
    for (const [k, slug] of [["civil", "civil"], ["d3", "3d-digital"], ["erp", "erp-solutions"], ["auto", "industrial-automation"], ["it", "it-services"], ["fab", "fabrication"], ["fire", "fire-protection"], ["elec", "electrical"]]) {
      page.errors.length = 0;
      await page.visit("/services/" + slug, 100);
      const live = await page.until(() => document.querySelector(".rig.built"), 12000);
      ok(`${k} model builds without errors`, live && !page.errors.filter((e) => !noisy(e)).length, page.errors.join(" | "));
    }
  },

  async service({ ok, open }) {
    const page = await open("/services/mechanical");
    await page.show("#overview", "start");
    await page.click('.jump a[href="#projects"]');
    ok("jump link scrolls to the projects table", await page.until(() => Math.abs(document.querySelector("#projects").getBoundingClientRect().top) < 160));
    ok("mechanical lists its 11 completed projects", (await page.evaluate(() => document.querySelectorAll(".ptable-r").length)) === 11);
    await page.show(".qa:nth-of-type(2) summary");
    await page.click(".qa:nth-of-type(2) summary");
    ok("FAQ item opens", await page.evaluate(() => document.querySelector(".qa:nth-of-type(2)").open));
    await page.show(".shot");
    ok("gallery photos are painted by the shader", await page.until(() => document.querySelectorAll(".shot.gl").length >= 3));
    await page.click(".shot");
    ok("gallery photo opens in the lightbox", await page.until(() => document.querySelector("#lightbox").open && document.querySelector("#lightbox img").src.includes("/assets/gallery/")));
    await page.keyboard.press("Escape");
    await sleep(300);
    // enquiry list
    await page.show(".bars li:nth-child(1)");
    for (const n of [1, 2]) await page.click(`.bars li:nth-child(${n})`);
    ok("two scope lines go on the enquiry list", await page.until(() => document.querySelector(".rfq-n b").textContent === "2" && !document.querySelector("#rfq").hidden));
    await page.visit("/services/civil");
    ok("the list follows the visitor to another page", await page.evaluate(() => document.querySelector(".rfq-n b").textContent === "2"));
    await page.click(".rfq-go");
    await page.go("/contact");
    await sleep(900);
    const msg = await page.evaluate(() => document.querySelector("#fMessage").value);
    ok("the contact message arrives filled in", /Mechanical: Cooling tower design, Cooling tower supply & retrofit/.test(msg), msg);
    await page.visit("/contact?sent=1");
    await page.visit("/services/civil");
    ok("the list is empty once the enquiry is sent", await page.evaluate(() => document.querySelector("#rfq").hidden));
  },

  async search({ ok, open }) {
    const page = await open("/");
    await page.keyboard.down("Control");
    await page.keyboard.press("k");
    await page.keyboard.up("Control");
    ok("Ctrl+K opens search with the services listed", await page.until(() => document.querySelector("#cmdk").open && document.querySelectorAll("#cmdkR a").length > 8));
    await page.type("#cmdkQ", "hot tap");
    ok("search finds a scope line", await page.until(() => /hot tapping/i.test(document.querySelector("#cmdkR a")?.textContent || "")));
    await page.keyboard.press("Enter");
    ok("Enter goes to the page", await page.go("/services/mechanical"));
    await page.visit("/ar/");
    await page.click(".search-b");
    await sleep(500);
    await page.type("#cmdkQ", "ابراج");
    ok("Arabic search ignores spelling marks", await page.until(() => /أبراج/.test(document.querySelector("#cmdkR a")?.textContent || "")));
    await page.keyboard.press("Escape");
    ok("Escape closes search", await page.until(() => !document.querySelector("#cmdk").open));
  },

  async looks({ ok, open }) {
    const page = await open("/partners");
    await page.click(".theme-b");
    ok("dark mode switches with the sweep", await page.until(() => document.documentElement.dataset.theme === "dark"));
    await page.until(() => !document.documentElement.classList.contains("vt-theme"));
    await page.visit("/partners");
    ok("dark mode persists across a reload", await page.evaluate(() => document.documentElement.dataset.theme === "dark"));
    await page.click(".theme-b");
    await sleep(1200);
    const pick = async (sel) => {
      await page.click(".lang-b");
      await sleep(400);
      await page.click(sel);
    };
    await pick('.lang-o[data-lang="de"]');
    ok("German is applied on the page", await page.until(() => document.documentElement.lang === "de" && document.querySelector(".nl .roll-f").textContent !== "Services"));
    await page.visit("/services/mechanical");
    ok("German carries to the next page, anatomy included", await page.until(() => document.documentElement.lang === "de" && /Ventilator/.test(document.querySelector(".anat-l").textContent)));
    await pick('.lang-o[data-setlang="ar"]');
    await page.go("/ar/services/mechanical");
    ok("Arabic switch lands on the Arabic page, right to left", await page.until(() => location.pathname.endsWith("/ar/services/mechanical") && document.documentElement.dir === "rtl"));
    await sleep(900);
    await pick('.lang-o[data-setlang="en"]');
    ok("English switch returns to English", (await page.go("/services/mechanical")) && (await page.until(() => document.documentElement.lang === "en")));
  },

  /** The live covers of the six pages about people, places and paper, and the drawings on the home page. */
  async covers({ ok, open }) {
    const page = await open("/partners");
    const live = () => page.until(() => document.querySelector(".hero .holo.is-live"), 25000);
    const over = async (x, y) => {
      await page.mouse.move(x - 30, y - 10);
      await page.mouse.move(x, y, { steps: 5 });
      return page.evaluate(() => (document.querySelector(".tip3d.on") || {}).textContent || "");
    };
    const bad = [];
    for (const p of ["/partners", "/branches", "/careers", "/contact", "/downloads", "/insights/"]) {
      if (p !== "/partners") await page.visit(p);
      if (!(await live())) bad.push(p);
      const s = await page.evaluate(() => { const h = document.querySelector(".hero").getBoundingClientRect(); return { tall: h.height >= Math.max(640, innerHeight) - 1, name: document.querySelector(".cv canvas").dataset.cover }; });
      if (!s.tall || !s.name) bad.push(p + JSON.stringify(s));
    }
    ok("six pages have their own live 3D cover, all full height", !bad.length, bad.join(" "));
    await page.visit("/downloads");
    await live();
    await sleep(2600);
    const doc = await over(1060, 470);
    ok("pointing at a certificate names the document", doc.length > 3, doc);
    await page.visit("/branches");
    await live();
    ok("the map names the four offices", await page.until(() => document.querySelectorAll(".cv-label.on").length === 4, 9000));
    await page.visit("/ar/branches");
    await live();
    ok("the map is labelled in Arabic on the Arabic page", await page.evaluate(() => [...document.querySelectorAll(".cv-label")].every((l) => /[\u0600-\u06FF]/.test(l.textContent))));
    await page.visit("/");
    const lit = async (sel, box) => {
      await page.evaluate((s) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY - innerHeight, behavior: "instant" }), box);
      await sleep(900);
      const a = await page.evaluate((s) => +document.querySelector(s).style.getPropertyValue("--k"), sel);
      await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: r.bottom + scrollY - innerHeight * 0.4, behavior: "instant" }); }, box);
      await sleep(1500);
      return [a, await page.evaluate((s) => +document.querySelector(s).style.getPropertyValue("--k"), sel)];
    };
    const vm = await lit(".vm-t", ".vm-t"), sky = await lit(".cta .sky", ".cta");
    ok("the vision is lit by the scroll", vm[0] < 0.2 && vm[1] > 0.95, vm.join(" -> "));
    ok("the skyline draws itself with the scroll", sky[0] < 0.2 && sky[1] > 0.95, sky.join(" -> "));
    ok("the figures count what they show", await page.evaluate(() => document.querySelectorAll(".fx-years .p").length === 9 && document.querySelectorAll(".fx-blocks .p").length === 50 && document.querySelectorAll(".fx-people .p").length === 49 && document.querySelectorAll(".fx-nodes .p").length === 13));
    ok("no errors on the covers", !page.errors.filter((e) => !noisy(e)).length, page.errors.join(" | "));
  },

  async form({ ok, open }) {
    const page = await open("/contact");
    await page.show("#enq");
    await page.click(".etype:nth-child(1)");
    await sleep(500);
    await page.click(".enq-step.on .enq-next");
    await sleep(300);
    ok("step 2 will not advance while required fields are empty", await page.evaluate(() => document.querySelector("#enq").dataset.step === "1"));
    await page.type("#fName", "Test Visitor");
    await page.type("#fCompany", "Test Company");
    await page.type("#fEmail", "test@example.com");
    await page.type("#fPhone", "+966 13 000 0000");
    await page.click(".enq-step.on .enq-next");
    await sleep(500);
    await page.type("#fMessage", "Automated test of the enquiry form - not a real enquiry.");
    await page.click("#enqSubmit");
    for (let i = 0; i < 40 && !page.posts.length; i++) await sleep(100);
    const post = page.posts[0];
    ok("sales enquiry posts the expected fields", post && post.method === "POST" && /Test Company/.test(post.body) && /Website - Sales \/ RFQ/.test(post.body) && /returnURL/.test(post.body), post ? post.method : "no request");
    await page.visit("/contact?type=careers&role=QA%20%2F%20QC%20Inspector");
    const c = await page.evaluate(() => [document.querySelector("#enq").dataset.step, document.querySelector("#fPosition").value, document.querySelector("#fPosition").disabled].join());
    ok("careers deep link preselects the role", c === "1,QA / QC Inspector,false", c);
    await page.visit("/contact?sent=1");
    ok("return from the CRM shows the thank-you message", await page.evaluate(() => getComputedStyle(document.querySelector(".enq-ok")).display !== "none"));
  },

  async deck({ ok, open }) {
    for (const lang of ["en", "ar"]) {
      const L = lang === "ar" ? " (Arabic)" : "", way = lang === "ar" ? 1 : -1;
      const page = await open(lang === "ar" ? "/ar/" : "/", { w: 390, h: 844, mobile: true, settle: 200 });
      const cdp = await page.createCDPSession();
      ok("tower goes live on a phone" + L, await page.until(() => document.querySelector('[data-holo="tower"]').classList.contains("is-live"), 15000));
      const top = () => page.evaluate(() => { const c = [...document.querySelectorAll(".deck > .top")]; return c.length === 1 ? (c[0].dataset.floor ?? "end") + "/" + (document.querySelector(".floor.on")?.dataset.floor ?? "-") : "?" + c.length; });
      const level = (i) => page.evaluate((i) => { const f = document.querySelector(".floors"), r = f.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + ((f.offsetHeight - innerHeight) * (i + 0.5)) / 10, behavior: "instant" }); }, i);
      const wipe = async (dx, dy) => {
        const x = 195 - dx / 2, y = 660 - dy / 2;
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let k = 1; k <= 8; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * k) / 8, y: y + (dy * k) / 8 }] }), await sleep(16);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await sleep(900);
      };
      await level(0);
      await sleep(900);
      ok("scrolling deals the first card and opens level 1" + L, (await top()) === "0/0", await top());
      await wipe(180 * way, 0);
      ok("swiping the card moves on to level 2" + L, (await top()) === "1/1", await top());
      await wipe(-180 * way, 0);
      ok("swiping back returns to level 1" + L, (await top()) === "0/0", await top());
      if (lang === "ar") continue;
      const y0 = await page.evaluate(() => scrollY);
      await wipe(0, -300);
      ok("a finger on the card still scrolls the page", (await page.evaluate(() => scrollY)) > y0 + 150);
      await level(6);
      await sleep(700);
      await wipe(180, 0);
      ok("going back a level keeps the header out of the way", (await top()) === "5/5" && (await page.evaluate(() => document.querySelector("#hdr").classList.contains("hide"))), await top());
      const tight = [];
      for (let i = 0; i < 10; i++) {
        await level(i);
        await sleep(620);
        const v = await page.evaluate(() => { const c = document.querySelector(".deck > .top").getBoundingClientRect(), k = document.querySelector(".dock-3d b").getBoundingClientRect(); return [Math.round(c.top), Math.round(k.top - c.bottom)]; });
        if (v[0] < 380 || v[1] < 0) tight.push(i + 1 + ":" + v.join(","));
      }
      ok("no card covers the bar or the building", !tight.length, tight.join(" "));
      await page.evaluate(() => document.querySelector('.floor[data-floor="3"] .lnk').focus());
      await sleep(500);
      ok("keyboard focus brings its card to the top", (await top()) === "3/3", await top());
      await level(9);
      await sleep(900);
      ok("after level 9 the building closes, with the address card", (await top()) === "end/-", await top());
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await sleep(1500);
      await page.touchscreen.tap(165, 330);
      ok("tapping a level of the tower rides down to its card", await page.until(() => { const t = document.querySelector(".deck > .top"), r = document.querySelector(".floors").getBoundingClientRect(); return t.classList.contains("on") && t.dataset.floor > 0 && Math.abs(document.querySelector(".deck").getBoundingClientRect().top) < 2 && r.top < 0; }, 6000), await top());
      ok("rows swipe sideways without widening the page", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("[data-swipe]")].filter((r) => r.scrollWidth > r.clientWidth + 20).length >= 5));
      await page.evaluate(() => document.querySelector(".ftr-col h3").click());
      await sleep(700);
      ok("footer lists unfold", await page.evaluate(() => { const u = [...document.querySelectorAll(".ftr-col ul")].map((u) => u.offsetHeight); return u[0] > 200 && u[1] < 5; }));
      ok("no errors on the phone home page", !page.errors.filter((e) => !noisy(e)).length, page.errors.join(" | "));
    }
  },

  async phone({ ok, open }) {
    const page = await open("/", { w: 390, h: 844, mobile: true });
    await page.tap(".burger");
    ok("phone menu opens", await page.until(() => document.querySelector("#drawer").classList.contains("open")));
    await sleep(700);
    await page.tap('#drawer a[href$="/services/electrical"]');
    ok("phone menu navigates to electrical", await page.go("/services/electrical"));
    ok("the model builds on a phone", await page.until(() => document.querySelector(".rig.built"), 15000));
    await page.evaluate(() => scrollTo(0, 1700));
    ok("anatomy shows one part at a time", await page.until(() => [...document.querySelectorAll(".anat-l li")].filter((l) => getComputedStyle(l).display !== "none").length === 1));
    ok("the bottom bar leads to this floor of the 3D tour", await page.evaluate(() => { const l = document.querySelector(".dock-3d"), r = l.getBoundingClientRect(); return l.href.endsWith("#electrical") && r.bottom <= innerHeight && r.height > 44; }));
  },

  async fallback({ ok, browser }) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.goto(BASE + "/services/fabrication", { waitUntil: "load" });
    await sleep(2500);
    ok("reduced motion: all text visible, every part listed", await page.evaluate(() => [...document.querySelectorAll("[data-r],[data-split]")].every((e) => getComputedStyle(e).opacity === "1" && getComputedStyle(e).visibility === "visible") && [...document.querySelectorAll(".anat-l li p")].every((p) => p.offsetHeight > 10)));
    await page.close();
    const p2 = await browser.newPage();
    await p2.setJavaScriptEnabled(false);
    await p2.goto(BASE + "/services/fabrication", { waitUntil: "load" });
    ok("no JavaScript: heading, equipment picture and parts are there", await p2.evaluate(() => getComputedStyle(document.querySelector("h1")).visibility === "visible" && document.querySelector(".rig-poster").naturalWidth > 100 && [...document.querySelectorAll(".anat-l li p")].every((p) => p.offsetHeight > 10)));
  },

  async nogpu({ ok }) {
    const b = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-first-run", "--disable-gpu", "--disable-3d-apis"] });
    const page = await b.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(BASE + "/services/electrical", { waitUntil: "load" });
    const down = await page.waitForFunction(() => document.querySelector(".rig.no3d"), { timeout: 9000 }).then(() => true, () => false);
    ok("no 3D support: the equipment picture and part list take over", down && (await page.evaluate(() => getComputedStyle(document.querySelector(".rig-poster")).opacity === "1" && [...document.querySelectorAll(".anat-l li p")].every((p) => p.offsetHeight > 10))));
    await b.close();
  },
};

const queue = Object.keys(GROUPS).filter((g) => !only.length || only.includes(g));
const t0 = Date.now(), took = {};
const worker = async () => {
  for (let g; (g = queue.shift()); ) {
    const t = Date.now(), w = await world(g);
    try {
      await GROUPS[g](w);
    } catch (e) {
      w.ok("group ran to the end", false, String(e.message || e).split("\n")[0]);
    }
    await w.browser.close();
    took[g] = Math.round((Date.now() - t) / 1000);
  }
};
await Promise.all([worker(), worker(), worker()]);
const failed = results.filter((r) => !r.pass);
fs.mkdirSync("docs", { recursive: true });
if (!only.length) fs.writeFileSync("docs/test-report.json", JSON.stringify({ when: new Date().toISOString(), passed: results.length - failed.length, failed: failed.length, results }, null, 1));
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed in ${Math.round((Date.now() - t0) / 1000)} s  (${Object.entries(took).map(([k, v]) => `${k} ${v}s`).join(", ")})`);
process.exit(failed.length ? 1 : 0);
