// Partners, branches, careers, contact, documents, insights and the 404 page.
import { S, SITE, D, INSIGHTS, SVCS, ICON, PHONE, WA, MAPS, partnerPoints, OFFICES, model3d, esc, x, a, u, tr, pair, tour, isAr, btn, btn3d, rule, photo, ctaBand } from "./lib.mjs";
import { shell, crumbs, hero, cover3d } from "./layout.mjs";
import { metaOf } from "./services.mjs";
import { insCard, fmtDate, accentOf } from "./home.mjs";

const page = (file, url, o) => {
  const m = metaOf(file);
  const c = crumbs([["Home", "/"], [o.crumb]]);
  return shell({ url, page: o.page, cls: o.cls, title: m.title, desc: m.desc, keywords: m.keywords, body: hero({ ...o.hero, crumbHtml: c.html }) + o.body, ld: [c.ld, ...(o.ld || [])], og: o.og, noindex: o.noindex });
};

// ---------------------------------------------------------------- partners
const svg = (d) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SECT_ICON = {
  oil: svg('<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.500 6-11 6-11z"/><path d="M9.500 15a2.500 2.500 0 002.500 2.500"/>'),
  chem: svg('<path d="M9 3h6M10 3v6l-5 9a2 2 0 001.800 3h10.400a2 2 0 001.800-3l-5-9V3M7.500 15h9"/>'),
  power: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>'),
  infra: svg('<path d="M3 18h18M6 18V7M18 18V7M6 8.5c3 5 9 5 12 0M10 12v6M14 12v6"/>'),
  factory: svg('<path d="M3 21V10l6 4v-4l6 4V5h4v16H3zM7 17h2M12 17h2"/>'),
  ship: svg('<circle cx="12" cy="5.500" r="2.500"/><path d="M12 8v13M5 14a7 7 0 0014 0M8.500 11h7"/>'),
  gov: svg('<path d="M3 21h18M12 3l9 7H3l9-7zM6 10v8M10 10v8M14 10v8M18 10v8M4 18h16"/>'),
  store: svg('<path d="M4 21V5a2 2 0 012-2h8a2 2 0 012 2v16M16 9h3a1 1 0 011 1v11M3 21h18M8 7h4M8 11h4M8 15h4"/>'),
};
const PLATFORM = [
  ["Global Partners & Joint Ventures", "International technology companies", ["MES", "EMS", "SCADA", "Automation", "Digital Twin", "AI"]],
  ["FAST Technology Platform", "Integration · localisation · O&M · in-house engineering", ["Local Content", "ISO & CCC", "Aramco-approved"]],
  ["Saudi Industry", "Petrochemical, power, manufacturing & more", ["Reliability", "Efficiency", "Vision 2030"]],
];
const partnersPage = () =>
  page("partners.html", "/partners", {
    page: "partners",
    crumb: "Partners",
    hero: {
      kicker: "Technology Partners",
      title: "Our Partners",
      lead: "Global expertise, delivered locally - thirteen international technology partners, from ManWinWin CMMS maintenance software to Industry 4.0 MES and AI operations platforms, integrated into a Saudi-delivered platform.",
      actions: btn("/contact?type=partnership", "Partner with FAST", { kind: "light" }) + btn3d("about", "Meet us in 3D"),
      code: "FAST-OM / NETWORK",
      ...cover3d("partners", D.PARTNERS.map((p) => ({ raw: p.en[0] }))),
    },
    og: "/assets/img/page-partners-hero.webp",
    body: `
<section class="sheet sheet--ink pmap" id="partners">
  <div class="wrap">
    ${rule("01", "Technology Partners", "FAST-OM / 13 PARTNERS")}
    <div class="pmap-h">
      <h2 class="h2" data-split ${x("Global expertise, delivered locally")}</h2>
      <p class="lead" data-r ${x("Thirteen international technology partners already connect global engineering to the Kingdom - and FAST is actively seeking new joint ventures and partnerships to build a shared technology platform for international companies entering Saudi Arabia. Explore a partner on the map, or talk to us about working together.")}</p>
    </div>
    <div class="pmap-g">
      <div class="pmap-globe"><canvas class="holo holo--globe" data-holo="globe" data-points='${JSON.stringify(partnerPoints())}' aria-hidden="true"></canvas><p class="mono pmap-leg"><i class="lg lg-h"></i><span ${x("FAST O&M - KSA")}</span><i class="lg"></i><span ${x("Technology partner")}</span></p></div>
      <ul class="plist">${D.PARTNERS.map(
        (p, i) => `<li data-r><div class="pcard" data-globe-go="${i}" tabindex="0" role="button">
          <span class="pcard-logo"><img src="${p.f}" alt="${esc(p.en[0])}" loading="lazy" width="128" height="128"></span>
          <span class="pcard-b"><b>${esc(p.en[0])}</b><small class="mono" ${x(p.en[1], p.ar[1])}</small><span ${x(p.en[2], p.ar[2])}</span></span>
          <a class="pcard-go" href="${p.url}" target="_blank" rel="noopener" aria-label="${esc(p.en[0])} - ${a("Visit website")}">${ICON.ext}</a>
        </div></li>`,
      ).join("")}</ul>
    </div>
  </div>
</section>
<section class="sheet plat">
  <div class="wrap">
    ${rule("02", "The FAST Technology Platform", "FAST-OM / PLATFORM")}
    <div class="plat-h">
      <h2 class="h2" data-split ${x("From global technology to Saudi industry - one platform")}</h2>
      <p class="lead" data-r ${x("FAST integrates the capabilities of international partners and joint ventures into a single, locally-delivered technology platform - so global innovation reaches the Kingdom's plants faster, backed by our conventional O&M and engineering.")}</p>
    </div>
    <div class="plat-g">${PLATFORM.map(([t, d, chips], i) => `<article class="plat-c${i === 1 ? " plat-c--me" : ""}" data-r data-tilt><span class="mono">0${i + 1}</span><h3 class="h3" ${x(t)}</h3><p ${x(d)}</p><ul class="chips">${chips.map((ch) => `<li ${x(ch)}</li>`).join("")}</ul>${i < 2 ? `<i class="plat-arrow">${ICON.arrow}</i>` : ""}</article>`).join("")}</div>
    <div class="btns mt" data-r>${btn("/contact?type=partnership", "Propose a joint venture or partnership")}</div>
  </div>
</section>
<section class="sheet sheet--alt sectors" id="sectors">
  <div class="wrap">
    ${rule("03", "Sectors We Serve", "FAST-OM / SECTORS")}
    <h2 class="h2" data-split ${x("Trusted across the Kingdom's core industries")}</h2>
    <div class="sect-g">${D.SECTORS.map((s, i) => `<article class="sect" data-r data-tilt="6" style="--ac:${accentOf(s.c)}"><span class="mono">0${i + 1}</span><span class="sect-i">${SECT_ICON[s.icon] || ""}</span><div class="sect-t"><h3 ${x(s.en[0], s.ar[0])}</h3><p ${x(s.en[1], s.ar[1])}</p></div></article>`).join("")}</div>
  </div>
</section>
${ctaBand()}`,
  });

// ---------------------------------------------------------------- branches
const BRANCHES = [
  ["KSA", "Head Office", "Dammam — Saudi Arabia", "Office 308, 3rd Floor, Balhamer Business Gate, Ash Shati Ash Sharqi, Dammam 32414, Eastern Province", ["+966 13 831 1137", "+966138311137"], ["info@fast-arabia.com", "sales2@fast-arabia.com"]],
  ["UAE", "Group Company · FAST Link", "Sharjah — United Arab Emirates", "Office No. 080-M3, Nasiriyah Plaza, Al-Zahraa Street, Nasiriyah, PO Box 3499, Sharjah, UAE", ["+971 52 439 2810", "+971524392810"], ["sales.uae@fast-arabia.com"]],
  ["BHR", "Branch Office", "Hidd — Bahrain", "Shop 3061, Building 2004, Road 1527, Block 115, Hidd, Kingdom of Bahrain", null, ["info@fast-arabia.com", "sales2@fast-arabia.com"]],
  ["IND", "Branch Office", "Delhi NCR — India", "Office No. C-435, Golden I, Block-C, Plot No. 11, Sector-Tech Zone IV, Amrapali Leisure Valley, Greater Noida, Uttar Pradesh - 201318", null, ["info@fast-arabia.com", "sales2@fast-arabia.com"]],
];
const branchesPage = () =>
  page("branches.html", "/branches", {
    page: "branches",
    crumb: "Branches",
    hero: {
      kicker: "Our Branches",
      title: "Global Presence",
      lead: "Headquartered in Dammam, Saudi Arabia - with branch offices in Sharjah (UAE), Bahrain and Delhi NCR (India) supporting industrial clients across the Gulf and South Asia.",
      actions: btn("/contact", "Contact a Branch", { kind: "light" }) + btn3d("", "Visit the head office in 3D"),
      code: "FAST-OM / OFFICES",
      ...cover3d("branches", BRANCHES.map((b) => b[2])),
    },
    og: "/assets/img/page-branches-hero.webp",
    body: `
<section class="sheet sheet--ink pmap" id="branches">
  <div class="wrap">
    ${rule("01", "Where We Operate", "FAST-OM / 04 COUNTRIES")}
    <div class="pmap-h">
      <h2 class="h2" data-split ${x("Four countries, one standard")}</h2>
      <p class="lead" data-r ${x("Every branch works to the same HSE, quality and delivery system, driven from our Dammam head office.")}</p>
    </div>
    <div class="pmap-g pmap-g--br">
      <div class="pmap-globe"><canvas class="holo holo--globe" data-holo="globe" data-points='${JSON.stringify(OFFICES)}' aria-hidden="true"></canvas></div>
      <ul class="blist">${BRANCHES.map(
        ([code, label, city, addr, tel, mails], i) => `<li data-r><article class="bcard${i === 0 ? " bcard--hq" : ""}" data-globe-go="${i}" data-tilt="4">
          <div class="bcard-t"><span class="bcard-c mono">${code}</span><span class="mono" ${x(label)}</span></div>
          <h3 class="h3" ${x(city)}</h3>
          <p class="bcard-a">${ICON.pin}<span ${x(addr)}</span></p>
          <div class="bcard-l">${tel ? `<a href="tel:${tel[1]}" dir="ltr">${ICON.phone}${tel[0]}</a>` : ""}${mails.map((mm) => `<a href="mailto:${mm}">${ICON.mail}${mm}</a>`).join("")}</div>
        </article></li>`,
      ).join("")}</ul>
    </div>
    <p class="note" data-r ${x("For branch-specific inquiries, write to info@fast-arabia.com or sales2@fast-arabia.com and we will route you to the right office.")}</p>
  </div>
</section>
${ctaBand()}`,
  });

// ----------------------------------------------------------------- careers
const ROLES = [
  ["Electrical Engineer", "Dammam · Full-time"],
  ["Mechanical Site Supervisor", "Eastern Province · Project-based"],
  ["QA / QC Inspector", "Dammam · Full-time"],
  ["Sales Engineer", "Dammam · Full-time"],
];
const careersPage = () =>
  page("careers.html", "/careers", {
    page: "careers",
    crumb: "Careers",
    hero: {
      kicker: "Careers at FAST",
      title: "Join FAST",
      lead: "We are always hiring engineers, supervisors and skilled trades - industrial jobs in Dammam and across the Eastern Province, Saudi Arabia.",
      actions: btn("/contact?type=careers", "Apply Now", { kind: "light" }) + btn3d("", "See where you would work"),
      code: "FAST-OM / PEOPLE",
      ...cover3d("careers", [...SVCS.map((s) => [s.en.name, s.ar.name]), "Join FAST"], { colors: SVCS.map((s) => s.color).join(","), logo: "/assets/brand/fast-om-logo.png" }),
    },
    og: "/assets/img/page-careers-hero.webp",
    body: `
<section class="sheet careers" id="careers">
  <div class="wrap">
    ${rule("01", "Careers at FAST", "FAST-OM / OPENINGS")}
    <div class="car-g">
      <div class="car-l">
        <h2 class="h2" data-split ${x("Build your career with us")}</h2>
        <p class="lead" data-r ${x("We are always hiring engineers, supervisors and skilled trades. Sample openings:")}</p>
        <div class="btns" data-r>${btn("/contact?type=careers", "Apply / send your CV")}</div>
        <ul class="car-d" data-r>${SVCS.slice(0, 5).map((s) => `<li style="--ac:${s.color}"><i></i><span ${x(s.en.name, s.ar.name)}</span></li>`).join("")}</ul>
      </div>
      <ul class="roles">${ROLES.map(
        ([t, meta], i) => `<li data-r><a class="role" href="${u("/contact?type=careers&role=" + encodeURIComponent(t))}" data-tilt="3">
          <span class="role-n mono">0${i + 1}</span><span class="role-b"><b ${x(t)}</b><small class="mono" ${x(meta)}</small></span><span class="role-go"><span ${x("Apply →")}</span></span>
        </a></li>`,
      ).join("")}</ul>
    </div>
  </div>
</section>
${ctaBand()}`,
  });

// ----------------------------------------------------------------- contact
const POSITIONS = ["Electrical Engineer", "Mechanical Site Supervisor", "QA / QC Inspector", "Sales Engineer", "Other"];
const contactPage = () =>
  page("contact.html", "/contact", {
    page: "contact",
    crumb: "Contact",
    hero: {
      kicker: "Get in Touch",
      title: "Contact Us",
      lead: "Reach our Business Development team for enquiries, RFQs and partnership proposals - from our head office in Dammam, Eastern Province.",
      actions: `<a class="btn btn-light" href="${WA}" target="_blank" rel="noopener" data-mag><span class="btn-l" ${x("Chat with us on WhatsApp")}</span><span class="btn-i">${ICON.wa}</span></a>` + btn("#form", "Send an enquiry", { kind: "ghost", icon: ICON.down }),
      code: "FAST-OM / CONTACT",
      ...cover3d("contact", ["Phone", "Email", "Chat with us on WhatsApp", "Our head office"]),
    },
    og: "/assets/img/page-contact-hero.webp",
    body: `
<section class="sheet contact" id="contact">
  <div class="wrap">
    ${rule("01", "Get in Touch", "FAST-OM / DAMMAM")}
    <div class="con-g">
      <div class="con-l">
        <h2 class="h2" data-split ${x("Let's discuss your next project")}</h2>
        <p class="lead" data-r ${x("Reach our Business Development team for enquiries, RFQs and partnership proposals.")}</p>
        <ul class="con-list">
          <li data-r><span class="con-i">${ICON.pin}</span><div><p class="mono" ${x("Head Office")}</p><a href="${MAPS}" target="_blank" rel="noopener" ${x("Office 308, 3rd Floor, Balhamer Business Gate, Ash Shati Ash Sharqi, Dammam 32414, KSA")}</a><a class="lnk" href="${MAPS}" target="_blank" rel="noopener"><span ${x("View on Google Maps →")}</span></a></div></li>
          <li data-r><span class="con-i">${ICON.phone}</span><div><p class="mono" ${x("Telephone")}</p><a class="con-big" href="tel:+966138311137" dir="ltr">${PHONE}</a></div></li>
          <li data-r><span class="con-i">${ICON.mail}</span><div><p class="mono" ${x("Email")}</p><a class="con-big" href="mailto:info@fast-arabia.com">info@fast-arabia.com</a><a class="con-big" href="mailto:sales2@fast-arabia.com">sales2@fast-arabia.com</a></div></li>
          <li data-r><span class="con-i con-i--wa">${ICON.wa}</span><div><p class="mono">WhatsApp</p><a class="con-big" href="${WA}" target="_blank" rel="noopener" ${x("Chat on WhatsApp")}</a></div></li>
        </ul>
        <div class="con-more" data-r>
          <a class="lnk" href="${u("/downloads")}"><span ${x("Download our company profile & ISO certificates →")}</span></a>
          <a class="lnk" href="${u("/services/")}"><span ${x("Explore our industrial contracting services →")}</span></a>
        </div>
      </div>
      <div class="con-r" id="form">
        <form class="enq" id="enq" action="https://crm.zoho.com/crm/WebToLeadForm" method="POST" enctype="multipart/form-data" accept-charset="UTF-8" novalidate>
          <input type="hidden" name="xnQsjsdp" value="e2dfcbbb21700e2f68033f08a4fbf0205c92bd8ad3e78674b2c870c5dee0f726">
          <input type="hidden" name="zc_gad" id="zc_gad" value="">
          <input type="hidden" name="xmIwtLD" value="90e35dcb6ac4279bd9f884107ea695569507f96124efb6ed157d394ca0cf14ffdd5ece24b3c6356ee8e010fcf038b46e">
          <input type="hidden" name="actionType" value="TGVhZHM=">
          <input type="hidden" name="returnURL" value="${SITE}${isAr() ? "/ar" : ""}/contact?sent=1">
          <input type="hidden" name="Lead Source" value="Website">
          <input type="hidden" name="Lead Status" value="Not Contacted">
          <input type="hidden" name="LEADCF4" value="RFQ Open">
          <input type="hidden" name="Designation" id="hDesignation" value="">
          <input type="text" name="aG9uZXlwb3Q" value="" style="display:none !important" tabindex="-1" autocomplete="off" aria-hidden="true">
          <div class="enq-h">
            <div><h3 class="h3" ${x("Send an enquiry")}</h3><p ${x("A quick 3-step form - we route it to the right team.")}</p></div>
            <ol class="enq-dots" aria-hidden="true"><li class="enq-dot mono">1</li><li class="enq-dot mono">2</li><li class="enq-dot mono">3</li></ol>
          </div>
          <div class="enq-stage">
            <fieldset class="enq-step">
              <legend class="mono" ${x("Step 1 - Enquiry type")}</legend>
              <div class="etypes">${D.ETYPES.map((t, i) => `<button type="button" class="etype" data-en="${esc(t.en)}" aria-pressed="false"><span class="mono">0${i + 1}</span><b ${x(t.en, t.ar)}</b>${ICON.arrow}</button>`).join("")}</div>
            </fieldset>
            <fieldset class="enq-step">
              <legend class="mono" ${x("Step 2 - Your details")}</legend>
              <div class="fgrid">
                <label><span ${x("Full name")}</span><input type="text" name="Last Name" id="fName" required maxlength="80" autocomplete="name" placeholder="${a("Your name")}"></label>
                <label><span ${x("Company")}</span><input type="text" name="Company" id="fCompany" required maxlength="200" autocomplete="organization" placeholder="${a("Company name")}"></label>
                <label><span ${x("Email")}</span><input type="email" name="Email" id="fEmail" required maxlength="100" autocomplete="email" placeholder="you@company.com" dir="ltr"></label>
                <label><span ${x("Phone")}</span><input type="tel" name="Phone" id="fPhone" required maxlength="20" autocomplete="tel" pattern="[+0-9 \\(\\)\\-]{7,20}" placeholder="+966 ..." dir="ltr"></label>
              </div>
              <div class="enq-nav"><button type="button" class="btn btn-ghost enq-back"><span class="btn-l" ${x("Back")}</span></button><button type="button" class="btn btn-solid enq-next"><span class="btn-l" ${x("Continue")}</span><span class="btn-i">${ICON.arrow}</span></button></div>
            </fieldset>
            <fieldset class="enq-step">
              <legend class="mono" ${x("Step 3 - Your message")}</legend>
              <label class="only-careers"><span ${x("Position applying for")}</span><select name="Position" id="fPosition" disabled>${POSITIONS.map((p) => `<option value="${esc(p)}" ${x(p)}</option>`).join("")}</select></label>
              <label class="not-careers"><span ${x("Attach drawings / RFQ documents (optional, max 10 MB)")}</span><input type="file" name="theFile" id="fFile" accept=".pdf,.doc,.docx,.xls,.xlsx,.dwg,.jpg,.jpeg,.png,.zip"></label>
              <p class="ferr" id="fileErr" hidden ${x("File must be under 10 MB (PDF, Word, Excel, DWG, image or ZIP)")}</p>
              <p class="fnote rfq-note not-careers" hidden ${x("Your list from the service pages is in the message. Edit it as you like.")}</p>
              <label><span ${x("Project / requirement")}</span><textarea name="Description" data-rfq-label="${a("Scope of interest:")}" id="fMessage" required maxlength="3000" rows="5" placeholder="${a("Tell us about your project, scope or RFQ...")}"></textarea></label>
              <p class="fnote only-careers" ${x("Your email app will open. Please attach your CV before sending.")}</p>
              <div class="enq-nav"><button type="button" class="btn btn-ghost enq-back"><span class="btn-l" ${x("Back")}</span></button><button type="submit" class="btn btn-solid" id="enqSubmit"><span class="btn-l" ${x("Submit Enquiry")}</span><span class="btn-i">${ICON.arrow}</span></button></div>
            </fieldset>
          </div>
          <div class="enq-ok" role="status">${ICON.check}<p ${x("Thank you! Your enquiry has been received. Our Business Development team will respond within 24 hours.")}</p></div>
        </form>
      </div>
    </div>
  </div>
</section>
<section class="sheet sheet--ink find" id="find-us">
  <div class="wrap find-g">
    <div class="find-l">
      ${rule("02", "Find Us", "26.43° N · 50.10° E")}
      <h2 class="h2" data-split ${x("Visit our Dammam head office")}</h2>
      <p class="lead" data-r ${x("Office 308, 3rd Floor, Balhamer Business Gate, Ash Shati Ash Sharqi, Dammam 32414, KSA")}</p>
      <div class="btns" data-r>${btn(MAPS, "Open in Google Maps", { kind: "light", ext: true, icon: ICON.ext })}${btn3d("", "Arrive in 3D")}</div>
    </div>
    <div class="find-r" aria-hidden="true"><canvas class="holo" data-holo="tower" data-src="${model3d("tower")}" data-colors="${SVCS.map((s) => s.color).join(",")}"></canvas></div>
  </div>
</section>`,
    ld: [],
  });

// --------------------------------------------------------------- documents
const V = "20261101";
export const DOCS = [
  ["FAST-OandM-Company-Profile.pdf", "Company Profile", "PDF · 54-page Business Profile (October 2026) · 7.87 MB", "PROFILE"],
  ["FAST-OandM-ISO-9001-Quality.pdf", "ISO 9001 : 2015", "Quality Management System · ANS System Certification · Valid to Oct 2027", "ISO"],
  ["FAST-OandM-ISO-14001-Environmental.pdf", "ISO 14001 : 2015", "Environmental Management System · ANS System Certification · Valid to Oct 2027", "ISO"],
  ["FAST-OandM-ISO-45001-Health-and-Safety.pdf", "ISO 45001 : 2018", "Occupational Health & Safety · ANS System Certification · Valid to Oct 2027", "ISO"],
  ["FAST-OandM-Saudi-Aramco-Vendor-Approval.pdf", "Saudi Aramco Approval", "Registration Approval Letter · Vendor Code 10112399", "VENDOR"],
  ["FAST-OandM-LCGPA-Local-Content-Certificate.pdf", "Local Content Certificate", "LCGPA · Local Content Certificate · Valid to Jul 2027", "LCGPA"],
  ["FAST-OandM-Civil-Defense-Activity-License.pdf", "Civil Defense License", "Salamah Activity License · No. 100001481 · Valid to Aug 2028", "LICENSE"],
];
const downloadsPage = () =>
  page("downloads.html", "/downloads", {
    page: "downloads",
    crumb: "Documents",
    hero: {
      kicker: "Documents",
      title: "Documents",
      lead: "The authoritative source for FAST documents - each credential as its own download.",
      actions: btn("/contact", "Request a Quote", { kind: "light" }) + btn3d("about", "See the certificates wall in 3D"),
      code: "FAST-OM / DOCUMENTS",
      ...cover3d("downloads", DOCS.map((f) => f[1]), { logo: "/assets/brand/fast-om-logo.png", pics: ["", "iso-9001", "iso-14001", "iso-45001", "", "lcgpa", "salamah"].map((f) => f && `assets/certs/${f}.webp`).join(",") }),
    },
    og: "/assets/img/page-downloads-hero.webp",
    body: `
<section class="sheet docs" id="downloads">
  <div class="wrap">
    ${rule("01", "Documents", "FAST-OM / 07 FILES")}
    <h2 class="h2" data-split ${x("Credentials, always current")}</h2>
    <div class="docs-g">${DOCS.map(
      ([f, t, meta, tag], i) => `<a class="doc" href="/assets/downloads/${f}?v=${V}" target="_blank" rel="noopener" data-r>
        <span class="doc-sheet" aria-hidden="true"><i></i><i></i><span class="doc-face"><span class="mono">${tag}</span><b>${String(i + 1).padStart(2, "0")}</b><em class="mono" ${x("Verified")}</em></span></span>
        <span class="doc-b"><b ${x(t)}</b><small ${x(meta)}</small></span>
        <span class="doc-dl"><span ${x("Download")}</span>${ICON.dl}</span>
      </a>`,
    ).join("")}</div>
    <p class="note" data-r ${x("All documents are current as of November 2026. Additional credentials (Commercial Registration, CCC, GOSI, ZATCA) available on request.")}</p>
  </div>
</section>
${ctaBand()}`,
  });

// ---------------------------------------------------------------- insights
const INS_META = {
  en: { title: "Insights — Industrial Perspectives & Guidance | FAST O&M", desc: "Engineering notes, practical guides and industry perspectives from FAST O&M - cooling tower retrofit, Aramco vendor prequalification, MES & Industry 4.0 and more." },
  ar: { title: "رؤى ووجهات نظر صناعية | فاست للتشغيل والصيانة", desc: "ملاحظات هندسية وأدلة عملية ووجهات نظر صناعية من فاست - إعادة تأهيل أبراج التبريد، والتأهيل المسبق كمورّد لأرامكو، وأنظمة MES والصناعة 4.0 وغيرها." },
};
/** Articles in the pop-up book on the cover, each with the machine that stands up out of its pages. */
const POPUPS = [["cooling-tower", "eq_mech"], ["mes-", "eq_auto"], ["electrical-", "eq_elec"]].map(([s, m]) => [INSIGHTS.find((i) => i.slug.startsWith(s)), m]);
function insightsPage() {
  const c = crumbs([["Home", "/"], ["Insights"]]);
  const m = INS_META[S.lang];
  const body = `
${hero({
  crumbHtml: c.html,
  kicker: "Insights",
  title: pair("Insights & industry perspectives", "رؤى ووجهات نظر صناعية"),
  lead: "Practical guides, engineering notes and industry perspectives from the FAST O&M team.",
  actions: btn("#index", "Read article", { kind: "light", icon: ICON.down }),
  code: "FAST-OM / NOTES",
  ...cover3d("insights", POPUPS.map(([art]) => ({ raw: (art[S.lang] || art.en).title })), { slugs: POPUPS.map(([art]) => art.slug).join(","), models: POPUPS.map(([, m]) => model3d(m).slice(1)).join(","), pics: POPUPS.map(([art]) => art.bg.slice(1).replace(".webp", "-sm.webp")).join(",") }),
})}
<section class="sheet jrnl" id="index">
  <div class="wrap">
    ${rule("01", "Insights", `FAST-OM / ${String(INSIGHTS.length).padStart(2, "0")} ARTICLES`)}
    <ol class="jlist">${INSIGHTS.map((art, i) => {
      const t = { ...art.en, ...(art[S.lang] || {}) };
      return `<li data-r><a class="jart" href="${u("/insights/" + art.slug)}" style="--ac:${accentOf(art.accent)}">
        <span class="jart-n">${String(i + 1).padStart(2, "0")}</span>
        <span class="jart-img" data-tilt="6"><img src="${art.bg.replace(".webp", "-sm.webp")}" alt="" loading="lazy" decoding="async" width="900" height="600"></span>
        <span class="jart-b"><span class="mono jart-c">${esc(art.cat[S.lang] || art.cat.en)}</span><span class="jart-t">${esc(t.title)}</span><span class="jart-d">${esc(t.dek)}</span></span>
        <span class="jart-m mono"><span>${fmtDate(art.date)}</span><span>${art.readMins} <span ${x("min read")}</span></span><i>${ICON.arrow}</i></span>
      </a></li>`;
    }).join("")}</ol>
  </div>
</section>
${ctaBand()}`;
  const ld = [c.ld, { "@context": "https://schema.org", "@type": "Blog", name: "FAST O&M Insights", url: SITE + (isAr() ? "/ar" : "") + "/insights/", blogPost: INSIGHTS.map((art) => ({ "@type": "BlogPosting", headline: (art[S.lang] || art.en).title, url: SITE + (isAr() ? "/ar" : "") + "/insights/" + art.slug, datePublished: art.date })) }];
  return shell({ url: "/insights/", page: "insights", title: m.title, desc: m.desc, body, ld, og: "/assets/img/page-insights-hero.webp" });
}

function articlePage(art) {
  const t = { ...art.en, ...(art[S.lang] || {}) };
  const lang = S.lang;
  const c = crumbs([["Home", "/"], ["Insights", "/insights/"], [pair(art.cat.en, art.cat.ar)]]);
  const blocks = art.en.body
    .map((b) => {
      if (b.t === "h2") return `<h2 data-r>${esc(b[lang] ?? b.en)}</h2>`;
      if (b.t === "ul") return `<ul data-r>${b.items.map((it) => `<li>${esc(it[lang] ?? it.en)}</li>`).join("")}</ul>`;
      return `<p data-r>${esc(b[lang] ?? b.en)}</p>`;
    })
    .join("\n");
  const toc = art.en.body.filter((b) => b.t === "h2").map((b) => b[lang] ?? b.en);
  const related = INSIGHTS.filter((o) => o !== art).slice(0, 2);
  const body = `
<section class="hero hero--page hero--art" style="--ac:${accentOf(art.accent)}">
  <div class="hero-bg" aria-hidden="true"><img src="${art.bg}" alt="" fetchpriority="high"><div class="hero-grid"></div></div>
  <div class="wrap hero-in">
    ${c.html}
    <p class="kicker" data-r><i></i><span>${esc(art.cat[S.lang] || art.cat.en)}</span></p>
    <h1 class="display display--long" data-split>${esc(t.title)}</h1>
    <p class="lead" data-r>${esc(t.dek)}</p>
    <p class="art-by mono" data-r><span ${x("By FAST O&M Engineering")}</span><i></i><span>${fmtDate(art.date)}</span><i></i><span>${art.readMins} <span ${x("min read")}</span></span></p>
  </div>
</section>
<article class="sheet art">
  <div class="wrap art-g">
    <aside class="art-side">
      <p class="mono" ${x("In this article")}</p>
      <ol>${toc.map((h) => `<li>${esc(h)}</li>`).join("")}</ol>
      <a class="btn btn-tour" href="${tour()}" target="_blank" rel="noopener"><span class="btn-i cube3d" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="btn-l" ${x("View in 3D")}</span></a>
    </aside>
    <div class="prose">${blocks}</div>
  </div>
</article>
<section class="sheet sheet--alt">
  <div class="wrap">
    ${rule("02", "Related Insights", "FAST-OM / NOTES")}
    <div class="ins-h ins-h--2"><h2 class="h2" data-split ${x("More from FAST Insights")}</h2>${btn("/insights/", "All insights", { kind: "ghost" })}</div>
    <div class="ins-g ins-g--2">${related.map(insCard).join("")}</div>
  </div>
</section>
${ctaBand()}`;
  const url = "/insights/" + art.slug;
  const ld = [
    c.ld,
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: t.title, description: t.metaDesc || t.dek, datePublished: art.date, dateModified: art.date, inLanguage: lang, image: SITE + art.bg, author: { "@type": "Organization", name: "FAST O&M Engineering" }, publisher: { "@type": "Organization", name: "FAST Operations and Maintenance Company", logo: { "@type": "ImageObject", url: SITE + "/assets/brand/fast-om-logo.png" } }, mainEntityOfPage: SITE + (isAr() ? "/ar" : "") + url },
  ];
  return shell({ url, page: "article", cls: "p-art", accent: accentOf(art.accent), title: t.metaTitle || t.title, desc: t.metaDesc || t.dek, keywords: t.keywords, body, ld, og: art.bg, preload: art.bg, type: "article" });
}

// --------------------------------------------------------------------- 404
const notFound = () =>
  shell({
    url: "/404",
    page: "404",
    noindex: true,
    title: tr("Page Not Found | FAST O&M"),
    desc: tr("The page you are looking for does not exist or has moved."),
    body: `
<section class="hero hero--page hero--404">
  <div class="hero-bg" aria-hidden="true"><div class="hero-grid"></div></div>
  <canvas class="amb" data-ambient="scan" aria-hidden="true"></canvas>
  <div class="wrap hero-in">
    <p class="kicker" data-r><i></i><span ${x("Error 404")}</span></p>
    <p class="e404" aria-hidden="true">404</p>
    <h1 class="display" data-split ${x("Page not found")}</h1>
    <p class="lead" data-r ${x("The page you are looking for does not exist or has moved.")}</p>
    <div class="btns" data-r>${btn("/", "Back to Home", { kind: "light" })}${btn("/services/", "Explore industrial services", { kind: "ghost" })}${btn3d("", "Enter the 3D tour")}</div>
  </div>
</section>`,
  });

export const otherPages = [
  { file: "partners.html", url: "/partners", pri: 0.7, render: partnersPage },
  { file: "branches.html", url: "/branches", pri: 0.7, render: branchesPage },
  { file: "careers.html", url: "/careers", pri: 0.6, render: careersPage },
  { file: "contact.html", url: "/contact", pri: 0.8, render: contactPage },
  { file: "downloads.html", url: "/downloads", pri: 0.7, render: downloadsPage },
  { file: "insights.html", url: "/insights/", pri: 0.7, render: insightsPage },
  ...INSIGHTS.map((art) => ({ file: "insights/" + art.slug + ".html", url: "/insights/" + art.slug, pri: 0.6, render: () => articlePage(art) })),
  { file: "404.html", url: "/404", noindex: true, render: notFound },
];
