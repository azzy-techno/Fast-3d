// Home page.
import { S, SITE, D, INSIGHTS, SVCS, ICON, GLYPH, CREDS, partnerPoints, model3d, WHY_ICON, esc, x, a, u, tr, tour, isAr, btn, btn3d, rule, photo, ctaBand } from "./lib.mjs";
import { FIG, CO } from "./art.mjs";
import { shell } from "./layout.mjs";

const EN_M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AR_M = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
export const fmtDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${(isAr() ? AR_M : EN_M)[m - 1]} ${y}`;
};
const hex = (v) => ({ "var(--c-fire)": "#FF5347", "var(--c-elec)": "#F5B83D", "var(--c-fab)": "#FF8A45", "var(--c-civil)": "#1EC8B5", "var(--c-mech)": "#3E9BF0", "var(--c-it)": "#7A8CFF" })[v] || "#19B5EA";
export const accentOf = hex;

/** Article card used on the home page, the hub and under each article. */
export const insCard = (art, i = 0) => {
  const c = { ...art.en, ...(art[S.lang] || {}) };
  return `<a class="ins" href="${u("/insights/" + art.slug)}" style="--ac:${hex(art.accent)}" data-r data-tilt>
  <span class="ins-img"><img src="${art.bg.replace(".webp", "-sm.webp")}" alt="" loading="lazy" decoding="async" width="900" height="600"></span>
  <span class="ins-meta mono"><b>${esc(art.cat[S.lang] || art.cat.en)}</b><span>${fmtDate(art.date)}</span></span>
  <span class="ins-t">${esc(c.title)}</span>
  <span class="ins-d">${esc(c.dek)}</span>
  <span class="ins-go mono"><span>${art.readMins} </span><span ${x("min read")}</span><i>${ICON.arrow}</i></span>
</a>`;
};

const floorRow = (s, i) => `
<article class="floor" data-floor="${i}" style="--ac:${s.color}">
  <div class="floor-lv mono"><span>L</span>${s.no}</div>
  <div class="floor-b">
    <p class="floor-tag mono"><i>${GLYPH[s.k]}</i><span ${x(s.en.tag, s.ar.tag)}</span></p>
    <h3 class="floor-t"><a href="${u(s.url)}" ${x(s.en.title, s.ar.title)}</a></h3>
    <p class="floor-d" ${x(s.en.desc, s.ar.desc)}</p>
    <ul class="chips">${s.en.items.slice(0, 3).map((it, n) => `<li ${x(it, s.ar.items[n])}</li>`).join("")}</ul>
    <div class="floor-a">
      <a class="lnk" href="${u(s.url)}"><span ${x("Explore the scope")}</span>${ICON.arrow}</a>
      <a class="lnk lnk-3d" href="${tour(s.floor)}" target="_blank" rel="noopener" data-cursor="3D"><span class="cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span ${x("View in 3D")}</span></a>
    </div>
  </div>
</article>`;

const WHY = [
  ["Certified & Approved", "ISO 9001, 14001, 45001 and CCC certified, and a registered vendor with Saudi Aramco and Saudi Energy (SEC) - prequalification made simple."],
  ["HSE & Quality", "Every project runs under documented permit-to-work, risk assessment, toolbox talks and ITP-driven inspection - aligned with KSA petrochemical site standards."],
  ["Vision 2030 Aligned", "LCGPA-certified Local Content and a Saudi-built workforce supporting national industrial growth and localisation."],
  ["Single-Source Delivery", "Five disciplines in-house remove interface risk and keep one partner accountable from design to commissioning."],
  ["Global Technology", "Thirteen international partners bring proven technology and specialist know-how to local projects."],
  ["Own Fabrication", "An in-house steel fabrication yard gives us full control over quality, cost and schedule."],
];
const LIVE = [
  ["ISO", "9001 : 2015", "Quality Mgmt", "Verified"],
  ["ISO", "14001 : 2015", "Environmental", "Verified"],
  ["ISO", "45001 : 2018", "Health & Safety", "Verified"],
  ["VC", "10112399", "Aramco Vendor", "Active"],
  ["VC", "2017011", "Saudi Energy Vendor", "Active"],
  ["VC", "20233936", "Ma'aden Supplier", "Active"],
  ["CCC", "CCC Certified", "Conformity", "Verified"],
  ["D&B", "986470616", "D-U-N-S Number", "Registered"],
  ["LC", "LCGPA", "Local Content", "Certified"],
];
const VENDOR = [
  ["10112399", "Saudi Aramco Vendor Code"],
  ["2017011", "Saudi Energy (SEC) Vendor Code"],
  ["20233936", "Ma'aden Supplier Number"],
  ["986470616", "D-U-N-S Number"],
  ["2050113965", "Commercial Registration"],
  ["55+", "Customers & approvals"],
];
const GROUP = [
  ["/", "Engineering & O&M", "FAST O&M", "Dammam, KSA · Est. 2017", "Integrated multi-discipline engineering and Operations & Maintenance - the group's engineering core.", "This website", false, "om"],
  ["/fast-trading/", "Trading", "FAST Trading Est.", "KSA · SFDA-certified", "Trading and distribution - medical equipment, transportation and general trading for public and private sectors.", "Visit website", true, "trade"],
  ["/fast-link/", "UAE Trading", "FAST Link Gen. Trading", "Sharjah, UAE · Est. 2023", "The group's UAE arm - sourcing, technical solutions and general trading aligned with FAST O&M's capability.", "Visit website", true, "sea"],
  ["https://fast-immigration.com/", "Recruitment", "FAST Immigration", "Manpower & mobilisation", "Recruitment and manpower services supporting skilled-trade mobilisation across the group's projects.", "Visit website", true, "people"],
];

export const marquee = (items, cls = "") => `<div class="marq ${cls}" aria-hidden="true"><div class="marq-t">${items}${items}</div></div>`;

export function homePage() {
  const logos = Array.from({ length: 29 }, (_, i) => `<span class="cl"><img src="/assets/logos/cl${String(i + 1).padStart(2, "0")}.jpg" alt="" loading="lazy" width="150" height="90"></span>`).join("");
  const body = `
<div class="run" id="run">
  <div class="stage">
    <canvas class="holo" data-holo="tower" data-src="${model3d("tower")}" data-colors="${SVCS.map((s) => s.color).join(",")}" aria-hidden="true"></canvas>
    <p class="stage-tag"><i>${ICON.pin}</i><b ${x("Balhamer Business Gate, Dammam")}</b><span class="tag-o" ${x("Our head office")}</span><span class="tag-p" ${x("Our head office. Point at a level to see a service.")}</span></p>
    <div class="stage-hud mono" aria-hidden="true"><span class="hud-l">BALHAMER BUSINESS GATE · DAMMAM</span><span class="hud-f"><b id="hudNo">00</b><i id="hudName">${esc(tr("Arrival"))}</i></span></div>
  </div>
  <div class="run-c">
  <section class="hero hero--home" id="home">
    <div class="hero-bg"><div class="hero-grid"></div><div class="hero-glow"></div></div>
    <div class="wrap hero-in">
      <p class="kicker" data-r><i></i><span ${x("FAST Group of Companies - Since 2017")}</span></p>
      <h1 class="display display--home"><span class="dl" data-split ${x("Engineering the Backbone")}</span> <span class="dl grad" data-split ${x("of Saudi Industry")}</span></h1>
      <p class="lead" data-r ${x("Integrated, multi-discipline industrial engineering and Operations & Maintenance - electrical, mechanical, civil, fabrication, fire protection and IT - delivered safely for the Kingdom's most demanding facilities.")}</p>
      <div class="btns" data-r>
        ${btn("#services", "Explore Capabilities", { kind: "light", icon: ICON.down })}
        ${btn3d("", "Enter the 3D tour")}
        <a class="lnk lnk-w" href="${u("/partners")}"><span ${x("Our Technology Partners")}</span>${ICON.arrow}</a>
      </div>
      <dl class="hstats" data-r>
        <div><dt class="num" data-count="9" data-suffix="+">9+</dt><dd ${x("Years of delivery")}</dd></div>
        <div><dt class="num" data-count="50" data-suffix="+">50+</dt><dd ${x("Projects completed")}</dd></div>
        <div><dt class="num" data-count="5">5</dt><dd ${x("Engineering disciplines")}</dd></div>
        <div><dt class="num num-s">LCGPA</dt><dd ${x("Local Content Certified")}</dd></div>
      </dl>
    </div>
    <div class="hero-foot wrap mono" aria-hidden="true"><span>FAST-OM / 00</span><span ${x("Saudi Aramco Approved Vendor · 10112399")}</span><span class="hero-scroll"><i></i><span ${x("Scroll")}</span></span></div>
  </section>

  <section class="dir" id="services">
    <div class="wrap">
      <div class="dir-head">
        ${rule("01", "Our Capabilities", "FAST-OM / DIRECTORY")}
        <h2 class="h2" data-split ${x("Five disciplines, fully in-house - plus four technology solutions")}</h2>
        <p class="lead" data-r ${x("From electrical contracting in Dammam to cooling tower retrofit and steel fabrication across Saudi Arabia - select a discipline to explore the scope we self-deliver.")}</p>
      </div>
      <div class="floors">
        <div class="deck">
        ${D.CATS.map((c) => `<p class="floors-cat mono" ${x(c.en, c.ar)}</p>${SVCS.map((s, i) => (s.cat === c ? floorRow(s, i) : "")).join("")}`).join("")}
        <div class="dir-end"><div class="dir-end-in">
          <p class="kicker"><i></i><span ${x("Our head office")}</span></p>
          <h3 class="h2" ${x("Balhamer Business Gate, Dammam")}</h3>
          <p class="lead" ${x("Office 308, 3rd Floor, Balhamer Business Gate, Ash Shati Ash Sharqi, Dammam 32414, KSA")}</p>
          <div class="dir-foot">${btn("/services/", "All industrial services - Saudi Arabia", { kind: "ghost" })}${btn3d("", "Enter the 3D tour")}</div>
        </div></div>
        </div>
      </div>
    </div>
  </section>
  </div>
</div>

${marquee(CREDS.map(([k, v]) => `<span class="tick"><b ${x(k)}</b><i dir="ltr" ${x(v)}</i></span>`).join(""), "marq--creds")}

<section class="sheet about" id="about">
  <div class="wrap">
    ${rule("02", "Who We Are", "FAST-OM / PROFILE")}
    <div class="about-g">
      <div class="about-l">
        <h2 class="h2" data-split ${x("One accountable partner, five disciplines")}</h2>
        <p class="big" data-r ${x("Established in 2017 and headquartered in Dammam, FAST Operations & Maintenance Company is a fast-growing industrial engineering and O&M contractor specialising in complex, multi-discipline project execution across Saudi Arabia's most critical sectors.")}</p>
        <p data-r ${x("We bring electrical, mechanical, civil, fabrication, fire protection and IT capability together under one accountable partner - backed by in-house engineering teams, an in-house fabrication yard, and international technology partners.")}</p>
        <p data-r ${x("Today FAST is actively pursuing joint ventures and international partnerships - building a technology platform that brings MES, EMS, SCADA, predictive maintenance and Industry 4.0 capability to the Kingdom's industrial base, while our conventional O&M, cooling tower retrofit and engineering services remain the backbone of everything we deliver.")}</p>
        <ul class="checks" data-r>
          <li>${ICON.check}<span ${x("Multi-discipline delivery - no interface gaps")}</span></li>
          <li>${ICON.check}<span ${x("In-house steel fabrication yard")}</span></li>
          <li>${ICON.check}<span ${x("ISO & CCC certified, HSE-led, Vision 2030 aligned")}</span></li>
          <li>${ICON.check}<span ${x("Open to joint ventures & technology partnerships")}</span></li>
        </ul>
        <div class="btns" data-r>${btn("/contact", "Talk to our team")}${btn3d("about", "Meet us in 3D")}</div>
      </div>
      <div class="about-r">
        ${photo("/assets/about-group.webp", a("FAST O&M head office at Balhamer Business Gate, Dammam"), { w: 1500, h: 1000, cls: "photo--tall" })}
        <p class="cap mono" ${x("Operations & maintenance for critical plant")}</p>
        <div class="v2030" data-r data-tilt>
          <img src="/assets/vision-2030.png" alt="${a("Saudi Vision 2030")}" width="150" height="100" loading="lazy">
          <div><h3 ${x("A visionary, Vision 2030-aligned partner")}</h3><p ${x("FAST is built to be dynamic and efficiency-driven - strong in predictive maintenance, IoT and digital-twin solutions for industrial assets, helping the Kingdom's plants run smarter, safer and leaner.")}</p></div>
        </div>
      </div>
    </div>
  </div>
</section>

${marquee(SVCS.map((s) => `<span class="bigw" style="--ac:${s.color}" ${x(s.en.name, s.ar.name)}</span>`).join(""), "marq--big")}

<section class="nums sheet sheet--ink">
  <div class="wrap">
    <dl class="nums-g">
      <div data-r>${FIG.years()}<dt class="num" data-count="9" data-suffix="+">9+</dt><dd ${x("Years of operation")}</dd></div>
      <div data-r>${FIG.blocks()}<dt class="num" data-count="50" data-suffix="+">50+</dt><dd ${x("Projects delivered")}</dd></div>
      <div data-r>${FIG.people()}<dt class="num" data-count="49">49</dt><dd ${x("Engineering professionals")}</dd></div>
      <div data-r>${FIG.nodes()}<dt class="num" data-count="13">13</dt><dd ${x("Global tech partners")}</dd></div>
      <div data-r>${FIG.seal()}<dt class="num num-s">LCGPA</dt><dd ${x("Local Content Certified")}</dd></div>
      <div data-r>${FIG.yard()}<dt class="num num-s" ${x("In-House")}</dt><dd ${x("Fabrication Yard")}</dd></div>
    </dl>
  </div>
</section>

<section class="sheet vm" id="vision-mission">
  <div class="wrap">
    ${rule("03", "Vision & Mission", "FAST-OM / INTENT")}
    <div class="vm-g">
      <article class="vm-c"><div class="vm-h" data-r><span class="vm-n mono">A</span><h2 class="h3" ${x("Our Vision")}</h2></div><p class="vm-t"><span ${x("To be a leading Saudi-based provider of integrated engineering and O&M solutions - recognised for operational excellence, strategic global collaborations, and the seamless integration of advanced technologies that enhance industrial reliability, efficiency and sustainability.")}</span></p></article>
      <article class="vm-c"><div class="vm-h" data-r><span class="vm-n mono">B</span><h2 class="h3" ${x("Our Mission")}</h2></div><p class="vm-t"><span ${x("To deliver high-performance, end-to-end engineering and operational solutions that support critical infrastructure and industrial assets throughout their lifecycle - upholding the highest standards of quality, safety and regulatory compliance, and building long-term partnerships founded on trust and measurable results.")}</span></p></article>
    </div>
  </div>
</section>

<section class="sheet sheet--alt why" id="why">
  <div class="wrap">
    ${rule("04", "Why FAST O&M", "FAST-OM / PROOF")}
    <div class="why-h">
      <h2 class="h2" data-split ${x("Credentials that clear procurement")}</h2>
      <p class="lead" data-r ${x("Industrial buyers prequalify before they buy. Here is the proof layer that makes that easy.")}</p>
    </div>
    <div class="why-g">
      <div class="tiles" data-swipe>${WHY.map(([t, d], i) => `<article class="tile" data-r data-tilt><span class="tile-i">${WHY_ICON[t] || ""}</span><span class="tile-n mono">0${i + 1}</span><h3 ${x(t)}</h3><p ${x(d)}</p></article>`).join("")}</div>
      <aside class="live" data-r>
        <div class="live-h"><h3 ${x("Live Credentials & Certifications")}</h3><p ${x("The documents procurement teams ask for - surfaced, current and verifiable.")}</p></div>
        <ul class="live-l" data-swipe>${LIVE.map(([k, v, l, st]) => `<li><span class="live-k mono">${esc(k)}</span><span class="live-v" dir="ltr">${esc(v)}</span><span class="live-n" ${x(l)}</span><span class="live-s mono"><i></i><span ${x(st)}</span></span></li>`).join("")}</ul>
        <a class="lnk" href="${u("/downloads")}"><span ${x("Download certificates & company profile")}</span>${ICON.arrow}</a>
      </aside>
    </div>
  </div>
</section>

<section class="sheet cust" id="customers">
  <div class="wrap">
    ${rule("05", "Our Customers", "FAST-OM / APPROVALS")}
    <div class="cust-h">
      <h2 class="h2" data-split ${x("An approved, prequalified contractor")}</h2>
      <p class="lead" data-r ${x("FAST O&M is a registered and prequalified vendor with leading operators, EPC contractors and government entities across the Kingdom.")}</p>
    </div>
    <dl class="codes">${VENDOR.map(([n, l]) => `<div data-r><dt class="mono" dir="ltr">${n}</dt><dd ${x(l)}</dd></div>`).join("")}</dl>
  </div>
  ${marquee(logos, "marq--logos")}
</section>

<section class="sheet sheet--ink ptn" id="partners">
  <div class="wrap ptn-g">
    <div class="ptn-l">
      ${rule("06", "Technology Partners", "FAST-OM / NETWORK")}
      <h2 class="h2" data-split ${x("Global expertise, delivered locally")}</h2>
      <p class="lead" data-r ${x("Thirteen international technology partners already connect global engineering to the Kingdom - and FAST is actively seeking new joint ventures and partnerships to build a shared technology platform for international companies entering Saudi Arabia.")}</p>
      <ul class="ptn-chips" data-r data-swipe>${D.PARTNERS.map((p, i) => `<li><button type="button" data-globe-go="${i}"><b>${esc(p.en[0])}</b><small ${x(p.en[1], p.ar[1])}</small></button></li>`).join("")}</ul>
      <div class="btns" data-r>${btn("/partners", "Meet our technology partners", { kind: "light" })}</div>
    </div>
    <div class="ptn-r"><canvas class="holo holo--globe" data-holo="globe" data-points='${JSON.stringify(partnerPoints())}' aria-hidden="true"></canvas></div>
  </div>
</section>

<section class="sheet insights" id="insights-teaser">
  <div class="wrap">
    ${rule("07", "Insights", "FAST-OM / NOTES")}
    <div class="ins-h">
      <h2 class="h2" data-split ${x("Latest insights")}</h2>
      <p class="lead" data-r ${x("Practical guides, engineering notes and industry perspectives from the FAST O&M team.")}</p>
      ${btn("/insights/", "All insights", { kind: "ghost" })}
    </div>
    <div class="ins-g" data-swipe>${INSIGHTS.slice(0, 3).map(insCard).join("")}</div>
  </div>
</section>

<section class="sheet sheet--alt group" id="group">
  <div class="wrap">
    ${rule("08", "Group of Companies", "FAST GROUP")}
    <div class="group-h">
      <h2 class="h2" data-split ${x("The FAST Group")}</h2>
      <p class="lead" data-r ${x("A diversified Saudi group operating across engineering, industrial services, trading and recruitment. Each company runs its own dedicated website - select a company to visit it.")}</p>
    </div>
    <div class="group-g" data-swipe>${GROUP.map(
      ([href, k, n, loc, d, cta, link, art]) =>
        `<${link ? `a href="${href.startsWith("http") ? href : href}"${href.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}` : "div"} class="gco${link ? "" : " gco--me"}" data-r data-tilt>${CO[art]}<span class="gco-k mono" ${x(k)}</span><h3 ${x(n)}</h3><span class="gco-l mono" ${x(loc)}</span><p ${x(d)}</p><span class="gco-go mono"><span ${x(cta)}</span>${link ? ICON.ext : ""}</span></${link ? "a" : "div"}>`,
    ).join("")}</div>
  </div>
</section>
${ctaBand()}`;

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "FAST Operations and Maintenance Company",
      alternateName: "FAST O&M",
      url: SITE + "/",
      logo: SITE + "/assets/brand/fast-om-logo.png",
      foundingDate: "2017",
      description: "Industrial operations & maintenance contractor serving Saudi Arabia from Dammam - five in-house disciplines (electrical, mechanical, civil, fabrication, fire protection) plus technology and digital solutions.",
      address: { "@type": "PostalAddress", streetAddress: "Office 308, 3rd Floor, Balhamer Business Gate, Ash Shati Ash Sharqi", addressLocality: "Dammam", postalCode: "32414", addressRegion: "Eastern Province", addressCountry: "SA" },
      telephone: "+966138311137",
      email: "info@fast-arabia.com",
      sameAs: ["https://www.linkedin.com/company/fast-operations-and-maintenance/", "https://www.facebook.com/fastoandm/", "https://www.instagram.com/fast_oandm/"],
    },
  ];
  return shell({
    url: "/",
    page: "home",
    cls: "p-home",
    model: model3d("tower"),
    title: isAr() ? "فاست للتشغيل والصيانة — مقاول صناعي في السعودية" : "FAST Operations and Maintenance — Industrial Contractor KSA",
    desc: tr("Industrial operations & maintenance contractor serving Saudi Arabia from Dammam - five in-house disciplines from electrical to steel fabrication. ISO certified, Aramco-approved vendor."),
    body,
    ld,
  });
}
