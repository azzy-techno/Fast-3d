// Shared state, data and markup helpers for every page template.
import fs from "node:fs";
import { skyline } from "./art.mjs";

const json = (p) => JSON.parse(fs.readFileSync(new URL("../content/" + p, import.meta.url), "utf8"));
export const D = json("legacy.json");
export const INSIGHTS = json("insights.json");
/** Newer interface text: English -> [ar, pt, de, fr, es]. */
export const UI = json("ui-extra.json");
/** Equipment anatomy: per service a title and its parts, [en, ar, pt, de, fr, es]. */
export const PARTS = json("parts.json");
const AR = { ...json("ar.json"), ...json("ar-extra.json"), ...Object.fromEntries(Object.entries(UI).map(([k, v]) => [k, v[0]])) };
for (const k of Object.values(PARTS)) {
  AR[k.title[0]] = k.title[1];
  for (const p of k.parts) (AR[p[1][0]] = p[1][1]), (AR[p[2]] = p[3]);
}

export const SITE = "https://fast-arabia.com";
/** Folder the site is served from, without the last slash: "" at a domain root, "/Fast-3d" on GitHub Pages. */
export const BASE = (process.env.BASE_PATH || "/").replace(/\/+$/, "");
/** The 3D tour: "/3d/" when both are published together (tools/site.mjs in the repository), else its public address. */
export const TOUR = process.env.TOUR_URL || "https://azzy-techno.github.io/Fast-3d/3d/";
export const GA = "G-FDFBYHQMTB";
export const PHONE = "+966 13 831 1137";
export const WA = "https://wa.me/966138311137?text=Hi%20FAST%20O%26M%2C%20I%27d%20like%20to%20inquire%20about%20your%20services.";
export const MAPS = "https://www.google.com/maps/search/?api=1&query=Balhamer+Business+Gate+Ash+Shati+Ash+Sharqi+Dammam";

/** Build state: the language being rendered, and bookkeeping for the translation report. */
export const S = { lang: "en", missing: new Set(), used: new Set(), assets: {} };
export const isAr = () => S.lang === "ar";

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Legacy tables carry a few pre-escaped strings. */
export const clean = (s) => String(s).replace(/&amp;/g, "&").replace(/&#39;/g, "'");

/** Register an English -> Arabic pair that comes with the data. */
export const pair = (en, ar) => {
  en = clean(en);
  if (ar && AR[en] == null) AR[en] = clean(ar);
  return en;
};
/** The string in the language being rendered. */
export const tr = (en) => {
  en = clean(en);
  S.used.add(en);
  if (S.lang !== "ar") return en;
  if (AR[en] == null) {
    if (/[A-Za-z]{2}/.test(en)) S.missing.add(en);
    return en;
  }
  return AR[en];
};
/** Closes an opening tag with the translatable text: `<h2 class="h2" ${x("Title")}</h2>` */
export const x = (en, ar) => {
  en = pair(en, ar);
  return `data-en="${esc(en)}">${esc(tr(en))}`;
};
/** Translated attribute value (alt, aria-label, placeholder). */
export const a = (en, ar) => esc(tr(pair(en, ar)));
/** Internal URL in the current language. */
export const u = (p) => (/^(https?:|mailto:|tel:|#)/.test(p) || !isAr() ? p : "/ar" + (p === "/" ? "/" : p));
/** Link into the 3D tour, optionally straight to a floor. */
export const tour = (floor = "") => `${TOUR}?lang=${S.lang === "ar" ? "ar" : "en"}${floor ? "#" + floor : ""}`;

// ---------------------------------------------------------------- services
const BRIGHT = { elec: "#F5B83D", mech: "#3E9BF0", civil: "#1EC8B5", fab: "#FF8A45", fire: "#FF5347", it: "#7A8CFF", auto: "#B57BFF", d3: "#35D6E8", erp: "#4ADE8C" };
const FLOOR = { elec: "electrical", mech: "mechanical", civil: "civil", fab: "fabrication", fire: "fire", it: "ict", auto: "digital", d3: "digital", erp: "digital" };
const AMBIENT = { elec: "pulse", mech: "flow", civil: "dust", fab: "sparks", fire: "embers", it: "packets", auto: "signal", d3: "scan", erp: "columns" };
const IMGKEY = { elec: "elec", mech: "mech", civil: "civil", fab: "fab", fire: "fire", it: "it", auto: "auto", d3: "d3", erp: "erp" };
const exists = (p) => fs.existsSync(new URL("../public" + p, import.meta.url));
const numbered = (k, base, max) => {
  const out = [];
  for (let i = 1; i <= max; i++) {
    const p = `/assets/${base}${k}-${base === "gallery/" ? String(i).padStart(2, "0") : "scope-" + i}.webp`;
    if (exists(p)) out.push(p);
  }
  return out;
};
export const SVCS = [...D.SERVICES, ...D.NEWSVC].map((s, i) => {
  const k = s.k;
  const cat = D.CATS.find((c) => c.svcs.includes(k));
  const img = (n) => (exists(`/assets/img/${IMGKEY[k]}-${n}.webp`) ? `/assets/img/${IMGKEY[k]}-${n}.webp` : "");
  return {
    k,
    no: String(i + 1).padStart(2, "0"),
    slug: D.SUBFILES[k].replace(".html", ""),
    url: "/services/" + D.SUBFILES[k].replace(".html", ""),
    color: BRIGHT[k],
    floor: FLOOR[k],
    ambient: AMBIENT[k],
    cat,
    tech: cat.key === "tech",
    en: s.en,
    ar: s.ar,
    seo: D.SVC[k],
    groups: D.SVCGROUPS[k] || null,
    projects: D.PROJECTS[k] || [],
    partnerCards: D.SVC_PARTNER_CARDS[k] || null,
    techProjects: D.TECH_PROJECTS[k] || null,
    sectors: D.SECTORS_BY[k] || D.SECTORS_DEFAULT,
    faqs: [...(D.DISC_FAQ[k] ? [D.DISC_FAQ[k]] : []), ...(k === "fab" ? ["yard", "vendor", "quote"] : ["vendor", "certs", "quote"])].map((id) => D.FAQS[id]),
    hero: img("hero"),
    overview: img("overview"),
    stats: img("stats"),
    scopeImgs: numbered(IMGKEY[k], "img/", 4),
    gallery: numbered(IMGKEY[k], "gallery/", 9),
  };
});
export const svc = (k) => SVCS.find((s) => s.k === k);

// ------------------------------------------------------------------- icons
const I = (d, extra = "") => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
export const ICON = {
  arrow: I('<path d="M5 12h14M13 6l6 6-6 6"/>', ' data-flip'),
  down: I('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  cube: I('<path d="M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5L12 2.5z"/><path d="M12 12l8.5-4.75M12 12L3.5 7.25M12 12v9.5"/>'),
  check: I('<path d="M20 6L9 17l-5-5"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  menu: I('<path d="M3 7h18M3 12h18M3 17h18"/>'),
  phone: I('<path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z"/>'),
  mail: I('<rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="M3 7l9 6 9-6"/>'),
  pin: I('<path d="M12 21s7-6.1 7-11.5A7 7 0 005 9.5C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  globe: I('<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c3 3.2 3 15.8 0 19M12 2.5c-3 3.2-3 15.8 0 19"/>'),
  sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>'),
  moon: I('<path d="M20.5 14.5A8.5 8.5 0 019.5 3.5a8.5 8.5 0 1011 11z"/>'),
  doc: I('<path d="M14 2.5H6.5a2 2 0 00-2 2v15a2 2 0 002 2h11a2 2 0 002-2V8l-5.5-5.5z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h7"/>'),
  dl: I('<path d="M12 3v12M7 11l5 5 5-5M4 20.5h16"/>'),
  ext: I('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>'),
  wa: I('<path d="M3 21l1.5-4.6A8.6 8.6 0 1112 20.6a8.5 8.5 0 01-4.3-1.2L3 21z"/><path d="M9 9.3c.2 3 2.7 5.5 5.7 5.7"/>'),
  in: '<svg class="i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM3 9.75h4V21H3V9.75zm6.5 0h3.8v1.6h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-4.95c0-1.18-.02-2.7-1.65-2.7-1.65 0-1.9 1.29-1.9 2.62V21h-4V9.75z"/></svg>',
  fb: '<svg class="i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8.5V7c0-.8.7-1.5 1.5-1.5H17v-3h-2.5a4 4 0 00-4 4v2H8v3h2.5v10H14v-10h2.6l.4-3H14z"/></svg>',
  ig: I('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" fill="currentColor"/>'),
};
/** Discipline glyphs (24px line icons). */
export const GLYPH = Object.fromEntries(Object.entries(D.MEGA_ICONS).map(([k, d]) => [k, I(d)]));

// ------------------------------------------------------------ small pieces
/** A button. kind: solid | ghost | line | tour */
export const btn = (href, en, { kind = "solid", icon = ICON.arrow, ext = false, cls = "", attrs = "" } = {}) =>
  `<a class="btn btn-${kind} ${cls}" href="${ext ? href : u(href)}"${ext ? ' target="_blank" rel="noopener"' : ""} data-mag ${attrs}><span class="btn-l" ${x(en)}</span><span class="btn-i">${icon}</span></a>`;
/** The "View in 3D" button, straight to a floor of the tour. */
export const btn3d = (floor = "", en = "View in 3D", cls = "") =>
  `<a class="btn btn-tour ${cls}" href="${tour(floor)}" target="_blank" rel="noopener" data-mag data-cursor="3D"><span class="btn-i cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="btn-l" ${x(en)}</span></a>`;
/** Section header row: number, label and a drawing-style sheet code. */
export const rule = (no, en, code = "") =>
  `<div class="rule" data-r><span class="rule-no">${no}</span><span class="rule-t" ${x(en)}</span><span class="rule-line"></span><span class="rule-code">${esc(code)}</span></div>`;
/** Address of a 3D model, with a content hash so browsers can keep it. */
export const model3d = (name) => `/models/${name}.glb?v=${S.assets.models?.[name] || "0"}`;
/** Rendered equipment on a clear background. As a turntable it turns and opens under the pointer. */
export const turn = (s, cls = "") =>
  `<span class="tt ${cls}" data-tt="/assets/turn/${s.k}.webp" aria-hidden="true"><img src="/assets/turn/${s.k}-0.webp" alt="" width="560" height="460" loading="lazy" decoding="async"><i></i></span>`;

/** Small line drawings for the "why" tiles; they draw themselves when the tile arrives. */
const W = (d) => `<svg class="wi" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const WHY_ICON = {
  "Certified & Approved": W('<path pathLength="1" d="M24 5l5 4 6.500-.5 1 6.500 5 4-3 5.500 1 6.500-6.500 1.500-3.500 5.500-5.500-3-5.500 3-3.500-5.500-6.500-1.500 1-6.500-3-5.500 5-4 1-6.500 6.500.5z"/><path pathLength="1" d="M17 22.500l5 5 9.500-10"/>'),
  "HSE & Quality": W('<path pathLength="1" d="M7 31a17 17 0 0134 0"/><path pathLength="1" d="M4 31h40v4a3 3 0 01-3 3H7a3 3 0 01-3-3z"/><path pathLength="1" d="M19 15v9M29 15v9M19 14.500a5 5 0 0110 0"/>'),
  "Vision 2030 Aligned": W('<path pathLength="1" d="M5 36h38M9 41h30"/><path pathLength="1" d="M14 36a10 10 0 0120 0"/><path pathLength="1" d="M24 20V9M12.500 24.500L6 18M35.500 24.500L42 18M24 9l-3.500 3.500M24 9l3.500 3.500"/>'),
  "Single-Source Delivery": W('<circle pathLength="1" cx="24" cy="24" r="6"/><path pathLength="1" d="M24 18V8M24 30v10M18.300 21.500L9 17M29.700 21.500L39 17M18.300 26.500L9 31M29.700 26.500L39 31"/><path pathLength="1" d="M21 8h6M21 40h6M7 14.500v5M41 14.500v5M7 28.500v5M41 28.500v5"/>'),
  "Global Technology": W('<circle pathLength="1" cx="24" cy="24" r="17"/><path pathLength="1" d="M7 24h34M24 7c7 5 7 29 0 34M24 7c-7 5-7 29 0 34M10 14.500h28M10 33.500h28"/>'),
  "Own Fabrication": W('<path pathLength="1" d="M8 10h32v5H27v18h13v5H8v-5h13V15H8z"/><path pathLength="1" d="M33 20l3 3M38 19v4M34 26h4"/>'),
  "In-Kingdom AMC Support": W('<rect pathLength="1" x="7" y="10" width="34" height="31" rx="3"/><path pathLength="1" d="M7 19h34M16 6v8M32 6v8"/><path pathLength="1" d="M17 30l5 5 9-10"/>'),
  "Global Technology, Delivered Locally": W('<circle pathLength="1" cx="20" cy="22" r="14"/><path pathLength="1" d="M6 22h28M20 8c6 4 6 24 0 28M20 8c-6 4-6 24 0 28"/><path pathLength="1" d="M36 43s6-5.500 6-10a6 6 0 00-12 0c0 4.500 6 10 6 10zM36 34.500v-.1"/>'),
  "Multiple International Partners": W('<circle pathLength="1" cx="24" cy="24" r="5"/><circle pathLength="1" cx="9" cy="12" r="4"/><circle pathLength="1" cx="39" cy="12" r="4"/><circle pathLength="1" cx="9" cy="37" r="4"/><circle pathLength="1" cx="39" cy="37" r="4"/><path pathLength="1" d="M12.200 14.500l8 6M35.800 14.500l-8 6M12.200 34.500l8-7M35.800 34.500l-8-7"/>'),
  "One Accountable Partner": W('<circle pathLength="1" cx="24" cy="15" r="8"/><path pathLength="1" d="M8 42c0-9 7-15 16-15s16 6 16 15"/><path pathLength="1" d="M18.500 35l4 4 7.500-8"/>'),
  "Backed by Conventional O&M": W('<circle pathLength="1" cx="24" cy="24" r="6"/><path pathLength="1" d="M24 6v6M24 36v6M6 24h6M36 24h6M11.300 11.300l4.200 4.200M32.500 32.500l4.200 4.200M36.700 11.300l-4.200 4.200M15.500 32.500l-4.200 4.200"/><circle pathLength="1" cx="24" cy="24" r="12"/>'),
};
/** Photo with crop marks. */
export const photo = (src, alt, { cls = "", w = 1040, h = 700, lazy = true, tilt = true } = {}) =>
  `<figure class="photo ${cls}"${tilt ? " data-tilt" : ""}><div class="photo-in"><img src="${src}" ${fs.existsSync(new URL("../public" + src.replace(".webp", "-sm.webp"), import.meta.url)) ? `srcset="${src.replace(".webp", "-sm.webp")} 560w, ${src} ${w}w" sizes="(max-width:800px) 92vw, 46vw"` : ""} alt="${alt}" width="${w}" height="${h}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}></div><i class="crop"></i></figure>`;

/** Where partners and offices sit on the globe. */
const GEO = { Spain: [40.4, -3.7], "United Kingdom": [51.5, -0.1], India: [19.1, 72.9], France: [48.9, 2.3], Denmark: [55.7, 12.6], Canada: [45.4, -75.7], Portugal: [38.7, -9.1], Germany: [50.1, 8.7], "United Arab Emirates": [25.2, 55.3] };
export const partnerPoints = () => {
  const seen = {};
  return D.PARTNERS.map((p) => {
    const [lat, lon] = GEO[p.en[1]] || [26.4, 50.1];
    const k = (seen[p.en[1]] = (seen[p.en[1]] || 0) + 1) - 1;
    return { lat: lat + k * 2.6, lon: lon + k * 2.2 };
  });
};
export const OFFICES = [
  { lat: 26.43, lon: 50.1 },
  { lat: 25.35, lon: 55.4 },
  { lat: 26.25, lon: 50.65 },
  { lat: 28.47, lon: 77.5 },
];

export const CREDS = [
  ["Saudi Aramco Vendor", "10112399"],
  ["Saudi Energy (SEC) Vendor", "2017011"],
  ["Ma'aden Supplier", "20233936"],
  ["ISO 9001 : 2015", "Quality"],
  ["ISO 14001 : 2015", "Environmental"],
  ["ISO 45001 : 2018", "Health & Safety"],
  ["CCC Certified", "Conformity"],
  ["LCGPA", "Local Content Certified"],
  ["D-U-N-S", "986470616"],
];

export const ctaBand = () => `
<section class="cta sheet sheet--ink" data-holo-bg>
  <div class="cta-grid" aria-hidden="true"></div>
  <div class="wrap cta-in">
    <p class="mono cta-k" data-r ${x("Request a Quote")}</p>
    <h2 class="cta-h" data-split ${x("Have a project? Let's engineer it together.")}</h2>
    <p class="lead cta-p" data-r ${x("Send us your scope, RFQ or prequalification request - our Business Development team responds promptly.")}</p>
    <div class="btns" data-r>
      ${btn("/contact", "Request a Quote", { kind: "light" })}
      ${btn3d("", "Walk the 3D tour")}
      <a class="cta-tel" href="tel:+966138311137">${ICON.phone}<span dir="ltr">${PHONE}</span></a>
    </div>
  </div>
  ${skyline()}
</section>`;
