import { PerspectiveCamera, Vector3 } from "three";

/** `call`: the name of a part, with a leader line, instead of a pin that leads to a stop. */
export type LabelDef = { pos: Vector3; text: string; index: number; call?: boolean };

const v = new Vector3();
type Item = { def: LabelDef; el: HTMLElement; line: HTMLElement | null; tag: HTMLElement | null; x: number; y: number; w: number; side: number; shown: boolean };

/**
 * Component labels are DOM, not textures: always crisp at any camera distance, real text for screen
 * readers, and Arabic shapes correctly. Each pin is a button that returns the visitor to that stop.
 */
export class Labels {
  private items: Item[] = [];
  private active = -1;
  onPick: (index: number) => void = () => {};

  constructor(private host: HTMLElement) {}

  set(defs: LabelDef[]) {
    this.host.textContent = "";
    this.items = defs.map((def, n) => {
      if (def.call) {
        const el = document.createElement("div");
        el.className = "call";
        el.style.setProperty("--n", String(n % 3));
        el.innerHTML = '<i class="call-dot"></i><i class="call-line"></i><span class="call-tag"></span>';
        const [, line, tag] = el.children as unknown as HTMLElement[];
        tag.textContent = def.text;
        this.host.appendChild(el);
        return { def, el, line, tag, x: -1, y: -1, w: tag.offsetWidth, side: 0, shown: false };
      }
      const el = document.createElement("button");
      el.type = "button";
      el.className = "hs";
      el.innerHTML = `<span class="hs-dot" aria-hidden="true"></span><span class="hs-text"></span>`;
      (el.lastChild as HTMLElement).textContent = def.text;
      el.setAttribute("aria-label", def.text);
      el.addEventListener("click", () => this.onPick(def.index));
      this.host.appendChild(el);
      return { def, el, line: null, tag: null, x: -1, y: -1, w: 0, side: 0, shown: false };
    });
    this.active = -2;
  }

  setActive(index: number) {
    if (index === this.active) return;
    this.active = index;
    for (const it of this.items) it.el.classList.toggle("is-active", it.def.index === index);
  }

  /** `opened`: the stop whose machine stands open, so its parts can be named; -1 for none. */
  update(camera: PerspectiveCamera, w: number, h: number, opened = -1) {
    const calls: { it: Item; x: number; y: number }[] = [];
    for (const it of this.items) {
      v.copy(it.def.pos).project(camera);
      let visible = v.z < 1 && v.z > -1 && Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.92;
      // a named machine needs no pin, and pins right in front of the lens are noise
      if (it.def.call) visible = visible && it.def.index === opened;
      else if (it.def.index === opened) visible = false;
      if (visible !== it.shown) {
        it.shown = visible;
        it.side = 0;
        it.el.classList.toggle("is-shown", visible);
        if (!it.def.call) it.el.tabIndex = visible ? 0 : -1;
      }
      if (!visible) continue;
      const x = Math.round((v.x * 0.5 + 0.5) * w);
      const y = Math.round((-v.y * 0.5 + 0.5) * h);
      if (it.def.call) calls.push({ it, x, y });
      else if (x !== it.x || y !== it.y) {
        it.x = x;
        it.y = y;
        it.el.style.transform = `translate3d(${x}px,${y}px,0)`;
      }
    }
    if (calls.length) this.place(calls, w);
  }

  /** Tags stand clear of the machine on whichever side is nearer, one under the other, never crossing. */
  private place(calls: { it: Item; x: number; y: number }[], w: number) {
    const lo = Math.min(...calls.map((c) => c.x));
    const hi = Math.max(...calls.map((c) => c.x));
    const mid = (lo + hi) / 2;
    const reach = Math.min(110, w * 0.09);
    for (const c of calls) if (!c.it.side) c.it.side = calls.length > 1 && c.x !== mid ? Math.sign(c.x - mid) : 1;
    for (const side of [-1, 1]) {
      const list = calls.filter((c) => c.it.side === side).sort((a, b) => a.y - b.y);
      // clear of the header, and of the lift button below it at the end of the line
      const end = document.documentElement.dir === "rtl" ? -1 : 1;
      let last = (side === end ? (w < 900 ? 142 : 146) : 92) - 40;
      for (const c of list) {
        let tx = side < 0 ? lo - reach : hi + reach;
        tx = side < 0 ? Math.max(tx, c.it.w + 14) : Math.min(tx, w - c.it.w - 14);
        const ty = Math.max(c.y - 34, last + 40);
        last = ty;
        const dx = tx - c.x;
        const dy = ty - c.y;
        c.it.el.style.transform = `translate3d(${c.x}px,${c.y}px,0)`;
        c.it.line!.style.transform = `rotate(${Math.atan2(dy, dx)}rad) scaleX(${Math.hypot(dx, dy) / 100})`;
        c.it.tag!.style.transform = `translate3d(${Math.round(side < 0 ? dx - c.it.w : dx)}px,${Math.round(dy)}px,0) translateY(-50%)`;
      }
    }
  }
}
