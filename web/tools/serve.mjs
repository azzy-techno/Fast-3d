// Static preview server that resolves clean URLs the way the live host does:
//   /partners -> partners.html, /services/ -> services.html, /services/civil -> services/civil.html
//   node tools/serve.mjs [dir=dist] [port=4180]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const dir = path.resolve(process.argv[2] ?? "dist");
const port = Number(process.argv[3] ?? 4180);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".woff": "font/woff", ".pdf": "application/pdf", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };
const GZIP = new Set([".html", ".js", ".css", ".json", ".svg", ".txt", ".xml"]);
const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile();

http
  .createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
    const base = path.join(dir, rel);
    if (!base.startsWith(dir)) return res.writeHead(403).end();
    const trimmed = base.replace(/[\\/]+$/, "");
    const file = [base, trimmed + ".html", path.join(base, "index.html")].find(isFile);
    if (!file) {
      const nf = path.join(dir, rel.startsWith("ar/") ? "ar/404.html" : "404.html");
      res.writeHead(404, { "content-type": TYPES[".html"] });
      return res.end(isFile(nf) ? fs.readFileSync(nf) : "Not found");
    }
    const ext = path.extname(file).toLowerCase();
    const headers = { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": /static[\\/]/.test(file) ? "public, max-age=31536000, immutable" : "no-cache" };
    let body = fs.readFileSync(file);
    if (GZIP.has(ext) && /gzip/.test(req.headers["accept-encoding"] ?? "")) {
      body = zlib.gzipSync(body, { level: 6 });
      headers["content-encoding"] = "gzip";
    }
    headers["content-length"] = body.length;
    res.writeHead(200, headers);
    res.end(body);
  })
  .listen(port, () => console.log(`http://localhost:${port}/  (${dir})`));
