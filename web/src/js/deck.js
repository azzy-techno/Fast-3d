// Phones and small tablets: the services as a deck of cards under the pinned tower, and side-swipe rows.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SMALL = matchMedia("(max-width: 1000px)");

/**
 * Scrolling deals the cards one by one and opens the matching level; swiping a card or tapping a level of the
 * building goes straight to one. The tenth card is the closed building with its address.
 */
export function initDeck({ tower, run, floors, end, setActive, send, scrollY: glide, RM }) {
  const root = document.documentElement, shaft = $(".floors", run), el = $(".deck", run), kick = $(".hero--home .kicker", run);
  const cards = [...floors, end], N = cards.length, rtl = root.dir === "rtl";
  const api = { on: false, go: () => {} };
  if (!el) return api;
  let rideT = 0, at = -2, aim = -1, aimT = 0, failed = false, told = "";

  // everything is measured once, and again when the page changes size; never while a finger is scrolling
  const geo = { top: 0, room: 1, pad: 88, tall: 800, hero: 400, h: cards.map(() => 300) };
  const box = () => ({ top: geo.top - scrollY, room: geo.room });
  const place = (i) => {
    cards.forEach((c, n) => {
      c.style.setProperty("--d", clamp(n - i, 0, 3));
      c.style.height = geo.h[Math.min(n, i)] + "px"; // the pile behind takes the height of the card on top
      c.classList.toggle("past", n < i);
      c.classList.toggle("top", n === i);
    });
  };
  const btns = $(".hero--home .btns", run);
  const refit = () => {
    if (!api.on) return;
    cards.forEach((c) => (c.style.height = "auto"));
    geo.h = cards.map((c) => c.offsetHeight);
    // the headline and its button end just above the bottom bar, however many lines the language needs
    if (kick && btns) run.style.setProperty("--first", Math.round(btns.getBoundingClientRect().bottom - kick.getBoundingClientRect().top) + "px");
    geo.top = shaft.getBoundingClientRect().top + scrollY;
    geo.room = Math.max(1, shaft.offsetHeight - el.offsetHeight);
    geo.tall = el.clientHeight;
    geo.pad = parseFloat(getComputedStyle(el).paddingBottom);
    geo.hero = kick ? kick.getBoundingClientRect().top + scrollY - 12 : innerHeight / 2;
    place(Math.max(0, at));
    told = "";
    sync();
  };
  const show = (i) => {
    if (i === at) return;
    at = i;
    place(Math.max(0, i));
    setActive(i === N - 1 ? -1 : i);
    run.classList.toggle("at-end", i === N - 1);
    tell(i >= 0);
  };
  // tells the tower which strip of the screen it may fill
  const tell = (near) => {
    const side = innerWidth > innerHeight && innerHeight < 560;
    const d = { on: near, side, hero: [66, geo.hero], deck: [48, geo.tall - geo.pad - geo.h[Math.max(0, at)] - 26] };
    const key = JSON.stringify(d);
    if (key !== told) (told = key), send(tower, "holo:room", d);
  };
  const sync = () => {
    if (!api.on) return;
    const { top, room } = box(), near = top < innerHeight * 0.45;
    tell(near);
    run.classList.toggle("in-deck", near);
    const i = near ? clamp(Math.floor((-top / room) * N), 0, N - 1) : -1;
    if (aim >= 0) {
      if (i !== aim && performance.now() < aimT) return;
      aim = -1;
    }
    show(i);
  };
  api.go = (i) => {
    i = clamp(i, 0, N - 1);
    const { top, room } = box(), y = scrollY + top + (room * (i + 0.5)) / N;
    if (top <= 1 && -top <= room + 1) {
      // everything is pinned: only the card and the floor move, and the header stays as it is
      root.setAttribute("data-ride", "");
      scrollTo({ top: y, behavior: "instant" });
      clearTimeout(rideT);
      rideT = setTimeout(() => root.removeAttribute("data-ride"), 160);
    } else {
      aim = i;
      aimT = performance.now() + 2600;
      glide(y);
    }
    show(i);
  };
  const mode = () => {
    const on = SMALL.matches && !RM && !failed;
    if (on === api.on) return refit();
    api.on = on;
    root.classList.toggle("deck-on", on);
    at = -2;
    told = "";
    if (on) refit();
    else {
      run.classList.remove("in-deck", "at-end");
      cards.forEach((c) => (c.classList.remove("past", "top"), (c.style.height = "")));
      setActive(-1);
    }
    dispatchEvent(new Event("resize"));
  };

  addEventListener("touchstart", () => (aim = -1), { passive: true }); // a finger on the glass ends any ride in progress

  // ---- swipe a card away, or pull the last one back
  let drag = null, swiped = 0;
  el.addEventListener("pointerdown", (e) => {
    const c = api.on && e.target.closest(".floor, .dir-end");
    drag = c ? { c, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, go: false } : null;
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    if (!drag.go && Math.abs(drag.dx) > 9 && Math.abs(drag.dx) > Math.abs(e.clientY - drag.y)) {
      drag.go = true;
      drag.c.classList.add("held");
    }
    if (drag.go) drag.c.style.setProperty("--x", drag.dx + "px");
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { c, dx, t, go } = drag;
    drag = null;
    c.classList.remove("held");
    c.style.removeProperty("--x");
    if (!go || e.type === "pointercancel") return;
    swiped = performance.now();
    if (Math.abs(dx) > 64 || Math.abs(dx) / (swiped - t) > 0.45) api.go(at + (dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
  };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  el.addEventListener("click", (e) => performance.now() - swiped < 350 && (e.preventDefault(), e.stopPropagation()), true);
  el.addEventListener("dragstart", (e) => e.preventDefault());
  // a card reached with the keyboard or a screen reader comes to the top
  el.addEventListener("focusin", (e) => {
    const i = cards.indexOf(e.target.closest(".floor, .dir-end"));
    if (api.on && i >= 0 && i !== at) api.go(i);
  });

  tower?.addEventListener("holo:failed", () => ((failed = true), mode()));
  SMALL.addEventListener("change", mode);
  addEventListener("resize", refit);
  new ResizeObserver(refit).observe(run);
  document.fonts?.ready.then(refit);
  new MutationObserver(() => requestAnimationFrame(refit)).observe(root, { attributes: true, attributeFilter: ["lang"] });
  addEventListener("scroll", sync, { passive: true });
  mode();
  return api;
}

/** Rows that swipe sideways get a small position bar; the footer lists fold up. */
export function initPhone() {
  $$("[data-swipe]").forEach((row) => {
    const bar = document.createElement("div");
    bar.className = "swb";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = "<i></i>";
    row.after(bar);
    const upd = () => {
      const max = row.scrollWidth - row.clientWidth;
      bar.classList.toggle("show", max > 12);
      bar.style.setProperty("--w", (row.clientWidth / row.scrollWidth).toFixed(3));
      bar.style.setProperty("--p", max > 0 ? clamp(Math.abs(row.scrollLeft) / max, 0, 1).toFixed(3) : 0);
    };
    row.addEventListener("scroll", upd, { passive: true });
    new ResizeObserver(upd).observe(row);
    upd();
  });
  const narrow = matchMedia("(max-width: 720px)");
  $$(".ftr-col").forEach((col) => {
    const h = $("h3", col), ul = $("ul", col);
    if (!h || !ul) return;
    const set = (open) => {
      col.classList.toggle("open", open);
      h.setAttribute("aria-expanded", String(open));
    };
    const fold = () => {
      col.classList.toggle("fold", narrow.matches);
      if (narrow.matches) {
        h.setAttribute("role", "button");
        h.tabIndex = 0;
        set(false);
      } else ["role", "tabindex", "aria-expanded"].forEach((k) => h.removeAttribute(k));
    };
    h.addEventListener("click", () => narrow.matches && set(!col.classList.contains("open")));
    h.addEventListener("keydown", (e) => narrow.matches && ["Enter", " "].includes(e.key) && (e.preventDefault(), set(!col.classList.contains("open"))));
    narrow.addEventListener("change", fold);
    fold();
  });
}
