// Drawings made at build time: the figures behind the numbers, the marks of the group companies and the
// skyline that ends every page. All of them take their colours from the theme.
const P = Math.PI, r1 = (n) => +n.toFixed(1);
const svg = (w, h, body, cls = "") => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true">${body}</svg>`;

// ---------------------------------------------------------------- numbers
/** One segment for every year since 2017. */
const years = (n = 9) => {
  const R = 58, gap = 0.07, seg = (2 * P) / n;
  const pt = (a, r = R) => `${r1(100 + Math.sin(a) * r)} ${r1(80 - Math.cos(a) * r)}`;
  let s = "";
  for (let i = 0; i < n; i++) {
    const a = i * seg + gap, b = (i + 1) * seg - gap;
    s += `<path class="p" style="--i:${i * 3}" d="M${pt(a)}A${R} ${R} 0 0 1 ${pt(b)}" stroke="url(#ng)" stroke-width="11" stroke-linecap="round"/>`;
  }
  for (let i = 0; i < 36; i++) s += `<path class="t" d="M${pt((i / 36) * 2 * P, 42)}L${pt((i / 36) * 2 * P, i % 4 ? 39 : 35)}"/>`;
  return svg(200, 160, `<defs><linearGradient id="ng" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="160" y2="140"><stop stop-color="var(--g1)"/><stop offset="1" stop-color="var(--g2)"/></linearGradient></defs>${s}<path class="hand" d="M100 80V52"/><circle cx="100" cy="80" r="4" fill="var(--g2)"/>`, "fx fx-years");
};
/** Fifty blocks, one for each project, stacked into a skyline. */
const blocks = () => {
  const cols = [2, 3, 5, 4, 6, 8, 7, 5, 4, 3, 2, 1];
  let s = "", i = 0;
  cols.forEach((n, c) => {
    for (let k = 0; k < n; k++, i++) s += `<rect class="p" style="--i:${c + k * 2}" x="${16 + c * 14}" y="${132 - k * 15}" width="11" height="12" rx="2" fill="url(#ng)"/>`;
  });
  return svg(200, 160, `${s}<path class="t" d="M8 149H192"/>`, "fx fx-blocks");
};
/** Forty-nine people, seven by seven. */
const people = () => {
  let s = "";
  for (let i = 0; i < 49; i++) {
    const x = i % 7, y = (i / 7) | 0, k = Math.hypot(x - 3, y - 3);
    s += `<circle class="p" style="--i:${r1(k * 4)}" cx="${46 + x * 18}" cy="${26 + y * 18}" r="5.4" fill="url(#ng)"/>`;
  }
  return svg(200, 160, s, "fx fx-people");
};
/** Thirteen partners round one hub. */
const nodes = (n = 13) => {
  let s = "", l = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * P, R = i % 2 ? 62 : 47, x = r1(100 + Math.sin(a) * R * 1.18), y = r1(80 - Math.cos(a) * R);
    l += `<path class="ln" pathLength="1" style="--i:${i}" d="M100 80L${x} ${y}"/>`;
    s += `<circle class="p" style="--i:${i * 2 + 4}" cx="${x}" cy="${y}" r="${i % 2 ? 6 : 7.5}" fill="url(#ng)"/>`;
  }
  return svg(200, 160, `${l}${s}<circle cx="100" cy="80" r="15" fill="url(#ng)"/><circle class="ring" cx="100" cy="80" r="21"/>`, "fx fx-nodes");
};
/** Certified: a seal. */
const seal = () => {
  const n = 20;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * P, b = ((i + 1) / n) * 2 * P, p = (q, r) => `${r1(100 + Math.sin(q) * r)} ${r1(74 - Math.cos(q) * r)}`;
    d += (i ? "" : `M${p(a, 52)}`) + `Q${p((a + b) / 2, 63)} ${p(b, 52)}`;
  }
  return svg(200, 160, `<path class="rib" d="M80 112L70 152L86 144L96 156L102 118M120 112L130 152L114 144L104 156L98 118" fill="var(--g2)"/><g class="spin"><path d="${d}Z" fill="url(#ng)"/></g><circle cx="100" cy="74" r="39" fill="var(--deep-2)"/><circle class="t" cx="100" cy="74" r="33" stroke-dasharray="2 4"/><path class="ck" pathLength="1" d="M83 75L95 87L118 62" stroke="url(#ng)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`, "fx fx-seal");
};
/** The fabrication yard: a portal frame with a travelling hoist. */
const yard = () => {
  let web = "";
  for (let i = 0; i < 8; i++) web += `M${28 + i * 18} 44L${37 + i * 18} 26L${46 + i * 18} 44`;
  return svg(200, 160, `<g stroke="url(#ng)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="ln" pathLength="1" style="--i:0" d="M28 146V26H172V146"/><path class="ln" pathLength="1" style="--i:4" stroke-width="3" d="M28 44H172"/><path class="ln" pathLength="1" style="--i:7" stroke-width="2.4" d="${web}"/></g><g class="hoist"><rect x="88" y="44" width="24" height="9" rx="2" fill="var(--g2)"/><path class="t t2" d="M94 53V88M106 53V88"/><path d="M76 88h48v7h-48zM76 107h48v7h-48zM97 95h6v12h-6z" fill="url(#ng)"/></g><path class="t" d="M12 149H188"/>`, "fx fx-yard");
};
export const FIG = { years, blocks, people, nodes, seal, yard };

// ----------------------------------------------------------- group companies
const box = (x, y, w, h, c = "a", k = "") => `<rect class="${c}" ${k} x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>`;
const wheel = (x, y) => `<g class="whl" style="transform-origin:${x}px ${y}px"><circle class="f" cx="${x}" cy="${y}" r="9.500"/><circle class="s" cx="${x}" cy="${y}" r="9.500"/><path class="s" d="M${x - 5} ${y}h10M${x} ${y - 5}v10"/></g>`;
export const CO = {
  // the plant that is kept running: a cooling tower, its pipework and a pump
  om: svg(240, 120, `<path class="s" d="M10 108H230"/><path class="f" d="M34 108C46 82 46 62 40 40H96C90 62 90 82 102 108Z"/><path class="s" d="M34 108C46 82 46 62 40 40H96C90 62 90 82 102 108M43 62H93M39 88H97"/><g class="stm"><path class="s" d="M54 32c-6-8 6-10 0-18M68 32c-6-8 6-10 0-18M82 32c-6-8 6-10 0-18"/></g><path class="s w" d="M100 98H140V74H164"/><path class="flow" d="M100 98H140V74H164"/><circle class="f" cx="182" cy="82" r="21"/><circle class="s" cx="182" cy="82" r="21"/><g class="whl fast" style="transform-origin:182px 82px"><path class="a" d="M182 82c0-10 6-13 10-12c2 6-4 11-10 12c10 0 13 6 12 10c-6 2-11-4-12-10c0 10-6 13-10 12c-2-6 4-11 10-12c-10 0-13-6-12-10c6-2 11 4 12 10z"/></g><path class="s" d="M166 108l6-9M198 108l-6-9M203 82h20"/>`, "co"),
  // trading and transport: a lorry with its load
  trade: svg(240, 120, `<path class="s" d="M10 108H230"/><path class="road" d="M10 114H230"/><g class="bob">${box(34, 40, 114, 54, "f")}${box(34, 40, 114, 54, "s")}<path class="s" d="M62 40v54M91 40v54M120 40v54"/><path class="a" d="M83 56h16v7h7v14h-7v7h-16v-7h-7v-14h7z"/><path class="f" d="M154 94V52h26l20 22v20z"/><path class="s" d="M154 94V52h26l20 22v20zM163 60h14l12 14h-26z"/><path class="s" d="M28 94h176"/></g>${wheel(62, 98)}${wheel(86, 98)}${wheel(178, 98)}`, "co"),
  // sourcing by sea: a container ship
  sea: svg(240, 120, `<g class="ship"><path class="f" d="M30 74h180l-16 28H48z"/><path class="s" d="M30 74h180l-16 28H48z"/><path class="s" d="M44 74V38h26v36M50 46h14M50 54h14M57 38V26"/>${box(80, 56, 28, 16)}${box(110, 56, 28, 16, "b")}${box(140, 56, 28, 16)}${box(170, 56, 28, 16, "b")}${box(80, 38, 28, 16, "b")}${box(110, 38, 28, 16)}${box(140, 38, 28, 16, "b")}${box(110, 20, 28, 16, "b")}</g><g class="sea"><path class="s" d="M-40 104q10-8 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0"/><path class="s" opacity=".45" d="M-40 113q10-8 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0"/></g>`, "co"),
  // people on the move: a team and the plane that brings them
  people: svg(240, 120, `<path class="s" d="M10 108H230"/><path class="route" d="M22 60C70 4 160 2 218 40"/><g class="jet"><path class="a" d="M0 -3l-12-13h6l17 12h13q7 1 7 4t-7 4h-13l-17 12h-6l12-13h-10l-5 6h-4l3-9l-3-9h4l5 6z"/></g>${[70, 120, 170].map((x, i) => `<g class="man" style="--i:${i}"><path class="f" d="M${x - 19} 108c0-24 8-31 19-31s19 7 19 31z"/><path class="s" d="M${x - 19} 108c0-24 8-31 19-31s19 7 19 31M${x - 9} 78v30M${x + 9} 78v30"/><circle class="f" cx="${x}" cy="64" r="10"/><circle class="s" cx="${x}" cy="64" r="10"/><path class="${i === 1 ? "a" : "b"}" d="M${x - 14} 61c0-10 6-15 14-15s14 5 14 15z"/></g>`).join("")}`, "co"),
};

// ----------------------------------------------------------------- skyline
/** The Balhamer tower among the plant FAST looks after, drawn with the scroll. */
export const skyline = () => {
  const G = 300, out = [];
  const L = (s, d, cls = "") => out.push(`<path pathLength="1" style="--s:${s}"${cls ? ` class="${cls}"` : ""} d="${d}"/>`);
  // ground, from the middle outwards
  L(0, `M800 ${G}H0`);
  L(0, `M800 ${G}H1600`);
  // pylons and their lines
  for (const [x, h, s] of [[70, 190, 0.5], [236, 160, 0.42]]) {
    const t = G - h, w = h * 0.16;
    L(s, `M${x - w} ${G}L${x - 6} ${t + 40}V${t}h12v40L${r1(x + w)} ${G}M${x - 34} ${t + 14}H${x + 34}M${x - 28} ${t + 36}H${x + 28}`);
    L(s + 0.06, `M${r1(x - w * 0.8)} ${G - h * 0.18}L${r1(x + w * 0.62)} ${G - h * 0.36}L${r1(x - w * 0.46)} ${G - h * 0.52}L${r1(x + w * 0.3)} ${G - h * 0.68}`, "th");
  }
  L(0.56, `M0 150Q20 146 36 ${G - 176}M104 ${G - 176}Q160 172 202 ${G - 146}M270 ${G - 146}Q330 200 372 214`, "th");
  // cooling towers
  for (const [x, k, s] of [[330, 1, 0.34], [424, 0.82, 0.3]]) {
    const w = 46 * k, h = 118 * k, t = G - h;
    L(s, `M${r1(x - w)} ${G}C${r1(x - w * 0.62)} ${r1(G - h * 0.45)} ${r1(x - w * 0.6)} ${r1(G - h * 0.7)} ${r1(x - w * 0.74)} ${r1(t)}H${r1(x + w * 0.74)}C${r1(x + w * 0.6)} ${r1(G - h * 0.7)} ${r1(x + w * 0.62)} ${r1(G - h * 0.45)} ${r1(x + w)} ${G}`);
    L(s + 0.08, `M${r1(x - w * 0.67)} ${r1(t + 18)}H${r1(x + w * 0.67)}M${r1(x - w * 0.82)} ${G - 24}H${r1(x + w * 0.82)}`, "th");
    out.push(`<path class="puff" style="--i:${k}" d="M${r1(x - 16)} ${r1(t - 10)}q-10-12 4-20t2-22M${r1(x + 12)} ${r1(t - 10)}q-10-12 4-20t2-22"/>`);
  }
  // columns, sphere and pipe rack
  L(0.24, `M500 ${G}V150q12-14 24 0V${G}M536 ${G}V184q10-12 20 0V${G}M500 190h24M500 230h24M536 222h20M524 262h12M556 250h26V${G}`);
  L(0.2, `M618 ${G - 46}m-38 0a38 38 0 1 0 76 0a38 38 0 1 0 -76 0M592 ${G - 18}V${G}M644 ${G - 18}V${G}M580 ${G - 46}h76`);
  // the tower: podium, stone wings, nine floors between fins, arched crown
  const X = 800, W = 74, F = 23, B = G - 34, T = B - 9 * F;
  L(0.02, `M${X - W - 40} ${G}V${B}H${X + W + 40}V${G}M${X - 26} ${G}V${G - 24}H${X + 26}V${G}`, "tw");
  L(0.08, `M${X - W} ${B}V${T}M${X + W} ${B}V${T}M${X - W - 22} ${B}V${T + 14}H${X - W}M${X + W + 22} ${B}V${T + 14}H${X + W}`, "tw");
  L(0.26, `M${X - W - 6} ${T}H${X + W + 6}V${T - 10}Q${X} ${T - 52} ${X - W - 6} ${T - 10}Z`, "tw");
  let floors = "", fins = "";
  for (let i = 1; i < 9; i++) floors += `M${X - W} ${B - i * F}H${X + W}`;
  for (let i = -4; i <= 4; i++) fins += `M${r1(X + Math.sin(i * 0.33) * W)} ${B}V${T}`;
  L(0.14, floors, "th");
  L(0.2, fins, "th");
  // windows come on when the drawing is finished
  for (let i = 0; i < 9; i++)
    for (let c = -4; c < 4; c++) {
      const n = Math.abs(Math.sin(i * 7.3 + c * 3.1) * 1000) % 1;
      if (n < 0.42) continue;
      const a = X + Math.sin(c * 0.33) * W, b = X + Math.sin((c + 1) * 0.33) * W;
      out.push(`<rect class="win" style="--i:${r1(n * 9)}" x="${r1(a + 2)}" y="${B - (i + 1) * F + 3}" width="${r1(b - a - 4)}" height="${F - 6}"/>`);
    }
  // offices, with a chiller on the roof
  L(0.22, `M936 ${G}V176h74V${G}M1010 214h58V${G}M944 176v-12h20v12M974 176v-18h26v18`);
  L(0.3, `M936 200h74M936 224h74M936 248h74M936 272h74M1010 238h58M1010 262h58M960 176V${G}M986 176V${G}M1039 214V${G}`, "th");
  // steel going up, and the crane that lifts it
  L(0.32, `M1106 ${G}V170H1206V${G}M1156 170V${G}M1106 214h100M1106 257h100`);
  L(0.4, `M1106 214L1156 170M1156 214L1206 170M1106 257L1156 214M1156 257L1206 214M1106 ${G}L1156 257M1156 ${G}L1206 257`, "th");
  L(0.42, `M1244 ${G}V92h14V${G}M1244 92l7-26l7 26M1170 92H1372M1251 66L1180 92M1251 66L1364 92M1372 92v14h-22V92`);
  out.push(`<g class="hook"><path pathLength="1" style="--s:.52" d="M1200 92V142M1186 142h28v8h-28z"/></g>`);
  // the corniche: palms, a dhow and the Gulf
  for (const [x, h, s] of [[1404, 74, 0.5], [1440, 96, 0.54], [1470, 66, 0.58]]) L(s, `M${x} ${G}q-6 ${-h / 2} 2 ${-h}q-20-14-32 8M${x + 2} ${G - h}q-10-22-28-14M${x + 2} ${G - h}q2-22 20-22M${x + 2} ${G - h}q22-12 32 10M${x + 2} ${G - h}q14 4 16 22M${x + 2} ${G - h}q-14 4-16 22`);
  L(0.62, `M1510 ${G - 12}q32 12 68 0l8-10M1510 ${G - 12}l-6-8M1546 ${G - 8}V214M1546 214q44 24 32 66h-60z`);
  return `<div class="sky" aria-hidden="true"><svg viewBox="0 0 1600 330" fill="none">${out.join("")}<g class="wv"><path d="${"M-80 312" + "q10-6 20 0t20 0".repeat(44)}"/><path opacity=".5" d="${"M-60 322" + "q10-6 20 0t20 0".repeat(43)}"/></g><g class="pl"><path d="M0 0L-34 -11L-26 0L-34 11ZM0 0H-26"/></g></svg></div>`;
};
