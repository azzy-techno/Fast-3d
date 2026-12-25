// Minimal static server that behaves like GitHub Pages: serves a build under a base path, finds "page.html" for
// "/page" and "folder/index.html" for "/folder/", answers unknown addresses with 404.html, and gzips compressible
// types (including .glb, which Pages also compresses).
//   node tools/serve.mjs [dir=_site] [port=4173] [base=/Fast-3d/]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const dir = path.resolve(process.argv[2] ?? "_site");
const port = Number(process.argv[3] ?? 4173);
const base = (process.argv[4] ?? "/Fast-3d/").replace(/\/?$/, "/");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".hdr": "application/octet-stream",
  ".pdf": "application/pdf",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};
const GZIP = new Set([".html", ".js", ".css", ".json", ".svg", ".glb", ".txt", ".hdr", ".xml"]);
const cache = new Map();

/** Like the Linux host, the letters' case must match (Windows itself would not mind). */
const exact = (file) => {
  for (let f = file; f.length > dir.length; f = path.dirname(f)) {
    const up = path.dirname(f);
    if (!fs.existsSync(up)) return false;
    if (!fs.readdirSync(up).includes(path.basename(f))) return false;
  }
  return true;
};
const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile() && exact(f);

http
  .createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    if (!u.pathname.startsWith(base)) {
      res.writeHead(302, { location: base });
      return res.end();
    }
    const rel = decodeURIComponent(u.pathname.slice(base.length));
    const at = path.join(dir, rel);
    if (!at.startsWith(dir)) {
      res.writeHead(403);
      return res.end();
    }
    let file = rel === "" || rel.endsWith("/") ? path.join(at, "index.html") : [at, at + ".html"].find(isFile);
    let status = 200;
    if (!file && isFile(path.join(at, "index.html"))) {
      res.writeHead(301, { location: u.pathname + "/" + u.search });
      return res.end();
    }
    if (!file || !isFile(file)) {
      status = 404;
      file = path.join(dir, "404.html");
      if (!isFile(file)) {
        res.writeHead(404);
        return res.end("Not found");
      }
    }
    const ext = path.extname(file).toLowerCase();
    const headers = { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": "public, max-age=600" };
    const raw = fs.readFileSync(file);
    if (GZIP.has(ext) && /gzip/.test(req.headers["accept-encoding"] ?? "")) {
      const key = file + ":" + fs.statSync(file).mtimeMs;
      let z = cache.get(key);
      if (!z) {
        z = zlib.gzipSync(raw, { level: 6 });
        cache.set(key, z);
      }
      headers["content-encoding"] = "gzip";
      headers["content-length"] = z.length;
      res.writeHead(status, headers);
      return res.end(z);
    }
    headers["content-length"] = raw.length;
    res.writeHead(status, headers);
    res.end(raw);
  })
  .listen(port, "127.0.0.1", () => console.log(`serving ${dir} at http://127.0.0.1:${port}${base}`));
