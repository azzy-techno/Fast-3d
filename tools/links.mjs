// Checks the finished site in _site/ without a browser: every address in every page, style sheet and search index must
// point at a file that exists (letter case included, as on GitHub's host), and every "#section" at an id on that page.
//   node tools/links.mjs [dir=_site] [base=/Fast-3d/]
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2] ?? "_site");
const base = process.argv[3] ?? "/Fast-3d/";
const FLOORS = ["about", "electrical", "mechanical", "fabrication", "civil", "fire", "ict", "digital", "roof"];
const files = new Set(fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(dir, path.join(e.parentPath, e.name)).replaceAll("\\", "/")));
const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
const pages = [...files].filter((f) => f.endsWith(".html") && !f.startsWith("3d/"));
const ids = new Map();
const idsOf = (f) => ids.get(f) ?? ids.set(f, new Set([...read(f).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))).get(f);
/** The file GitHub Pages answers with, or undefined. */
const find = (p) => (p === "" || p.endsWith("/") ? [p + "index.html"] : [p, p + ".html"]).find((f) => files.has(f));

const bad = new Map();
const fail = (why, page) => bad.set(why, [...(bad.get(why) ?? []), page]);
let links = 0, tour = 0;
const check = (url, page) => {
  links++;
  const u = new URL(url, "http://x" + base + page);
  if (!u.pathname.startsWith(base)) return fail(`outside ${base}: ${url}`, page);
  const p = decodeURIComponent(u.pathname.slice(base.length)), f = find(p);
  if (!f) return fail(`missing: ${url}`, page);
  const hash = decodeURIComponent(u.hash.slice(1));
  if (f === "3d/index.html") {
    tour++;
    const lang = page.startsWith("ar/") ? "ar" : "en";
    if (hash && !FLOORS.includes(hash)) fail(`no such floor: ${url}`, page);
    if (u.searchParams.get("lang") !== lang) fail(`wrong language: ${url}`, page);
  } else if (hash && f.endsWith(".html") && !idsOf(f).has(hash)) fail(`no such section: ${url}`, page);
};

for (const page of pages) {
  const html = read(page).replace(/<script(?![^>]*\bsrc=)[\s\S]*?<\/script>/g, "");
  for (const [, name, value] of html.matchAll(/\s([\w-]+)="([^"]*)"/g)) {
    const v = value.replaceAll("&amp;", "&");
    if (/srcset$/.test(name)) v.split(",").forEach((s) => check(s.trim().split(" ")[0], page));
    else if (/^(href|src|poster)$/.test(name) ? v && !/^(https?:|mailto:|tel:|data:)/.test(v) : /^\/[\w]/.test(v)) check(v, page);
  }
  if (!/href="[^"]*\/3d\//.test(html)) fail("no way into the 3D tour", page);
}
for (const f of files) {
  if (f.endsWith(".css")) for (const [, u] of read(f).matchAll(/url\(["']?([^"')]+)/g)) if (!u.startsWith("data:") && !u.startsWith("#")) check(u, f);
  if (/^static\/search-.*\.json$/.test(f)) for (const r of JSON.parse(read(f)).rows) check(r.u, f.includes("-ar") ? "ar/" : "");
}
for (const [why, where] of [...bad].slice(0, 40)) console.log(`FAIL  ${why}   (${where.length}: ${where[0]})`);
console.log(`${pages.length} pages, ${links} addresses, ${tour} into the 3D tour, ${bad.size} problems`);
process.exitCode = bad.size ? 1 : 0;
