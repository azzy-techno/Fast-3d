// Static generator for the FAST O&M website.
//   node build.mjs          production build into dist/
//   node build.mjs --dev    unminified bundle
// BASE_PATH=/folder/ builds for a folder of a domain; TOUR_URL=/3d/ links to a tour published inside it.
import fs from "node:fs";
import path from "node:path";
import * as esbuild from "esbuild";
import crypto from "node:crypto";
import { S, SITE, BASE, TOUR, SVCS, D, INSIGHTS, UI, PARTS, GLYPH, tr, u } from "./src/lib.mjs";

const DEV = process.argv.includes("--dev");
const DIST = path.resolve(process.env.OUT || "dist");
const t0 = Date.now();

if (process.argv.includes("--clean")) fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync("public", DIST, { recursive: true });

// ---- bundle scripts, styles and fonts
const result = await esbuild.build({
  entryPoints: { main: "src/js/main.js", site: "src/css/site.css" },
  outdir: path.join(DIST, "static"),
  bundle: true,
  splitting: true,
  format: "esm",
  target: "es2020",
  minify: !DEV,
  sourcemap: DEV,
  metafile: true,
  entryNames: "[name]-[hash]",
  chunkNames: "c/[name]-[hash]",
  assetNames: "f/[name]-[hash]",
  loader: { ".woff2": "file", ".woff": "file" },
  define: { __BASE__: JSON.stringify(BASE) },
  legalComments: "none",
  logLevel: "warning",
});
const outs = Object.entries(result.metafile.outputs);
const rel = (p) => "/" + path.relative(DIST, path.resolve(p)).split(path.sep).join("/");
S.assets.js = rel(outs.find(([, o]) => o.entryPoint === "src/js/main.js")[0]);
S.assets.css = rel(outs.find(([k, o]) => o.entryPoint === "src/css/site.css" && k.endsWith(".css"))[0]);
// the stray JS file esbuild emits for a CSS entry point is not needed
for (const [k, o] of outs) if (o.entryPoint === "src/css/site.css" && k.endsWith(".js")) fs.rmSync(k);
const fontFiles = fs.readdirSync(path.join(DIST, "static/f"));
const pick = (re) => fontFiles.filter((f) => re.test(f)).map((f) => "/static/f/" + f);

// ---- 3D models: addressed with a content hash
S.assets.models = Object.fromEntries(
  fs.readdirSync("public/models").map((f) => [f.replace(".glb", ""), crypto.createHash("sha1").update(fs.readFileSync("public/models/" + f)).digest("hex").slice(0, 8)]),
);

// ---- pages
const { homePage } = await import("./src/home.mjs");
const { servicePages } = await import("./src/services.mjs");
const { otherPages, DOCS } = await import("./src/pages.mjs");
const PAGES = [{ file: "index.html", url: "/", pri: 1.0, render: homePage }, ...servicePages, ...otherPages];

/** Templates write every address for a domain root; this moves a finished page under BASE. */
const rebase = (html) => {
  // the tour is part of the same site: stay in the tab, so Back works both ways
  if (TOUR.startsWith("/")) html = html.replace(new RegExp(`(href="${TOUR}[^"]*") target="_blank" rel="noopener"`, "g"), "$1");
  if (!BASE) return html;
  return html
    .replace(/href="\/(fast-trading|fast-link)\//g, `href="${SITE}/$1/`) // these two only exist on the company domain
    .replace(/(\s[\w-]+=")\/(?=[\w?#"])/g, `$1${BASE}/`)
    .replace(/srcset="[^"]+"/g, (s) => s.replace(/, \//g, `, ${BASE}/`))
    .replace(/"href_matches":"\//g, `"href_matches":"${BASE}/`);
};
/** Addresses of the 3D tour from before it moved into /3d/ still open it. ("#about" is a section of this home page.) */
const OLD_TOUR = TOUR.startsWith("/")
  ? `<script>if(/[?&](view|lang)=/.test(location.search)||/^#(arrival|electrical|mechanical|fabrication|civil|fire|ict|digital|roof)$/.test(location.hash))location.replace("${BASE}${TOUR}"+location.search+location.hash)</script>\n`
  : "";

let count = 0;
for (const lang of ["en", "ar"]) {
  S.lang = lang;
  S.assets.fonts = lang === "ar" ? pick(/noto-kufi-arabic-arabic-wght-normal/) : pick(/archivo-latin-wdth-normal/);
  for (const p of PAGES) {
    const out = path.join(DIST, lang === "ar" ? "ar" : "", p.file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let html = rebase(p.render());
    if (p.url === "/" && lang === "en") html = html.replace('<meta charset="utf-8">\n', (m) => m + OLD_TOUR);
    fs.writeFileSync(out, html);
    // a plain static host has no rewrite rules: /services/ needs its own index
    if (BASE && p.url.endsWith("/") && !p.file.endsWith("index.html")) fs.cpSync(out, out.replace(/\.html$/, "/index.html"));
    count++;
  }
  // ---- search index for this language: pages, services, every scope line, documents and articles
  const seen = new Set(), index = [];
  const add = (g, t, url, k = "", i = "") => {
    const id = g + t + url;
    if (!seen.has(id)) seen.add(id), index.push({ g, t, u: BASE + url, k, i });
  };
  const G = { s: tr("Services"), c: tr("Scope of Work"), p: tr("Pages"), d: tr("Documents"), n: tr("Insights") };
  for (const s of SVCS) {
    add(G.s, tr(s.en.title), u(s.url), [s.en.name, s.en.tag, s.en.desc, tr(s.en.name), tr(s.en.tag)].join(" "), s.k);
    const items = s.groups ? s.groups.flatMap((g) => g.items.map((q) => q[0])) : s.en.items;
    for (const it of items) add(G.c, tr(it), u(s.url) + "#scope", it + " " + tr(s.en.name) + " " + s.en.name, s.k);
  }
  for (const [h, t, k] of [["/", "Home", "about company"], ["/services/", "Services", "capabilities"], ["/partners", "Partners", "technology joint venture sectors"], ["/branches", "Branches", "offices dammam sharjah bahrain delhi"], ["/careers", "Careers", "jobs cv apply hiring"], ["/downloads", "Documents", "certificates iso profile pdf aramco lcgpa civil defense"], ["/insights/", "Insights", "articles blog"], ["/contact", "Contact", "quote rfq phone email whatsapp address map"]]) add(G.p, tr(t), u(h), t + " " + k);
  for (const [t, f] of DOCS.map((q) => [q[1], q[0]])) add(G.d, tr(t), "/assets/downloads/" + f, t);
  for (const art of INSIGHTS) add(G.n, { ...art.en, ...(art[lang] || {}) }.title, u("/insights/" + art.slug), art.en.title + " " + art.cat.en);
  fs.writeFileSync(path.join(DIST, `static/search-${lang}.json`), JSON.stringify({ glyph: GLYPH, rows: index }));
}

// ---- runtime dictionaries for Portuguese, German, French and Spanish (only strings the site uses)
const t4 = JSON.parse(fs.readFileSync("content/t4.json", "utf8"));
const t4x = fs.existsSync("content/t4-extra.json") ? JSON.parse(fs.readFileSync("content/t4-extra.json", "utf8")) : {};
fs.mkdirSync(path.join(DIST, "static/i18n"), { recursive: true });
const cover = {};
const newer = (n) => ({
  ...Object.fromEntries(Object.entries(UI).map(([en, v]) => [en, v[n]])),
  ...Object.fromEntries(Object.values(PARTS).flatMap((k) => [[k.title[0], k.title[n + 1]], ...k.parts.map((p) => [p[1][0], p[1][n + 1]])])),
});
for (const [n, code] of ["pt", "de", "fr", "es"].entries()) {
  const src = { ...t4[code], ...(t4x[code] || {}), ...newer(n + 1) };
  const out = {};
  for (const en of S.used) if (src[en] != null && src[en] !== en) out[en] = src[en];
  cover[code] = Object.keys(out).length;
  fs.writeFileSync(path.join(DIST, `static/i18n/${code}.json`), JSON.stringify(out));
}

// ---- sitemap
const today = new Date().toISOString().slice(0, 10);
const urls = PAGES.filter((p) => !p.noindex).flatMap((p) => ["", "/ar"].map((pre) => `<url><loc>${SITE}${pre}${p.url === "/" ? "/" : p.url}</loc><lastmod>${today}</lastmod><priority>${(p.pri ?? 0.6).toFixed(1)}</priority></url>`));
fs.writeFileSync(path.join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);

// ---- report
fs.mkdirSync("_work", { recursive: true });
fs.writeFileSync("_work/missing-ar.json", JSON.stringify([...S.missing], null, 1));
const kb = (p) => (fs.statSync(path.join(DIST, p.slice(1))).size / 1024).toFixed(0) + " KB";
console.log(`${count} pages · css ${kb(S.assets.css)} · js ${kb(S.assets.js)} · ${S.used.size} strings · missing Arabic ${S.missing.size} · pt/de/fr/es ${Object.values(cover).join("/")} · ${Date.now() - t0} ms`);
