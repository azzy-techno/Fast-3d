// One-off content extraction from the previous site (the folder given as LEGACY or argv[2]).
// Reads the old generator's data tables, the partner list, the insights articles and every
// English -> Arabic / PT / DE / FR / ES pair already approved on the live pages, and writes
// them to content/*.json. The new generator never reads the old folder for copy after this.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const LEGACY = process.argv[2] || process.env.LEGACY;
if (!LEGACY) throw new Error("usage: node tools/extract.mjs <path to the old site folder>");
const OUT = path.resolve("content");
const read = (p) => fs.readFileSync(path.join(LEGACY, p), "utf8");

/** Source text of `const NAME = ...;` (or `var NAME=...;`), found by balancing brackets. */
function decl(src, name) {
  const m = new RegExp(`(?:^|\\n)\\s*(?:const|var|let)\\s+${name}\\s*=`).exec(src);
  if (!m) throw new Error("declaration not found: " + name);
  let i = m.index + m[0].length;
  const start = i;
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"' || c === "`") {
      for (i++; src[i] !== c; i++) if (src[i] === "\\") i++;
    } else if (c === "/" && src[i + 1] === "*") {
      i = src.indexOf("*/", i) + 1;
    } else if (c === "/" && src[i + 1] === "/") {
      i = src.indexOf("\n", i);
    } else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === ";" && depth === 0) break;
  }
  return src.slice(start, i);
}

const build = read("_build/build.mjs");
const site = read("assets/js/site.js");
const svcData = read("assets/js/services-data.js");

const names = ["NEWSVC", "PROJECTS", "PROJECT_AR", "SVC_PARTNER_CARDS", "TECH_PROJECTS", "SVCGROUPS", "SUBFILES", "CATS", "SVC", "FAQS", "DISC_FAQ", "SECTORS_DEFAULT", "SECTORS_BY", "APPROACH_TECH", "WHY_TECH", "APPROACH", "WHY_TILES", "MEGA_ICONS"];
const pairs = /const OG = [\s\S]*?;\n/.exec(build)[0];
const body =
  svcData +
  ";\n" +
  pairs +
  names.map((n) => `const ${n} = ${decl(build, n)};`).join("\n") +
  `\nconst PARTNERS = ${decl(site, "PARTNERS")};\nconst SECTORS = ${decl(site, "SECTORS")};\nconst FLAGS = ${decl(site, "FLAGS")};\nconst ETYPES = ${decl(site, "ETYPES")};` +
  `\nreturn { SERVICES, ${names.join(", ")}, PARTNERS, SECTORS, FLAGS, ETYPES };`;
const data = new Function(body)();
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "legacy.json"), JSON.stringify(data, null, 1));
console.log("legacy.json:", Object.entries(data).map(([k, v]) => `${k}(${Array.isArray(v) ? v.length : Object.keys(v).length})`).join(" "));

const { INSIGHTS } = await import(pathToFileURL(path.join(LEGACY, "_build/insights-data.mjs")).href);
fs.writeFileSync(path.join(OUT, "insights.json"), JSON.stringify(INSIGHTS, null, 1));
console.log("insights.json:", INSIGHTS.length, "articles");

// every approved English -> Arabic pair on the built pages
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const ar = {};
const walk = (dir) => {
  for (const f of fs.readdirSync(path.join(LEGACY, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, f.name);
    if (f.isDirectory()) {
      if (["services", "insights"].includes(f.name) && dir === ".") walk(rel);
    } else if (f.name.endsWith(".html")) {
      const h = read(rel);
      for (const m of h.matchAll(/data-en="([^"]*)"\s+data-ar="([^"]*)"/g)) ar[unesc(m[1])] = unesc(m[2]);
      for (const m of h.matchAll(/data-en-ph="([^"]*)"\s+data-ar-ph="([^"]*)"/g)) ar[unesc(m[1])] = unesc(m[2]);
    }
  }
};
walk(".");
fs.writeFileSync(path.join(OUT, "ar.json"), JSON.stringify(ar, null, 1));
console.log("ar.json:", Object.keys(ar).length, "pairs");

// PT / DE / FR / ES table (keyed on the English string)
const stub = new Proxy(function () {}, { get: () => stub, apply: () => stub });
const T = new Function("window", "document", "navigator", "dataLayer", "gtag", "var T={pt:{},de:{},fr:{},es:{}};" + read("assets/js/i18n.js") + ";return T;")(stub, stub, stub, [], () => {});
fs.writeFileSync(path.join(OUT, "t4.json"), JSON.stringify(T, null, 1));
console.log("t4.json:", Object.keys(T).map((k) => `${k}:${Object.keys(T[k]).length}`).join(" "));

// page titles and descriptions, English and Arabic
const meta = {};
const grab = (rel) => {
  if (!fs.existsSync(path.join(LEGACY, rel))) return null;
  const h = read(rel);
  return { title: unesc((h.match(/<title>([^<]*)/) || [])[1] || ""), desc: unesc((h.match(/name="description" content="([^"]*)/) || [])[1] || ""), keywords: unesc((h.match(/name="keywords" content="([^"]*)/) || [])[1] || "") };
};
const pages = ["index.html", "services.html", "partners.html", "branches.html", "careers.html", "contact.html", "downloads.html", "insights.html", "404.html", ...fs.readdirSync(path.join(LEGACY, "services")).map((f) => "services/" + f), ...fs.readdirSync(path.join(LEGACY, "insights")).map((f) => "insights/" + f)];
for (const p of pages) meta[p] = { en: grab(p), ar: grab("ar/" + p) };
fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify(meta, null, 1));
console.log("meta.json:", Object.keys(meta).length, "pages");
