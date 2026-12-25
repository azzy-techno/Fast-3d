// Builds the whole published site into _site/: the website (web/) at the root and the 3D tour in 3d/.
//   npm run site                         for a domain root
//   BASE_PATH=/Fast-3d/ npm run site     for the GitHub Pages address
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const OUT = path.join(root, "_site");
const TOUR = "3d/";
// Git Bash turns "/Fast-3d/" into a Windows path; only the last folder of that is wanted
const given = process.env.BASE_PATH || "/";
const base = /^[A-Za-z]:/.test(given) ? `/${path.basename(given)}/` : `/${given.replace(/^\/+|\/+$/g, "")}/`.replace("//", "/");

const run = (cwd, env, ...args) =>
  new Promise((ok, fail) =>
    spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: "inherit" }).on("exit", (code) => (code ? fail(new Error(`${args.join(" ")} ended with ${code}`)) : ok())),
  );
const bin = (pkg, file) => path.join(root, "node_modules", pkg, file);

await Promise.all([
  run(root, {}, bin("typescript", "bin/tsc"), "--noEmit"),
  run(root, { BASE_PATH: base + TOUR }, bin("vite", "bin/vite.js"), "build", "--logLevel", "warn"),
  run(path.join(root, "web"), { BASE_PATH: base, TOUR_URL: "/" + TOUR, OUT }, "build.mjs", "--clean"),
]);
fs.cpSync(path.join(root, "dist"), path.join(OUT, TOUR), { recursive: true });
console.log(`_site/ is ready for ${base} (3D tour at ${base}${TOUR})`);
