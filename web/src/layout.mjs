// Page shell: <head>, header with the services panel, footer, floating controls.
import { S, SITE, GA, WA, PHONE, SVCS, D, ICON, GLYPH, esc, x, a, u, tr, tour, isAr, btn } from "./lib.mjs";
const SEARCH = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></svg>';

const NAV = [
  ["/partners", "Partners"],
  ["/branches", "Branches"],
  ["/careers", "Careers"],
  ["/downloads", "Documents"],
  ["/insights/", "Insights"],
  ["/contact", "Contact"],
];
const LANGS = [
  ["en", "English"],
  ["ar", "العربية"],
  ["pt", "Português"],
  ["de", "Deutsch"],
  ["fr", "Français"],
  ["es", "Español"],
];

/** A nav label that rolls over like the face of a bar. */
const roll = (en) => `<span class="roll"><span class="roll-f" ${x(en)}</span><span class="roll-b" aria-hidden="true" ${x(en)}</span></span>`;

const megaHTML = () => `
<div class="mega" id="mega">
  <div class="mega-in">
    ${D.CATS.map(
      (c) => `<div class="mega-col">
      <p class="mono mega-k" ${x(c.en, c.ar)}</p>
      <ul>${SVCS.filter((s) => s.cat === c)
        .map(
          (s) => `<li><a class="mega-a" href="${u(s.url)}" style="--ac:${s.color}" data-prev="${s.k}"><span class="mega-no mono">${s.no}</span><span class="mega-g">${GLYPH[s.k]}</span><span class="mega-t"><b ${x(s.en.name, s.ar.name)}</b><small ${x(s.en.tag, s.ar.tag)}</small></span></a></li>`,
        )
        .join("")}</ul>
    </div>`,
    ).join("")}
    <div class="mega-side">
      <div class="mega-prev" aria-hidden="true">${SVCS.map((s) => `<img data-k="${s.k}" data-src="/assets/turn/${s.k}-0.webp" alt="" width="560" height="460">`).join("")}</div>
      <p class="mega-p" ${x("Every discipline has its own floor in our 3D building. Take the lift and see the work.")}</p>
      <a class="btn btn-tour" href="${tour()}" target="_blank" rel="noopener"><span class="btn-i cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="btn-l" ${x("Enter the 3D tour")}</span></a>
      <a class="mega-all" href="${u("/services/")}"><span ${x("All services")}</span>${ICON.arrow}</a>
    </div>
  </div>
</div>`;

const headerHTML = (url) => `
<header class="hdr" id="hdr">
  <div class="hdr-in">
    <a class="logo" href="${u("/")}" aria-label="FAST O&amp;M - ${a("Home")}"><img src="/assets/brand/fast-om-logo.png" alt="FAST O&amp;M" width="160" height="45"></a>
    <nav class="nav" aria-label="${a("Main navigation")}">
      <ul>
        <li class="has-mega"><a class="nl" href="${u("/services/")}" aria-haspopup="true" aria-controls="mega">${roll("Services")}<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.500-3.500" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></a>${megaHTML()}</li>
        ${NAV.map(([h, en]) => `<li><a class="nl" href="${u(h)}">${roll(en)}</a></li>`).join("")}
      </ul>
    </nav>
    <div class="hdr-r">
      <a class="tourpill" href="${tour()}" target="_blank" rel="noopener" data-cursor="3D"><span class="cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span ${x("3D Tour")}</span></a>
      <button class="hbtn search-b" type="button" aria-label="${a("Search")}" aria-haspopup="dialog">${SEARCH}<kbd class="mono">Ctrl K</kbd></button>
      <div class="langw">
        <button class="hbtn lang-b" type="button" aria-haspopup="true" aria-expanded="false" aria-label="${a("Language")}">${ICON.globe}<span class="lang-c mono">${S.lang.toUpperCase()}</span></button>
        <div class="lang-m" role="menu">${LANGS.map(([c, n]) =>
          c === "en" || c === "ar"
            ? `<a role="menuitem" class="lang-o${c === S.lang ? " on" : ""}" href="${c === "ar" ? "/ar" + (url === "/" ? "/" : url) : url}" data-setlang="${c}" lang="${c}">${n}</a>`
            : `<button role="menuitem" type="button" class="lang-o" data-lang="${c}" lang="${c}">${n}</button>`,
        ).join("")}</div>
      </div>
      <button class="hbtn theme-b" type="button" aria-pressed="false" aria-label="${a("Dark mode")}">${ICON.moon}${ICON.sun}</button>
      <a class="btn btn-solid hdr-cta" href="${u("/contact")}"><span class="btn-l" ${x("Request a Quote")}</span><span class="btn-i">${ICON.arrow}</span></a>
      <button class="hbtn burger" type="button" aria-expanded="false" aria-controls="drawer" aria-label="${a("Menu")}"><span></span><span></span></button>
    </div>
  </div>
</header>
<div class="drawer" id="drawer" aria-hidden="true">
  <div class="drawer-in">
    <p class="mono drawer-k" ${x("Services")}</p>
    <ul class="drawer-svc">${SVCS.map((s) => `<li><a href="${u(s.url)}" style="--ac:${s.color}"><span class="mono">${s.no}</span><b ${x(s.en.name, s.ar.name)}</b></a></li>`).join("")}</ul>
    <ul class="drawer-nav">
      <li><a href="${u("/services/")}" ${x("All services")}</a></li>
      ${NAV.map(([h, en]) => `<li><a href="${u(h)}" ${x(en)}</a></li>`).join("")}
    </ul>
    <div class="drawer-f">
      <a class="btn btn-tour" href="${tour()}" target="_blank" rel="noopener"><span class="btn-i cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="btn-l" ${x("Enter the 3D tour")}</span></a>
      <a class="btn btn-light" href="${u("/contact")}"><span class="btn-l" ${x("Request a Quote")}</span><span class="btn-i">${ICON.arrow}</span></a>
    </div>
  </div>
</div>`;

const footerHTML = () => `
<footer class="ftr">
  <div class="wrap">
    <div class="ftr-top">
      <div class="ftr-brand">
        <img src="/assets/brand/fast-om-logo.png" alt="FAST O&amp;M" width="180" height="50" loading="lazy">
        <p ${x("A diversified Saudi group - engineering & O&M, trading and recruitment. FAST O&M delivers integrated multi-discipline engineering for the Kingdom's industrial sectors, headquartered in Dammam.")}</p>
        <div class="soc">
          <a href="https://www.linkedin.com/company/fast-operations-and-maintenance/" target="_blank" rel="noopener" aria-label="LinkedIn">${ICON.in}</a>
          <a href="https://www.facebook.com/fastoandm/" target="_blank" rel="noopener" aria-label="Facebook">${ICON.fb}</a>
          <a href="https://www.instagram.com/fast_oandm/" target="_blank" rel="noopener" aria-label="Instagram">${ICON.ig}</a>
          <a href="mailto:info@fast-arabia.com" aria-label="Email">${ICON.mail}</a>
          <a href="tel:+966138311137" aria-label="${a("Telephone")}">${ICON.phone}</a>
        </div>
      </div>
      <nav class="ftr-col" aria-label="${a("Services")}">
        <h3 class="mono" ${x("Services")}</h3>
        <ul>${SVCS.map((s) => `<li><a href="${u(s.url)}" ${x(s.en.name, s.ar.name)}</a></li>`).join("")}</ul>
      </nav>
      <nav class="ftr-col" aria-label="${a("Company")}">
        <h3 class="mono" ${x("Company")}</h3>
        <ul>
          <li><a href="${u("/")}" ${x("About FAST O&M")}</a></li>
          <li><a href="${u("/services/")}" ${x("Industrial Services")}</a></li>
          <li><a href="${u("/partners")}" ${x("Partners")}</a></li>
          <li><a href="${u("/insights/")}" ${x("Insights")}</a></li>
          <li><a href="${u("/downloads")}" ${x("Certifications & Documents")}</a></li>
          <li><a href="${u("/careers")}" ${x("Careers in KSA")}</a></li>
          <li><a href="${u("/branches")}" ${x("Branches")}</a></li>
        </ul>
      </nav>
      <nav class="ftr-col" aria-label="${a("Group")}">
        <h3 class="mono" ${x("Group")}</h3>
        <ul>
          <li><a href="${u("/")}" ${x("FAST O&M")}</a></li>
          <li><a href="/fast-trading/" ${x("FAST Trading Est.")}</a></li>
          <li><a href="/fast-link/" ${x("FAST Link (UAE)")}</a></li>
          <li><a href="https://fast-immigration.com/" target="_blank" rel="noopener" ${x("FAST Immigration")}</a></li>
          <li><a class="ftr-3d" href="${tour()}" target="_blank" rel="noopener" ${x("FAST Tower in 3D")}</a></li>
        </ul>
      </nav>
      <div class="ftr-col">
        <h3 class="mono" ${x("Contact")}</h3>
        <ul class="ftr-contact">
          <li><a href="tel:+966138311137" dir="ltr">${PHONE}</a></li>
          <li><a href="mailto:info@fast-arabia.com">info@fast-arabia.com</a></li>
          <li><a href="mailto:sales2@fast-arabia.com">sales2@fast-arabia.com</a></li>
          <li ${x("Office 308, 3rd Floor, Balhamer Business Gate, Ash Shati Ash Sharqi, Dammam 32414, KSA")}</li>
        </ul>
      </div>
    </div>
    <div class="ftr-word" aria-hidden="true"><i>F</i><i>A</i><i>S</i><i>T</i><i>&nbsp;</i><i class="o">O</i><i class="o">&amp;</i><i class="o">M</i></div>
    <div class="ftr-bot">
      <span ${x("© 2026 FAST Operations & Maintenance Company - part of FAST Group of Companies. All rights reserved.")}</span>
      <span class="mono" dir="ltr">CR 2050113965 · DAMMAM · KSA</span>
    </div>
  </div>
</footer>`;

/** Search dialog and the enquiry list; both are filled by script. */
const overlays = () => `
<dialog class="cmdk" id="cmdk" aria-label="${a("Search")}">
  <div class="cmdk-in">
    <label class="cmdk-f">${SEARCH}<input type="search" id="cmdkQ" autocomplete="off" spellcheck="false" placeholder="${a("Search services, documents, articles")}"><kbd class="mono">Esc</kbd></label>
    <div class="cmdk-r" id="cmdkR" role="listbox" data-none="${a("Nothing found. Try a shorter word, or ask us directly.")}"></div>
  </div>
</dialog>
<aside class="rfq" id="rfq" aria-label="${a("My enquiry")}" hidden>
  <div class="rfq-l"><p class="mono" ${x("My enquiry")}</p><ul data-remove="${a("Remove")}"></ul><button type="button" class="rfq-x" ${x("Clear")}</button></div>
  <div class="rfq-b"><button type="button" class="rfq-n" aria-expanded="false"><b>0</b><span ${x("My enquiry")}</span></button><a class="rfq-go" href="${u("/contact")}?type=rfq#form"><span ${x("Request a Quote")}</span>${ICON.arrow}</a></div>
</aside>`;

const GRID = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>';
/** Bar within thumb reach on phones and small tablets; it takes the place of the floating buttons there. */
const dock = (floor, url) => `
<nav class="dock" aria-label="${a("Quick links")}">
  <a href="${u("/services/")}"${url.startsWith("/services") ? ' aria-current="true"' : ""}>${GRID}<span ${x("Services")}</span></a>
  <a href="${WA}" target="_blank" rel="noopener">${ICON.wa}<span ${x("WhatsApp")}</span></a>
  <a class="dock-3d" href="${tour(floor)}" target="_blank" rel="noopener"><b><span class="cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span></b><span ${x("3D Tour")}</span></a>
  <a href="tel:+966138311137">${ICON.phone}<span ${x("Call")}</span></a>
  <a href="${u("/contact")}"${url === "/contact" ? ' aria-current="true"' : ""}>${ICON.doc}<span ${x("Quote")}</span></a>
</nav>`;

const floats = (floor) => `
<div class="prog" aria-hidden="true"><i></i></div>
<a class="fab fab-3d" href="${tour(floor)}" target="_blank" rel="noopener" aria-label="${a("View in 3D")}"><span class="cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><b ${x("View in 3D")}</b></a>
<a class="fab fab-wa" href="${WA}" target="_blank" rel="noopener" aria-label="${a("Chat on WhatsApp")}">${ICON.wa}</a>
<button class="fab fab-top" type="button" aria-label="${a("Back to top")}">${ICON.down}</button>
<div class="cur" aria-hidden="true"><i class="cur-d"></i><i class="cur-r"><b class="mono"></b></i></div>
<div class="pt" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><b><img src="/assets/brand/fast-om-logo.png" alt="" width="160" height="45"></b></div>`;

// With native view transitions the browser animates between pages by itself; the shutter is for the others.
const BOOT = `window.FAST_VT='onpagereveal' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches;(function(){var d=document.documentElement;d.classList.add('js');try{if(localStorage.getItem('fast-theme')==='dark')d.setAttribute('data-theme','dark');window.FAST_VTD=Promise.resolve();if(window.FAST_VT){d.classList.add('vt');addEventListener('pagereveal',function(e){var v=e.viewTransition;if(!v)return;d.classList.add('vt-run','vt-in');window.FAST_VTD=v.finished.catch(function(){}).then(function(){d.classList.remove('vt-run')})})}if(!window.FAST_VT&&sessionStorage.getItem('fast-pt')==='1'){d.classList.add('pt-in');sessionStorage.removeItem('fast-pt')}}catch(e){}setTimeout(function(){if(!window.__fastReady)d.classList.add('no-anim')},3500)})();`;
const GTAG = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA}');`;

/**
 * A full HTML document.
 * o: { url, title, desc, body, cls, accent, floor, ld: [], og, preload, type }
 */
export function shell(o) {
  const ar = isAr();
  const canon = SITE + (ar ? "/ar" : "") + (o.url === "/" ? "/" : o.url);
  const altEn = SITE + (o.url === "/" ? "/" : o.url);
  const altAr = SITE + "/ar" + (o.url === "/" ? "/" : o.url);
  const og = SITE + (o.og || "/assets/og-image.png");
  const title = esc(o.title), desc = esc(o.desc);
  return `<!doctype html>
<html lang="${S.lang}" dir="${ar ? "rtl" : "ltr"}"${o.accent ? ` style="--ac:${o.accent}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
${o.keywords ? `<meta name="keywords" content="${esc(o.keywords)}">\n` : ""}${o.noindex ? '<meta name="robots" content="noindex">\n' : ""}<link rel="canonical" href="${canon}">
<link rel="alternate" hreflang="en" href="${altEn}">
<link rel="alternate" hreflang="ar" href="${altAr}">
<link rel="alternate" hreflang="x-default" href="${altEn}">
<meta property="og:type" content="${o.type || "website"}">
<meta property="og:site_name" content="FAST O&amp;M">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="${og}">
<meta property="og:locale" content="${ar ? "ar_SA" : "en_US"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#fbfaf6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#050b16" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<script>${BOOT}</script>
${(S.assets.fonts || []).map((f) => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`).join("\n")}
${o.preload ? `<link rel="preload" as="image" href="${o.preload}" fetchpriority="high">\n` : ""}${o.model ? `<link rel="preload" as="fetch" href="${o.model}" crossorigin>\n` : ""}<link rel="stylesheet" href="${S.assets.css}">
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script>
<script>${GTAG}</script>
<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/assets/*"}},{"not":{"href_matches":"/fast-trading/*"}},{"not":{"href_matches":"/fast-link/*"}}]},"eagerness":"moderate"}]}</script>
${(o.ld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join("\n")}
</head>
<body class="${o.cls || ""}" data-page="${o.page || ""}">
<a class="skip" href="#main" ${x("Skip to content")}</a>
${headerHTML(o.url)}
<main id="main">
${o.body}
</main>
${footerHTML()}
${overlays()}
${floats(o.floor || "")}
${dock(o.floor || "", o.url)}
<script type="module" src="${S.assets.js}"></script>
</body>
</html>
`;
}

/** Breadcrumb trail + JSON-LD for it. */
export const crumbs = (items) => ({
  html: `<nav class="crumbs mono" aria-label="${a("Breadcrumb")}">${items.map(([en, href], i) => (href && i < items.length - 1 ? `<a href="${u(href)}" ${x(en)}</a><i>/</i>` : `<span ${x(en)}</span>`)).join("")}</nav>`,
  ld: {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([en, href], i) => ({ "@type": "ListItem", position: i + 1, name: tr(en), ...(href ? { item: SITE + (isAr() ? "/ar" : "") + href } : {}) })),
  },
});

/**
 * Hero used by every inner page.
 * o: { crumb: [[en, href]], kicker, title, lead, actions (html), media (html), cls, code }
 */
/**
 * Live 3D cover for a page: spread into the options of hero(). `words` are the names of the things in the
 * picture, as [English, Arabic] or English alone; they sit in the page so that every language reaches them.
 */
export const cover3d = (kind, words, data = {}) => ({
  cls: "hero--cover",
  media: `<div class="cv"><canvas class="holo" data-holo="cover" data-cover="${kind}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("")} aria-hidden="true"></canvas><ul class="cv-names" hidden>${words.map((w) => (w.raw ? `<li>${esc(w.raw)}</li>` : `<li ${x(...[w].flat())}</li>`)).join("")}</ul></div>`,
});

export const hero = (o) => `
<section class="hero hero--page ${o.cls || ""}">
  <div class="hero-bg" aria-hidden="true">${o.bg ? `<img src="${o.bg}" alt="" fetchpriority="high">` : ""}<div class="hero-grid"></div></div>
  ${o.media || ""}
  <div class="wrap hero-in">
    ${o.crumbHtml || ""}
    <p class="kicker" data-r><i></i><span ${x(o.kicker)}</span></p>
    <h1 class="display" data-split ${x(o.title)}</h1>
    <p class="lead" data-r ${x(o.lead)}</p>
    <div class="btns" data-r>${o.actions || ""}</div>
  </div>
  <div class="hero-foot wrap mono" aria-hidden="true"><span>${esc(o.code || "FAST-OM")}</span><span ${x("Saudi Aramco Approved Vendor · 10112399")}</span><span class="hero-scroll"><i></i><span ${x("Scroll")}</span></span></div>
</section>`;

export { btn };
