// Interactive tools: site search, the enquiry list, turntable cards and page transitions.
const d = document, root = d.documentElement;
const $ = (s, c = d) => c.querySelector(s);
const $$ = (s, c = d) => [...c.querySelectorAll(s)];
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
const AR = root.lang === "ar";

// ------------------------------------------------------------ page-to-page: the card becomes the page
/** Names the clicked card's picture so the browser flies it into the next page's cover. */
export function initTransitions({ reduced }) {
  if (!window.FAST_VT || reduced) return;
  let card = null;
  d.addEventListener("click", (e) => (card = e.target.closest("[data-svc]")), true);
  addEventListener("pageswap", (e) => {
    if (!e.viewTransition) return;
    const to = e.activation?.entry?.url || "";
    const pic = $(".rig-poster");
    if (pic) pic.style.viewTransitionName = "none";
    if (!card || !to.includes("/services/")) return;
    const img = $(".tt", card);
    if (img) img.style.viewTransitionName = "eq-media";
  });
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    $$('[style*="view-transition-name"]').forEach((el) => (el.style.viewTransitionName = ""));
  });
}

/** Light <-> dark sweeps out of the button in a circle. */
export function sweepTheme(button, apply, reduced) {
  if (!d.startViewTransition || reduced) return apply();
  const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  root.style.setProperty("--tx", x + "px");
  root.style.setProperty("--ty", y + "px");
  root.style.setProperty("--tr", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px");
  root.classList.add("vt-theme");
  const vt = d.startViewTransition(apply);
  vt.finished.finally(() => root.classList.remove("vt-theme"));
}

// ------------------------------------------------------------ turntable cards
/** Equipment renders that turn and open: with the pointer on a desktop, with the scroll on a phone. */
export function initTurntables(reduced) {
  if (reduced) return;
  const N = 20, COLS = 5;
  for (const tt of $$(".tt[data-tt]")) {
    const host = tt.closest("[data-svc]") || tt, sheet = $("i", tt);
    let want = 0, at = 0, raf = 0, ready = false, asked = false;
    const draw = () => {
      raf = 0;
      at += (want - at) * 0.16;
      if (Math.abs(want - at) < 0.02) at = want;
      const f = Math.round(at);
      sheet.style.backgroundPosition = `${((f % COLS) / (COLS - 1)) * 100}% ${(Math.floor(f / COLS) / (N / COLS - 1)) * 100}%`;
      tt.classList.toggle("spin", ready && at > 0.01);
      if (at !== want) raf = requestAnimationFrame(draw);
    };
    const to = (v) => {
      want = v;
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const load = () => {
      if (asked) return;
      asked = true;
      const im = new Image();
      im.onload = () => ((sheet.style.backgroundImage = `url(${im.src})`), (ready = true), draw());
      im.src = tt.dataset.tt;
    };
    if (FINE) {
      host.addEventListener("pointerenter", load);
      host.addEventListener("pointermove", (e) => {
        const r = host.getBoundingClientRect();
        to(1 + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (N - 2));
      });
      host.addEventListener("pointerleave", () => to(0));
    } else {
      let on = false;
      const step = () => {
        if (!on) return;
        const r = host.getBoundingClientRect();
        to(Math.min(1, Math.max(0, (innerHeight * 0.8 - r.top) / (innerHeight * 0.62))) * (N - 1));
      };
      new IntersectionObserver(([e]) => ((on = e.isIntersecting), on && (load(), step()))).observe(host);
      addEventListener("scroll", step, { passive: true });
    }
  }
}

/** All nine machines on a ring: it turns by itself, by dragging and with the keyboard. */
export function initRing(reduced) {
  const ring = $("#ring");
  if (!ring) return;
  const items = $$(".ring-i", ring), n = items.length, step = (Math.PI * 2) / n;
  let a = 0, to = 0, vel = 0, drag = null, over = false, moved = 0, raf = 0, last = 0, front = -1;
  const place = () => {
    const w = ring.clientWidth, h = ring.clientHeight, rx = w * (w > 700 ? 0.325 : 0.37);
    let best = 0, bz = -9;
    items.forEach((el, i) => {
      const t = a + i * step, z = Math.cos(t), x = Math.sin(t) * rx, f = (z + 1) / 2, k = 0.5 + 0.5 * Math.pow(f, 1.4);
      if (z > bz) (bz = z), (best = i);
      el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${(z * h * 0.15 - h * 0.04).toFixed(1)}px) scale(${k.toFixed(3)})`;
      el.style.zIndex = Math.round((z + 1) * 50);
      el.style.opacity = (0.28 + 0.72 * Math.pow(f, 1.2)).toFixed(2);
    });
    if (best !== front) items.forEach((el, i) => el.classList.toggle("front", i === (front = best)));
  };
  const frame = (t) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    if (!drag) {
      to += vel * dt * 34;
      vel *= Math.exp(-dt * 5);
      if (!over && Math.abs(vel) < 0.001) to -= dt * 0.2;
    }
    a += (to - a) * (1 - Math.exp(-dt * 9));
    place();
  };
  place();
  addEventListener("resize", place);
  ring.addEventListener("pointerenter", () => (over = FINE));
  ring.addEventListener("pointerleave", () => (over = false));
  ring.addEventListener("pointerdown", (e) => ((drag = { x: e.clientX }), (moved = 0)));
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    moved += Math.abs(dx);
    vel = dx * 0.0045;
    to += vel;
    if (reduced) (a = to), place();
  });
  const end = () => (drag = null);
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
  ring.addEventListener("click", (e) => moved > 6 && (e.preventDefault(), e.stopPropagation()), true);
  items.forEach((el, i) =>
    el.addEventListener("focus", () => {
      if (drag) return;
      to = -i * step + Math.round((a + i * step) / (Math.PI * 2)) * Math.PI * 2;
      if (reduced) (a = to), place();
    }),
  );
  if (!reduced)
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(frame);
    }).observe(ring);
}

/** The services panel shows the equipment of whichever service is pointed at. */
export function initMegaPreview() {
  const box = $(".mega-prev");
  if (!box) return;
  const imgs = $$("img", box);
  const show = (k) =>
    imgs.forEach((i) => {
      if (i.dataset.k === k && !i.src) i.src = i.dataset.src;
      i.classList.toggle("on", i.dataset.k === k);
    });
  const li = $(".has-mega");
  li.addEventListener("pointerenter", () => !$("img.on", box) && show("mech"));
  $$("[data-prev]").forEach((l) => {
    l.addEventListener("pointerenter", () => show(l.dataset.prev));
    l.addEventListener("focus", () => show(l.dataset.prev));
  });
}

// ------------------------------------------------------------ search (Ctrl or Cmd + K)
const fold = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");
export function initSearch({ lenis, track }) {
  const dlg = $("#cmdk");
  if (!dlg) return;
  const q = $("#cmdkQ"), out = $("#cmdkR"), btn = $(".search-b");
  let rows = null, glyph = {}, sel = 0, shown = [];
  const load = async () => {
    if (rows) return;
    const j = await (await fetch(`${__BASE__}/static/search-${AR ? "ar" : "en"}.json`)).json();
    glyph = j.glyph;
    rows = j.rows.map((r) => ({ ...r, h: fold(r.t), hk: fold(r.k) }));
  };
  const score = (r, words) => {
    let s = 0;
    for (const w of words) {
      const i = r.h.indexOf(w);
      if (i === 0) s += 12;
      else if (i > 0) s += r.h[i - 1] === " " ? 9 : 4;
      else if (r.hk.includes(w)) s += 2.5;
      else return 0;
    }
    return s - r.t.length * 0.012;
  };
  const mark = () => {
    $$("a", out).forEach((el, i) => el.setAttribute("aria-selected", String(i === sel)));
    $$("a", out)[sel]?.scrollIntoView({ block: "nearest" });
  };
  const draw = () => {
    if (!rows) return;
    const words = fold(q.value.trim()).split(/\s+/).filter(Boolean);
    const list = words.length
      ? rows.map((r, i) => ({ r, s: score(r, words), i })).filter((o) => o.s > 0).sort((x, y) => y.s - x.s || x.i - y.i).slice(0, 14).map((o) => o.r)
      : rows.filter((r) => r.i && !r.u.includes("#")).concat(rows.filter((r) => !r.i).slice(0, 8));
    shown = list;
    sel = 0;
    out.textContent = "";
    if (!list.length) {
      const p = d.createElement("p");
      p.className = "cmdk-none";
      p.textContent = out.dataset.none;
      return out.append(p);
    }
    let g = "";
    for (const r of words.length ? [...list].sort((x, y) => list.findIndex((z) => z.g === x.g) - list.findIndex((z) => z.g === y.g)) : list) {
      if (r.g !== g) {
        const h = d.createElement("p");
        h.className = "mono cmdk-g";
        h.textContent = g = r.g;
        out.append(h);
      }
      const l = d.createElement("a");
      l.href = r.u;
      l.setAttribute("role", "option");
      if (/\.pdf$/.test(r.u)) l.target = "_blank";
      const ic = d.createElement("i"), t = d.createElement("span");
      ic.innerHTML = glyph[r.i] || '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2.500H6.500a2 2 0 00-2 2v15a2 2 0 002 2h11a2 2 0 002-2V8L14 2.500zM14 2.500V8h5.500"/></svg>';
      t.textContent = r.t;
      l.append(ic, t);
      out.append(l);
    }
    mark();
  };
  const open = async () => {
    if (dlg.open) return;
    dlg.showModal();
    lenis?.stop();
    q.value = "";
    q.focus();
    track("search_open");
    try {
      await load();
    } catch {}
    draw();
  };
  btn?.addEventListener("click", open);
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      dlg.open ? dlg.close() : open();
    } else if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(d.activeElement?.tagName || "")) {
      e.preventDefault();
      open();
    }
  });
  q.addEventListener("input", draw);
  dlg.addEventListener("keydown", (e) => {
    const n = $$("a", out).length;
    // a search box would only clear itself on Escape
    if (e.key === "Escape") {
      e.preventDefault();
      return dlg.close();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + n) % Math.max(1, n);
      mark();
    } else if (e.key === "Enter" && d.activeElement === q) {
      e.preventDefault();
      $$("a", out)[sel]?.click();
    }
  });
  dlg.addEventListener("click", (e) => (e.target === dlg || e.target.closest("a")) && dlg.close());
  dlg.addEventListener("close", () => lenis?.start());
}

// ------------------------------------------------------------ the enquiry list
const KEY = "fast-rfq";
const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};
const write = (v) => {
  try {
    v.length ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY);
  } catch {}
};
/** Scope lines a visitor has picked, kept for this visit and written into the contact form's message. */
export function initEnquiry({ track }) {
  const dock = $("#rfq");
  let list = read();
  const picks = $$("[data-rfq]"), svc = $("[data-rfq-svc]")?.dataset.rfqSvc || "";
  const has = (t, s) => list.findIndex((q) => q.t === t && q.s === s);
  const msg = $("#fMessage");
  if (msg) {
    if (msg.form?.classList.contains("sent")) write((list = []));
    if (list.length && !msg.value) {
      const by = {};
      list.forEach((q) => (by[q.s] ||= []).push(q.t));
      msg.value = `${msg.dataset.rfqLabel}\n${Object.entries(by).map(([s, t]) => `${s}: ${t.join(", ")}`).join("\n")}\n\n`;
      const note = $(".rfq-note");
      if (note) note.hidden = false;
    }
    return;
  }
  if (!dock) return;
  const ul = $("ul", dock), num = $(".rfq-n b", dock), tog = $(".rfq-n", dock);
  const draw = (bump) => {
    dock.hidden = !list.length;
    num.textContent = list.length;
    if (bump) {
      num.classList.remove("bump");
      void num.offsetWidth;
      num.classList.add("bump");
    }
    ul.textContent = "";
    for (const q of list) {
      const li = d.createElement("li"), t = d.createElement("span"), s = d.createElement("small"), x = d.createElement("button");
      t.textContent = q.l || q.t;
      s.textContent = q.sl || q.s;
      x.type = "button";
      x.textContent = "×";
      x.setAttribute("aria-label", `${ul.dataset.remove}: ${q.l || q.t}`);
      x.addEventListener("click", () => toggle(q));
      li.append(t, s, x);
      ul.append(li);
    }
    picks.forEach((b) => b.setAttribute("aria-pressed", String(has(b.dataset.rfq, svc) >= 0)));
  };
  const toggle = (q) => {
    const i = has(q.t, q.s);
    i >= 0 ? list.splice(i, 1) : list.push(q);
    write(list);
    draw(i < 0);
    if (!list.length) open(false);
  };
  const open = (v) => {
    dock.classList.toggle("open", v);
    tog.setAttribute("aria-expanded", String(v));
  };
  // the whole line listens: while the bar is turning the pointer may be between its faces
  picks.forEach((b) =>
    (b.closest("li") || b).addEventListener("click", () => {
      const l = $(".bar-f b", b).textContent, sl = $(".jump-k b")?.textContent || svc;
      toggle({ t: b.dataset.rfq, s: svc, l, sl });
      if (has(b.dataset.rfq, svc) >= 0) track("enquiry_add", { item: b.dataset.rfq });
    }),
  );
  tog.addEventListener("click", () => open(!dock.classList.contains("open")));
  $(".rfq-x", dock).addEventListener("click", () => {
    write((list = []));
    draw();
    open(false);
  });
  draw();
}
