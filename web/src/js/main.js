// FAST O&M site behaviour: smooth scroll, reveals, 3D tilt, page shutter, language, forms.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import Lenis from "lenis";
import { initDeck, initPhone } from "./deck.js";
import { ambient } from "./ambient.js";
import { initForm } from "./form.js";
import { initTransitions, sweepTheme, initTurntables, initRing, initMegaPreview, initSearch, initEnquiry } from "./ux.js";
import { shaderRail } from "./gallery.js";

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);
const d = document;
const root = d.documentElement;
const $ = (s, c = d) => c.querySelector(s);
const $$ = (s, c = d) => [...c.querySelectorAll(s)];
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch {}
  },
};
const track = (name, params) => {
  try {
    window.gtag?.("event", name, params || {});
  } catch {}
};

// ------------------------------------------------------------ smooth scroll
let lenis = null;
if (!RM && FINE) {
  // a notch of the wheel moves the page a little less and settles a little softer than the browser would
  lenis = new Lenis({ lerp: 0.095, wheelMultiplier: 0.75 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollToEl = (el) => {
  const y = el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(root).getPropertyValue("--hdr")) || 70) - 12;
  lenis ? lenis.scrollTo(y, { duration: 1.1 }) : scrollTo({ top: y, behavior: RM ? "auto" : "smooth" });
};
d.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  const el = link.getAttribute("href").length > 1 && $(link.getAttribute("href"));
  if (el) {
    e.preventDefault();
    scrollToEl(el);
  }
});

// ------------------------------------------------------------------ header
const hdr = $("#hdr");
const prog = $(".prog i");
const toTop = $(".fab-top");
const fab3d = $(".fab-3d");
let lastY = scrollY, maxY = root.scrollHeight - innerHeight;
// the length of the page is read when it changes, not on every scroll
new ResizeObserver(() => (maxY = root.scrollHeight - innerHeight)).observe(d.body);
const onScroll = () => {
  const y = scrollY;
  hdr.classList.toggle("solid", y > 24);
  if (!hdr.classList.contains("open") && !root.hasAttribute("data-ride")) hdr.classList.toggle("hide", y > 500 && y > lastY + 4 ? true : y < lastY - 4 ? false : hdr.classList.contains("hide"));
  lastY = y;
  prog?.style.setProperty("--p", maxY > 0 ? Math.min(1, y / maxY).toFixed(4) : 0);
  toTop?.classList.toggle("show", y > 900);
  fab3d?.classList.toggle("show", y > 420);
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();
toTop?.addEventListener("click", () => (lenis ? lenis.scrollTo(0, { duration: 1.2 }) : scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" })));

// current page in the nav
const inSite = (p) => p.slice(__BASE__.length); // the address below the folder the site is served from
const here = inSite(location.pathname).replace(/\/index\.html$/, "/").replace(/\.html$/, "");
$$(".nl").forEach((l) => {
  const p = inSite(new URL(l.href).pathname);
  if (p.length > 4 && here.startsWith(p.replace(/\/$/, ""))) l.setAttribute("aria-current", "true");
});

// services panel: hover on desktop, tap toggles too
const megaLi = $(".has-mega");
megaLi?.querySelector(".nl").addEventListener("click", (e) => {
  if (!FINE) {
    e.preventDefault();
    megaLi.classList.toggle("open");
  }
});
megaLi?.addEventListener("mouseenter", () => hdr.classList.add("open"));
megaLi?.addEventListener("mouseleave", () => hdr.classList.remove("open"));

// drawer
const burger = $(".burger");
const drawer = $("#drawer");
$$("li", drawer).forEach((li, i) => li.style.setProperty("--n", i));
const setDrawer = (open) => {
  drawer.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  burger.setAttribute("aria-expanded", String(open));
  hdr.classList.toggle("open", open);
  hdr.classList.remove("hide");
  root.style.overflow = open ? "hidden" : "";
  open ? lenis?.stop() : lenis?.start();
};
burger?.addEventListener("click", () => setDrawer(!drawer.classList.contains("open")));
addEventListener("keydown", (e) => e.key === "Escape" && (setDrawer(false), langw?.classList.remove("open"), megaLi?.classList.remove("open")));

// theme
const themeB = $(".theme-b");
const syncTheme = () => themeB?.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
themeB?.addEventListener("click", () => {
  const dark = root.dataset.theme !== "dark";
  store.set("fast-theme", dark ? "dark" : null);
  sweepTheme(
    themeB,
    () => {
      dark ? (root.dataset.theme = "dark") : delete root.dataset.theme;
      syncTheme();
    },
    RM,
  );
});
syncTheme();

// ---------------------------------------------------------------- language
// English and Arabic are real pages. Portuguese, German, French and Spanish are applied on top of
// the English page from a small dictionary that is fetched only when one of them is chosen.
const langw = $(".langw");
const langB = $(".lang-b");
langB?.addEventListener("click", () => {
  const open = langw.classList.toggle("open");
  langB.setAttribute("aria-expanded", String(open));
});
d.addEventListener("click", (e) => !e.target.closest(".langw") && langw?.classList.remove("open"));
const applyLang = async (code) => {
  try {
    const dict = await (await fetch(`${__BASE__}/static/i18n/${code}.json`)).json();
    $$("[data-en]").forEach((el) => {
      // a text without a translation goes back to English, never stays in the language shown before
      const to = dict[el.dataset.en] || el.dataset.en;
      if (el.textContent !== to) el.textContent = to;
    });
    root.lang = code;
    const c = $(".lang-c");
    if (c) c.textContent = code.toUpperCase();
    $$(".lang-o").forEach((o) => o.classList.toggle("on", o.dataset.lang === code));
    ScrollTrigger.refresh();
  } catch {}
};
$$("[data-lang]").forEach((b) =>
  b.addEventListener("click", () => {
    store.set("fast-lang4", b.dataset.lang);
    track("language_switch", { language: b.dataset.lang });
    if (root.lang === "ar") location.href = __BASE__ + inSite(location.pathname).replace(/^\/ar(\/|$)/, "/") + location.search;
    else applyLang(b.dataset.lang).then(() => langw.classList.remove("open"));
  }),
);
$$("[data-setlang]").forEach((l) => l.addEventListener("click", () => store.set("fast-lang4", null)));
const lang4 = store.get("fast-lang4");
const langReady = lang4 && root.lang === "en" ? applyLang(lang4) : Promise.resolve();

// ----------------------------------------------------------------- reveals
const io = new IntersectionObserver(
  (entries) => {
    const batch = entries.filter((e) => e.isIntersecting);
    batch.forEach((e, i) => {
      const el = e.target, delay = Math.min(i, 6) * 70;
      el.style.setProperty("--d", delay + "ms");
      el.classList.add("in");
      io.unobserve(el);
      // the sheet code on a section rule decodes itself as the line draws
      const code = !RM && el.classList.contains("rule") && $(".rule-code", el);
      if (code && code.textContent) gsap.to(code, { duration: 1.2, delay: 0.2, scrambleText: { text: code.textContent, chars: "upperCase", speed: 0.5 } });
      // once it has arrived the element goes back to its own transitions (hover, tilt)
      if (el.hasAttribute("data-r")) setTimeout(() => el.removeAttribute("data-r"), 1300 + delay);
    });
  },
  { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
);
$$("[data-r], .photo, .ftr-word").forEach((el) => io.observe(el));
$$(".ftr-word i, .live-l li").forEach((el) => el.style.setProperty("--i", [...el.parentNode.children].indexOf(el)));

const splitAll = () => {
  $$("[data-split]").forEach((el) => {
    // a heading that arrived with a page transition is already in place
    if (RM || (root.classList.contains("vt-in") && el.closest(".hero"))) return el.classList.add("ready");
    try {
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        linesClass: "split-line",
        autoSplit: true,
        onSplit: (self) => {
          el.classList.add("ready");
          return gsap.from(self.lines, { yPercent: 115, duration: 1.05, ease: "power4.out", stagger: 0.09, scrollTrigger: { trigger: el, start: "top 92%", once: true } });
        },
      });
    } catch {
      el.classList.add("ready");
    }
  });
};
Promise.all([d.fonts?.ready ?? Promise.resolve(), langReady]).then(splitAll);

// counters
$$("[data-count]").forEach((el) => {
  if (RM) return;
  const to = +el.dataset.count;
  const suffix = el.dataset.suffix || "";
  const o = { v: 0 };
  gsap.to(o, { v: to, duration: 1.8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true }, onUpdate: () => (el.textContent = Math.round(o.v) + suffix) });
});

// ------------------------------------------------------- pointer: tilt etc.
if (FINE && !RM) {
  $$("[data-tilt]").forEach((el) => {
    const max = +(el.dataset.tilt || 7);
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add("tilting");
      el.style.setProperty("--ry", ((px - 0.5) * 2 * max).toFixed(2) + "deg");
      el.style.setProperty("--rx", ((0.5 - py) * 2 * max).toFixed(2) + "deg");
      el.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
      el.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
      el.style.setProperty("--go", "1");
    });
    el.addEventListener("pointerleave", () => {
      el.classList.remove("tilting");
      for (const v of ["--rx", "--ry"]) el.style.setProperty(v, "0deg");
      el.style.setProperty("--go", "0");
    });
  });
  $$("[data-mag]").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px");
      el.style.setProperty("--my", ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + "px");
    });
    el.addEventListener("pointerleave", () => {
      el.style.setProperty("--mx", "0px");
      el.style.setProperty("--my", "0px");
    });
  });
  // cursor ring
  const cur = $(".cur");
  const label = $(".cur-r b");
  root.classList.add("has-cur");
  let cx = 0, cy = 0, tx = 0, ty = 0;
  addEventListener("pointermove", (e) => {
    tx = e.clientX;
    ty = e.clientY;
    cur.classList.add("on");
    const big = e.target.closest?.("[data-cursor]");
    const link = !big && e.target.closest?.("a,button,summary,[role=button]");
    // the X-ray lens is its own pointer
    cur.classList.toggle("off", !!e.target.closest?.("canvas[data-lens]"));
    cur.classList.toggle("big", !!big);
    cur.classList.toggle("link", !!link);
    if (big) label.textContent = big.dataset.cursor;
  });
  d.addEventListener("pointerleave", () => cur.classList.remove("on"));
  gsap.ticker.add(() => {
    cx += (tx - cx) * 0.2;
    cy += (ty - cy) * 0.2;
    cur.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`;
  });
}

// ----------------------------------------------------- page-to-page
initTransitions({ reduced: RM });
if (!RM && !window.FAST_VT) {
  d.addEventListener("click", (e) => {
    const l = e.target.closest("a[href]");
    if (!l || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (l.target === "_blank" || l.hasAttribute("download")) return;
    const url = new URL(l.href, location.href);
    if (url.origin !== location.origin || /\.(pdf|zip|jpg|png|webp)$/i.test(url.pathname)) return;
    if (/^\/(fast-trading|fast-link)\//.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    e.preventDefault();
    try {
      sessionStorage.setItem("fast-pt", "1");
    } catch {}
    root.classList.add("pt-out");
    setTimeout(() => (location.href = url.href), 450);
  });
  addEventListener("pageshow", (e) => e.persisted && root.classList.remove("pt-out", "pt-in"));
  if (root.classList.contains("pt-in")) setTimeout(() => root.classList.remove("pt-in"), 640);
}
$$('a[href*="/3d/"]').forEach((l) => l.addEventListener("click", () => track("view_3d_click", { from: location.pathname, to: new URL(l.href).hash || "#arrival" })));

// ------------------------------------------------------------ 3D holograms
const holos = $$("[data-holo]");
const idle = (ms) => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: ms }) : setTimeout(r, ms / 2)));
if (holos.length) {
  const done = new Set();
  let line = Promise.all([d.fonts?.ready, langReady, window.FAST_VTD]).then(() => idle(500)); // the words and the page transition come first
  const mount = (c) => {
    if (done.has(c)) return;
    done.add(c);
    hio.unobserve(c);
    line = line
      .then(() => import("./holo.js"))
      .then((m) => m.mount(c, { reduced: RM }))
      .catch((err) => {
        console.warn("3D view unavailable:", err);
        c.classList.add("failed");
        c.closest(".rig")?.classList.add("no3d");
        c.dispatchEvent(new CustomEvent("holo:failed", { bubbles: true }));
      });
  };
  const hio = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && mount(e.target)), { rootMargin: "700px" });
  holos.forEach((c) => hio.observe(c));
  // scenes further down are prepared while nothing else is going on, not in the middle of a scroll
  addEventListener("load", () => setTimeout(() => holos.slice(1).forEach((c) => idle(3000).then(() => mount(c))), 2600));
}
const send = (canvas, name, detail) => {
  if (!canvas) return;
  (canvas.now ||= {})[name] = detail; // read by a scene that loads later than the page speaks
  canvas.dispatchEvent(new CustomEvent(name, { detail }));
};

// home: the floor list drives the tower
const floors = $$(".floor").sort((p, q) => p.dataset.floor - q.dataset.floor);
if (floors.length) {
  const tower = $('[data-holo="tower"]'), run = $("#run"), end = $(".dir-end");
  const hudNo = $("#hudNo"), hudName = $("#hudName");
  const hud0 = hudName?.textContent;
  let active = -1, ended = false;
  const setActive = (i) => {
    if (i === active) return;
    active = i;
    floors.forEach((f, n) => f.classList.toggle("on", n === i));
    send(tower, "holo:active", { index: i });
    const f = floors[i];
    if (hudNo) {
      hudNo.textContent = f ? String(i + 1).padStart(2, "0") : "00";
      hudName.textContent = f ? $(".floor-t", f).textContent : hud0;
      hudNo.style.setProperty("--hud", f ? getComputedStyle(f).getPropertyValue("--ac") : "");
    }
  };
  const deck = initDeck({ tower, run, floors, end, setActive, send, scrollY: (y) => scrollTo({ top: y, behavior: RM ? "auto" : "smooth" }), RM });
  // past the last service the building closes and stands whole for a screen before the page moves on
  const setEnd = (on) => ((ended = on), run.classList.toggle("at-end", on));
  const fio = new IntersectionObserver(
    (entries) => {
      if (deck.on) return;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        setEnd(e.target === end);
        setActive(ended ? -1 : +e.target.dataset.floor);
      }
    },
    { rootMargin: "-46% 0px -46% 0px" },
  );
  [...floors, end].forEach((f) => fio.observe(f));
  ScrollTrigger.create({ trigger: ".hero--home", start: "top top", end: "bottom 55%", onEnterBack: () => !deck.on && setActive(-1) });
  floors.forEach((f, i) => f.addEventListener("pointerenter", () => FINE && !ended && !deck.on && setActive(i)));
  // picking a floor on the building brings its entry into view
  tower?.addEventListener("tower:pick", (e) => {
    const i = e.detail.index, f = floors[i];
    if (!f) return;
    if (deck.on) return deck.go(i);
    const y = f.getBoundingClientRect().top + scrollY - (innerHeight - f.offsetHeight) / 2;
    lenis ? lenis.scrollTo(y, { duration: 1.3 }) : scrollTo({ top: y, behavior: RM ? "auto" : "smooth" });
    setEnd(false);
    setActive(i);
  });
}
initPhone({ RM });

// globe: partner / office buttons spin it to the place
$$("[data-globe-go]").forEach((b) =>
  b.addEventListener("click", () => {
    $$("[data-globe-go]").forEach((x) => x.classList.toggle("on", x === b));
    send($('[data-holo="globe"]'), "holo:go", { index: +b.dataset.globeGo });
  }),
);
$$("[data-globe-go]").forEach((b) => FINE && b.addEventListener("pointerenter", () => send($('[data-holo="globe"]'), "holo:go", { index: +b.dataset.globeGo })));
// left alone, the globe tours the places by itself and the matching card lights up
$('[data-holo="globe"]')?.addEventListener("holo:at", (e) => $$("[data-globe-go]").forEach((x) => x.classList.toggle("on", +x.dataset.globeGo === e.detail.index)));

// ----------------------------------------------------------- ambient canvas
$$("[data-ambient]").forEach((c) => !RM && ambient(c, c.dataset.ambient));

// ---------------------------------------------- service page: sticky jumper
const jump = $(".jump");
if (jump) {
  const links = $$("a[href^='#']", jump);
  const map = new Map(links.map((l) => [$(l.getAttribute("href")), l]));
  const jio = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) links.forEach((l) => l.classList.toggle("on", l === map.get(e.target)));
    },
    { rootMargin: "-40% 0px -55% 0px" },
  );
  map.forEach((_, sec) => sec && jio.observe(sec));
}

// approach line fills as it scrolls through, lighting each step it reaches
$$(".steps").forEach((el) => {
  const items = $$("li", el);
  if (RM) return el.style.setProperty("--fill", 1);
  ScrollTrigger.create({
    trigger: el,
    start: "top 78%",
    end: "bottom 52%",
    scrub: true,
    onUpdate: (s) => {
      el.style.setProperty("--fill", s.progress.toFixed(3));
      items.forEach((li, i) => li.classList.toggle("lit", s.progress > (i + 0.08) / items.length));
    },
  });
});

// ------------------------------------------------ scroll-driven movement
if (!RM) {
  // covers: text and model drift apart as the page leaves, the photo pushes in
  $$(".hero").forEach((h) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: h, start: "top top", end: "bottom top", scrub: true } });
    const inner = $(".hero-in", h), img = $(".hero-bg img", h), holo = $(".hero-holo", h), foot = $(".hero-foot", h);
    if (inner) tl.to(inner, { yPercent: 12, opacity: 0.3, ease: "none" }, 0);
    if (img) tl.fromTo(img, { scale: 1.02 }, { scale: 1.18, yPercent: 5, ease: "none" }, 0);
    if (holo) tl.to(holo, { yPercent: 9, ease: "none" }, 0);
    if (foot) tl.to(foot, { opacity: 0, ease: "none", duration: 0.3 }, 0);
  });
  // photos drift inside their frames
  $$(".photo img").forEach((img) => gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: { trigger: img.closest(".photo"), start: "top bottom", end: "bottom top", scrub: true } }));
  // big numerals and the footer wordmark slide a little against the scroll
  // the vision and the mission are lit word by word, and the skyline draws itself
  const drive = (el, start, end) => {
    el.style.setProperty("--k", 0);
    ScrollTrigger.create({ trigger: el, start, end, scrub: 0.6, animation: gsap.fromTo(el, { "--k": 0 }, { "--k": 1, ease: "none" }) });
  };
  $$(".vm-t").forEach((p) => drive(p, "top 82%", "bottom 48%"));
  $$(".cta").forEach((s) => {
    const sky = $(".sky", s);
    sky && ScrollTrigger.create({ trigger: s, start: "top 60%", end: "bottom 96%", scrub: 0.6, animation: gsap.fromTo(sky, { "--k": 0 }, { "--k": 1, ease: "none" }) });
  });
  $$(".ftr-word").forEach((w) => gsap.fromTo(w, { xPercent: -3 }, { xPercent: 3, ease: "none", scrollTrigger: { trigger: w, start: "top bottom", end: "bottom top", scrub: true } }));

  // marquees: speed and lean follow how fast the page is being scrolled, and reverse when scrolling up
  const marqs = $$(".marq-t").map((el) => ({ el, x: 0, half: 0, big: el.parentNode.classList.contains("marq--big"), speed: +(el.parentNode.dataset.speed || 46) }));
  if (marqs.length) {
    root.classList.add("js-marq");
    const measure = () => marqs.forEach((m) => (m.half = m.el.scrollWidth / 2));
    measure();
    addEventListener("resize", measure);
    addEventListener("load", measure);
    d.fonts?.ready.then(measure);
    // a band that is off screen stands still: moving it would cost every frame a new layout
    const seen = new IntersectionObserver((es) => es.forEach((e) => (marqs.find((m) => m.el.parentNode === e.target).on = e.isIntersecting)), { rootMargin: "120px" });
    marqs.forEach((m) => seen.observe(m.el.parentNode));
    let ly = scrollY, vel = 0, dir = 1;
    gsap.ticker.add((_, ms) => {
      if (!marqs.some((m) => m.on)) return void (ly = scrollY);
      const dt = Math.min(0.05, ms / 1000) || 0.016;
      const dy = scrollY - ly;
      ly = scrollY;
      vel += (Math.max(-2600, Math.min(2600, dy / dt)) - vel) * 0.08;
      if (Math.abs(vel) > 40) dir = vel > 0 ? 1 : -1;
      for (const m of marqs) {
        if (!m.half || !m.on) continue;
        m.x = (((m.x + (m.speed * dir + vel * 0.55) * dt) % m.half) + m.half) % m.half;
        m.el.style.transform = `translate3d(${(-m.x).toFixed(1)}px,0,0)${m.big ? ` skewX(${(-vel * 0.006).toFixed(2)}deg)` : ""}`;
      }
    });
  }
}
// the drawing grid on a cover brightens around the pointer
if (FINE)
  $$(".hero").forEach((h) => {
    const grid = $(".hero-grid", h);
    if (!grid) return;
    h.addEventListener("pointermove", (e) => {
      const r = grid.getBoundingClientRect();
      grid.style.setProperty("--sx", (e.clientX - r.left).toFixed(0) + "px");
      grid.style.setProperty("--sy", (e.clientY - r.top).toFixed(0) + "px");
    });
    h.addEventListener("pointerleave", () => grid.style.setProperty("--sx", "-999px"));
  });

// gallery rail: drag to scroll, velocity tilts the cards, click opens the lightbox
$$(".rail").forEach((rail) => {
  let down = false, sx = 0, sl = 0, moved = 0, last = 0, v = 0;
  rail.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    down = true;
    sx = e.clientX;
    sl = rail.scrollLeft;
    moved = 0;
    rail.classList.add("drag");
  });
  addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - sx;
    moved = Math.max(moved, Math.abs(dx));
    rail.scrollLeft = sl - dx;
  });
  addEventListener("pointerup", () => {
    down = false;
    rail.classList.remove("drag");
  });
  rail.addEventListener("click", (e) => moved > 6 && (e.preventDefault(), e.stopPropagation()), true);
  const glc = !RM && FINE && rail.parentElement.querySelector(".rail-gl");
  if (glc)
    new IntersectionObserver(
      ([e], o) => {
        if (!e.isIntersecting) return;
        o.disconnect();
        try {
          shaderRail(rail, glc);
        } catch {}
      },
      { rootMargin: "500px" },
    ).observe(rail);
  if (!RM)
    gsap.ticker.add(() => {
      const x = rail.scrollLeft;
      v += ((x - last) * 0.5 - v) * 0.12;
      last = x;
      rail.style.setProperty("--skew", Math.max(-14, Math.min(14, v)).toFixed(2) + "deg");
    });
});
const lb = $("#lightbox");
if (lb) {
  const img = $("img", lb);
  const shots = $$("[data-lb]");
  let idx = 0;
  const show = (i) => {
    idx = (i + shots.length) % shots.length;
    img.src = shots[idx].dataset.lb;
    img.alt = $("img", shots[idx])?.alt || "";
    $(".lb-n", lb).textContent = `${idx + 1} / ${shots.length}`;
  };
  shots.forEach((s, i) =>
    s.addEventListener("click", (e) => {
      e.preventDefault();
      show(i);
      lb.showModal();
      lenis?.stop();
    }),
  );
  $(".lb-prev", lb).addEventListener("click", () => show(idx - 1));
  $(".lb-next", lb).addEventListener("click", () => show(idx + 1));
  $(".lb-x", lb).addEventListener("click", () => lb.close());
  lb.addEventListener("click", (e) => e.target === lb && lb.close());
  lb.addEventListener("close", () => lenis?.start());
  lb.addEventListener("keydown", (e) => (e.key === "ArrowRight" ? show(idx + 1) : e.key === "ArrowLeft" ? show(idx - 1) : 0));
}

initForm({ lenis, scrollToEl, track });
initTurntables(RM);
initRing(RM);
initMegaPreview();
initSearch({ lenis, track });
initEnquiry({ track });

window.__fastReady = true;
