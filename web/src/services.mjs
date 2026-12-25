// Services hub and the nine discipline pages.
import fs from "node:fs";
import { S, SITE, D, SVCS, PARTS, ICON, GLYPH, WHY_ICON, esc, clean, x, a, u, tr, pair, tour, isAr, btn, btn3d, rule, photo, turn, model3d, ctaBand } from "./lib.mjs";
import { shell, crumbs, hero } from "./layout.mjs";

const META = JSON.parse(fs.readFileSync(new URL("../content/meta.json", import.meta.url), "utf8"));
export const metaOf = (file) => (META[file] && META[file][S.lang]) || (META[file] && META[file].en) || { title: "", desc: "" };

const CERTS = ["ISO 9001:2015", "ISO 14001:2015", "ISO 45001:2018", "CCC", "Aramco 10112399", "Saudi Energy 2017011", "Ma'aden 20233936", "D-U-N-S 986470616", "Local Content Certified"];

/** A scope line that turns over like a bar; pressing it adds the line to the visitor's enquiry. */
const bar = (no, en, ar) => `<li class="bar3d" data-r><button type="button" class="bar-in" data-rfq="${esc(clean(en))}" aria-pressed="false" title="${a("Add to my enquiry")}"><span class="bar-f"><i class="mono">${no}</i><b ${x(en, ar)}</b><span class="bar-p">${ICON.plus}${ICON.check}</span></span><span class="bar-t" aria-hidden="true"><i class="mono">${no}</i><b ${x(en, ar)}</b><span class="bar-p">${ICON.plus}${ICON.check}</span></span></button></li>`;

const svcCard = (s) => `
<article class="scard" style="--ac:${s.color}" data-r data-tilt="5" data-svc="${s.k}">
  <a class="scard-a" href="${u(s.url)}" aria-label="${a(s.en.title, s.ar.title)}"></a>
  <div class="scard-top"><span class="scard-no mono">L${s.no}</span><span class="scard-g">${GLYPH[s.k]}</span></div>
  ${turn(s, "scard-tt")}
  <p class="scard-tag mono" ${x(s.en.tag, s.ar.tag)}</p>
  <h3 class="scard-t" ${x(s.en.title, s.ar.title)}</h3>
  <p class="scard-d" ${x(s.en.desc, s.ar.desc)}</p>
  <ul class="scard-l">${s.en.items.slice(0, 3).map((it, n) => `<li ${x(it, s.ar.items[n])}</li>`).join("")}</ul>
  <div class="scard-f">
    <span class="lnk"><span ${x("Explore the scope")}</span>${ICON.arrow}</span>
    <a class="lnk lnk-3d" href="${tour(s.floor)}" target="_blank" rel="noopener" data-cursor="3D"><span class="cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span ${x("View in 3D")}</span></a>
  </div>
</article>`;

function hubPage() {
  const m = metaOf("services.html");
  const c = crumbs([["Home", "/"], ["Services"]]);
  const body = `
${hero({
  crumbHtml: c.html,
  kicker: "Our Capabilities",
  title: "Our Capabilities",
  lead: "General contracting services and technology & digital solutions under one accountable partner - delivered across Saudi Arabia.",
  actions: btn("/contact", "Request a Quote", { kind: "light" }) + btn3d("", "Enter the 3D tour"),
  code: "FAST-OM / SERVICES",
  cls: "hero--hub",
  media: `<div class="ring3d" id="ring"><div class="ring-floor" aria-hidden="true"></div>${SVCS.map((s) => `<a class="ring-i" href="${u(s.url)}" data-svc="${s.k}" style="--ac:${s.color}" draggable="false"><span class="tt"><img src="/assets/turn/${s.k}-0.webp" alt="" width="560" height="460" draggable="false"></span><b><i class="mono">${s.no}</i><span ${x(s.en.name, s.ar.name)}</span></b></a>`).join("")}</div>`,
})}
<section class="sheet hub">
  <div class="wrap">
    ${rule("01", "Industrial Contracting Services", "FAST-OM / 09 DISCIPLINES")}
    <div class="hub-h">
      <h2 class="h2" data-split ${x("Five disciplines, fully in-house - plus four technology solutions")}</h2>
      <p class="lead" data-r ${x("We bring electrical, mechanical, civil, fabrication and fire protection capability together under one accountable partner - plus IT, industrial automation, 3D & digital and ERP solutions - backed by in-house engineering teams, an in-house fabrication yard, and international technology partners. Select a discipline to explore the scope we self-deliver.")}</p>
    </div>
    ${D.CATS.map(
      (cat, i) => `
    <div class="hub-cat"><span class="mono">${i ? "B" : "A"}</span><h3 class="h3" ${x(cat.en, cat.ar)}</h3><span class="hub-n mono">${String(cat.svcs.length).padStart(2, "0")}</span></div>
    <div class="scards">${SVCS.filter((s) => s.cat === cat).map(svcCard).join("")}</div>`,
    ).join("")}
    <div class="hub-f" data-r>${btn("/partners", "Technology partners behind our platform", { kind: "ghost" })}</div>
  </div>
</section>
${ctaBand()}`;
  return shell({ url: "/services/", page: "services", title: m.title, desc: m.desc, body, ld: [c.ld], og: "/assets/og-image.png" });
}

function servicePage(s) {
  const file = "services/" + s.slug + ".html";
  const m = metaOf(file);
  const tech = s.tech;
  const c = crumbs([["Home", "/"], ["Services", "/services/"], [pair(s.en.name, s.ar.name)]]);
  const nProj = s.projects.length;
  const scopeH2 = tech ? "Capabilities we deliver" : "Capabilities we self-deliver";
  const approach = tech ? D.APPROACH_TECH : D.APPROACH;
  const why = tech ? D.WHY_TECH : D.WHY_TILES;

  // ---- scope: grouped (with a photo per group) or one flat list
  let n = 0;
  const no = () => String(++n).padStart(2, "0");
  const scope = s.groups
    ? s.groups
        .map(
          (g, i) => `
      <div class="sgroup${i % 2 ? " sgroup--r" : ""}">
        <div class="sgroup-l">
          <h3 class="h3" data-r><span class="mono">${String.fromCharCode(65 + i)}</span><span ${x(g.en, g.ar)}</span></h3>
          <ul class="bars">${g.items.map(([en, ar]) => bar(no(), en, ar)).join("")}</ul>
        </div>
        ${s.scopeImgs[i] ? photo(s.scopeImgs[i], a(s.seo.altBase) + " - " + a(g.en, g.ar), { w: 820, h: 560, cls: "sgroup-p" }) : `<div class="sgroup-x" aria-hidden="true">${GLYPH[s.k]}</div>`}
      </div>`,
        )
        .join("")
    : `
      <div class="sgroup sgroup--flat">
        <ul class="bars bars--2">${s.en.items.map((en, i) => bar(no(), en, s.ar.items[i])).join("")}</ul>
        ${s.scopeImgs[0] ? photo(s.scopeImgs[0], a(s.seo.altBase), { w: 820, h: 560, cls: "sgroup-p" }) : ""}
      </div>`;

  // ---- projects (contracting) or delivery partners (technology)
  const table = (rows, note) => `
      <div class="ptable" data-r>
        <div class="ptable-h mono"><span>#</span><span ${x("Client")}</span><span ${x("Project")}</span></div>
        ${rows.map(([cl, en, ar], i) => `<div class="ptable-r"><span class="mono">${String(i + 1).padStart(2, "0")}</span><b>${esc(cl)}</b><span ${x(en, ar)}</span></div>`).join("")}
      </div>${note ? `<p class="note mono" ${x(note)}</p>` : ""}`;
  const projects = tech
    ? `
<section class="sheet sheet--alt" id="projects">
  <div class="wrap">
    ${rule("05", "Delivery Partners", `FAST-OM / ${s.k.toUpperCase()} / PARTNERS`)}
    <h2 class="h2" data-split ${x("Delivered with our international technology partners")}</h2>
    <div class="dps">${(s.partnerCards || [])
      .map(
        ([name, country, desc, url, , arCountry, arDesc, , , logo]) => `
      <a class="dp" href="${url}" target="_blank" rel="noopener" data-r data-tilt="5">
        <span class="dp-logo"><img src="${logo}" alt="${esc(name)}" loading="lazy" width="128" height="128"></span>
        <span class="dp-b"><b>${esc(name)}</b><small class="mono" ${x(country, arCountry)}</small><span ${x(desc, arDesc)}</span></span>
        <span class="dp-go">${ICON.ext}</span>
      </a>`,
      )
      .join("")}</div>
    ${s.techProjects ? `<h3 class="h3 mt" data-r ${x("Selected Projects")}</h3>${table(s.techProjects)}` : ""}
    <div class="btns mt" data-r>${btn("/partners", "All technology partners", { kind: "ghost" })}</div>
  </div>
</section>`
    : nProj
      ? `
<section class="sheet sheet--alt" id="projects">
  <div class="wrap">
    ${rule("05", "Selected Projects", `FAST-OM / ${s.k.toUpperCase()} / RECORD`)}
    <h2 class="h2" data-split ${x("Selected completed projects")}</h2>
    ${table(s.projects.map(([cl, p]) => [cl, p, D.PROJECT_AR[p]]), "Source: FAST Company Profile (October 2026) and project records.")}
  </div>
</section>`
      : "";

  const gallery = s.gallery.length
    ? `
<section class="sheet gal" id="gallery">
  <div class="wrap">
    ${rule("06", "Project Gallery", `FAST-OM / ${s.k.toUpperCase()} / SITE`)}
    <div class="gal-h"><h2 class="h2" data-split ${x("Real photography from FAST project sites")}</h2><p class="mono gal-hint" ${x("Drag to explore")}</p></div>
  </div>
  <div class="railw"><canvas class="rail-gl" aria-hidden="true"></canvas><div class="rail" tabindex="0" aria-label="${a("Project Gallery")}">${s.gallery.map((g, i) => `<a class="shot" href="${g}" data-lb="${g}" data-cursor="${isAr() ? "عرض" : "VIEW"}"><img src="${g}" srcset="${g.replace(".webp", "-sm.webp")} 400w, ${g} 760w" sizes="(max-width:800px) 70vw, 430px" alt="${a(s.seo.altBase)} - ${i + 1}" loading="lazy" decoding="async" width="400" height="300"><span class="mono">${String(i + 1).padStart(2, "0")}</span></a>`).join("")}</div></div>
  <dialog class="lb" id="lightbox"><button class="lb-x" type="button" aria-label="${a("Close")}">${ICON.close}</button><button class="lb-prev" type="button" aria-label="${a("Previous")}">${ICON.arrow}</button><img src="" alt=""><button class="lb-next" type="button" aria-label="${a("Next")}">${ICON.arrow}</button><span class="lb-n mono"></span></dialog>
</section>`
    : "";

  const related = SVCS.filter((o) => o.cat === s.cat && o !== s);
  const jump = [["#overview", "Overview"], ["#scope", "Scope"], ["#approach", "Approach"], ["#why", "Why FAST"], ...(projects ? [["#projects", tech ? "Partners" : "Projects"]] : []), ...(gallery ? [["#gallery", "Gallery"]] : []), ["#faq", "FAQ"]];

  const an = PARTS[s.k];
  const body = `
<div class="rig" data-key="${s.k}">
  <div class="rig-stage">
    <canvas class="amb" data-ambient="${s.ambient}" aria-hidden="true"></canvas>
    <img class="rig-poster" src="/assets/turn/${s.k}-0.webp" alt="" width="560" height="460" fetchpriority="high">
    <div class="lens-bg" aria-hidden="true"></div>
    <canvas class="holo" data-holo="model" data-model="${s.k}" data-src="${model3d("eq_" + s.k)}" aria-hidden="true"></canvas>
    <div class="lens" aria-hidden="true"><i></i><b class="mono" ${x("X-ray")}</b></div>
    <div class="balloons"><svg aria-hidden="true"></svg></div>
    <div class="rig-ctl" role="group" aria-label="${a("How to view the model")}">
      <div class="seg"><button type="button" data-mode="built" aria-pressed="false" ${x("Solid")}</button><button type="button" data-mode="xray" aria-pressed="true" ${x("X-ray")}</button><button type="button" data-mode="drawing" aria-pressed="false" ${x("Drawing")}</button></div>
      <button type="button" class="seg-o" data-open aria-pressed="false"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15h16v5H4zM4 9.500h16M7 4h10"/></svg><span ${x("Open up")}</span></button>
    </div>
    <p class="rig-hint mono"><i></i><span class="h-f" ${x("Drag to turn. Move over it to see inside.")}</span><span class="h-t" ${x("Drag to turn")}</span></p>
  </div>
  <div class="rig-c">
<section class="hero hero--page hero--svc">
  <div class="hero-bg" aria-hidden="true"><div class="hero-grid"></div></div>
  <div class="wrap hero-in">
    ${c.html}
    <p class="kicker" data-r><i></i><span ${x(s.cat.en, s.cat.ar)}</span></p>
    <h1 class="display${s.en.title.length > 30 ? " display--long" : ""}" data-split ${x(s.en.title, s.ar.title)}</h1>
    <p class="lead" data-r ${x(s.en.desc, s.ar.desc)}</p>
    <div class="btns" data-r>
      ${btn("/contact", "Request a Quote", { kind: "light" })}
      ${btn3d(s.floor, "View this floor in 3D")}
    </div>
  </div>
  <div class="hero-foot wrap mono" aria-hidden="true"><span>FAST-OM / L${s.no} · ${s.k.toUpperCase()}</span><span ${x("Saudi Aramco Approved Vendor · 10112399")}</span><span class="hero-scroll"><i></i><span ${x("Scroll")}</span></span></div>
</section>
<section class="anat" id="anatomy" style="--n:${an.parts.length}">
  <div class="anat-in"><div class="wrap"><div class="anat-p">
    <p class="mono anat-k"><i></i><span ${x("Take it apart")}</span></p>
    <h2 class="h2" ${x(an.title[0], an.title[1])}</h2>
    <p class="anat-d" ${x("Keep scrolling and it opens up. Drag to turn it, or point at a number.")}</p>
    <ol class="anat-l">${an.parts.map(([id, name, en, ar], i) => `<li data-part="${id}"><i class="mono">${i + 1}</i><div><b ${x(name[0], name[1])}</b><p ${x(en, ar)}</p></div></li>`).join("")}</ol>
  </div></div></div>
</section>
  </div>
</div>

<nav class="jump" aria-label="${a("On this page")}"><div class="wrap jump-in">
  <span class="jump-k mono"><i>${GLYPH[s.k]}</i><b ${x(s.en.name, s.ar.name)}</b></span>
  <div class="jump-l">${jump.map(([h, en]) => `<a href="${h}" ${x(en)}</a>`).join("")}</div>
  <a class="jump-3d" href="${tour(s.floor)}" target="_blank" rel="noopener"><span class="cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span ${x("View in 3D")}</span></a>
</div></nav>

<section class="sheet ov" id="overview">
  <div class="wrap">
    ${rule("01", "What We Do", `FAST-OM / ${s.k.toUpperCase()} / OVERVIEW`)}
    <div class="ov-g">
      <div class="ov-l">
        <h2 class="h2" data-split ${x(s.seo.h2En, s.seo.h2Ar)}</h2>
        <p class="big" data-r ${x(s.en.desc, s.ar.desc)}</p>
        <p data-r ${x(tech ? "Backed by FAST's local engineering teams and long-term support." : "Self-delivered by FAST's in-house engineering teams for industrial clients nationwide.")}</p>
        <div class="ov-sec" data-r>
          <p class="mono" ${x(tech ? "Where we deliver" : "Sectors we serve")}</p>
          <ul class="chips chips--ac">${s.sectors.map(([en, ar]) => `<li ${x(en, ar)}</li>`).join("")}</ul>
        </div>
      </div>
      <div class="ov-r">
        ${s.overview ? photo(s.overview, a(s.seo.altBase), { w: 1040, h: 700, lazy: false }) : ""}
        <a class="ov-3d" href="${tour(s.floor)}" target="_blank" rel="noopener" data-cursor="3D" data-r><span class="cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span><b ${x("See this discipline in the FAST Tower")}</b><small ${x("Walk the floor in 3D - equipment, photos and scope")}</small></span>${ICON.arrow}</a>
      </div>
    </div>
    <dl class="ministats" data-r>
      <div><dt class="num" data-count="9" data-suffix="+">9+</dt><dd ${x("Years of operation")}</dd></div>
      <div><dt class="num" data-count="${nProj >= 4 ? nProj : 50}" data-suffix="+">${nProj >= 4 ? nProj + "+" : "50+"}</dt><dd ${x(nProj >= 4 ? "Completed projects" : "Projects delivered company-wide")}</dd></div>
      <div><dt class="num" data-count="49">49</dt><dd ${x("Engineering professionals")}</dd></div>
      <div><dt class="num num-s">LCGPA</dt><dd ${x("Local Content Certified")}</dd></div>
    </dl>
  </div>
</section>

<section class="sheet sheet--alt scope" id="scope" data-rfq-svc="${esc(clean(s.en.name))}">
  <div class="wrap">
    ${rule("02", "Scope of Work", `FAST-OM / ${s.k.toUpperCase()} / SCOPE`)}
    <h2 class="h2" data-split ${x(scopeH2)}</h2>
    <p class="lead scope-tip" data-r ${x("Tap what you need and send it as one enquiry.")}</p>
    ${scope}
  </div>
</section>

<section class="sheet sheet--ink appr" id="approach">
  <div class="wrap">
    ${rule("03", "Our Approach", `FAST-OM / ${s.k.toUpperCase()} / METHOD`)}
    <h2 class="h2" data-split ${x("How we deliver")}</h2>
    <ol class="steps">${approach.map(([en, ar, den, dar], i) => `<li data-r><span class="step-n mono">0${i + 1}</span><h3 ${x(en, ar)}</h3><p ${x(den, dar)}</p></li>`).join("")}</ol>
  </div>
</section>

<section class="sheet why2" id="why">
  <div class="wrap">
    ${rule("04", "Why FAST", `FAST-OM / ${s.k.toUpperCase()} / PROOF`)}
    <h2 class="h2" data-split ${x("Why FAST for " + s.en.name)}</h2>
    <div class="tiles tiles--4">${why.map(([en, ar, den, dar], i) => `<article class="tile" data-r data-tilt><span class="tile-i">${WHY_ICON[en] || ""}</span><span class="tile-n mono">0${i + 1}</span><h3 ${x(en, ar)}</h3><p ${x(den, dar)}</p></article>`).join("")}</div>
  </div>
</section>
${projects}
${gallery}
<section class="sheet sheet--alt faq" id="faq">
  <div class="wrap faq-g">
    <div class="faq-l">
      ${rule("07", "FAQ", `FAST-OM / ${s.k.toUpperCase()} / Q&A`)}
      <h2 class="h2" data-split ${x("Frequently asked questions")}</h2>
      <ul class="certs" data-r>${CERTS.map((ct) => `<li class="mono" ${x(ct)}</li>`).join("")}</ul>
      <a class="lnk" href="${u("/downloads")}" data-r><span ${x("Download certificates & company profile")}</span>${ICON.arrow}</a>
    </div>
    <div class="faq-r">${s.faqs.map((f, i) => `<details class="qa" data-r${i === 0 ? " open" : ""}><summary><span ${x(f.qEn, f.qAr)}</span><i>${ICON.plus}</i></summary><div class="qa-a"><p ${x(f.aEn, f.aAr)}</p></div></details>`).join("")}</div>
  </div>
</section>

<section class="sheet rel">
  <div class="wrap">
    ${rule("08", "Related Services", "FAST-OM / SEE ALSO")}
    <h2 class="h2" data-split ${x("Related industrial services in Saudi Arabia")}</h2>
    <div class="rels">${related.map((o) => `<a class="relc" href="${u(o.url)}" style="--ac:${o.color}" data-r data-tilt="6" data-svc="${o.k}"><span class="relc-g">${GLYPH[o.k]}</span>${turn(o, "relc-tt")}<span class="mono">L${o.no}</span><b ${x(o.en.title, o.ar.title)}</b><small ${x(o.en.tag, o.ar.tag)}</small><i>${ICON.arrow}</i></a>`).join("")}
      <a class="relc relc--all" href="${u("/services/")}" data-r><span class="mono">09</span><b ${x("All industrial services - Saudi Arabia")}</b><i>${ICON.arrow}</i></a>
    </div>
  </div>
</section>
${ctaBand()}`;

  const ld = [
    c.ld,
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: tr(s.en.title),
      serviceType: s.en.title,
      description: clean(s.seo.ldDesc),
      areaServed: { "@type": "Country", name: "Saudi Arabia" },
      provider: { "@type": "Organization", name: "FAST Operations and Maintenance Company", url: SITE + "/" },
      url: SITE + (isAr() ? "/ar" : "") + s.url,
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: s.faqs.map((f) => ({ "@type": "Question", name: tr(f.qEn), acceptedAnswer: { "@type": "Answer", text: tr(f.aEn) } })) },
  ];
  return shell({ url: s.url, page: "service", cls: "p-svc", accent: s.color, floor: s.floor, title: m.title || clean(s.seo.title), desc: m.desc || clean(s.seo.desc), keywords: m.keywords || s.seo.keywords, body, ld, og: s.hero || undefined, preload: `/assets/turn/${s.k}-0.webp`, model: model3d("eq_" + s.k) });
}

export const servicePages = [{ file: "services.html", url: "/services/", pri: 0.9, render: hubPage }, ...SVCS.map((s) => ({ file: "services/" + s.slug + ".html", url: s.url, pri: 0.8, render: () => servicePage(s) }))];
