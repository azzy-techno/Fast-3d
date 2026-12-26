import { MathUtils } from "three";

/**
 * Virtual scroll: wheel, touch and keyboard all move one target position, and the camera follows it
 * through a critically damped spring with a speed limit. Nothing here depends on page scroll, so the pace
 * is the same on every device: one push leads to the next stop, however hard it was, and never past it.
 */
export class ScrollInput {
  target = 0;
  x = 0;
  v = 0;
  max = 1;
  /** Keys ask for a discrete step; the engine resolves it against the rail. */
  onStep: (dir: 1 | -1) => void = () => {};
  /** Fired when the visitor keeps pushing past either end of the rail. */
  onOverscroll: (dir: 1 | -1) => void = () => {};
  enabled = true;
  /** How far one push may lead from here: the next stop in that direction. */
  reach: (x: number, dir: 1 | -1) => number = (x, dir) => x + dir * 900;
  /** The fastest the camera may travel at a position, in px per second. */
  pace: (x: number, target: number) => number = () => 900;
  /** Called on every deliberate wheel, touch or key press, before it is acted on. */
  onUser: (sure: boolean) => void = () => {};
  /** While true the visitor's input is reported but does not move them (an opening shot is playing). */
  hold = false;
  /** Seconds since the last push, and which way it went. */
  rest = 9;
  heading: 1 | -1 = 1;
  private over = 0;
  private calmed = -1e9;
  private calmUntil = 0;
  private touchY: number | null = null;
  private touchV = 0;
  private lastTouchT = 0;
  private fling = 0;
  private stiffness = 5.6;
  private limit = 0;
  private dispose: (() => void)[] = [];

  constructor(el: HTMLElement) {
    const wheel = (e: WheelEvent) => {
      if (!this.enabled || e.ctrlKey || this.blocked(e.target)) return;
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 32;
      else if (e.deltaMode === 2) d *= innerHeight;
      this.onUser(false);
      this.push(MathUtils.clamp(d, -160, 160));
    };
    const ts = (e: TouchEvent) => {
      if (!this.enabled || this.blocked(e.target) || e.touches.length !== 1) return;
      this.touchY = e.touches[0].clientY;
      this.touchV = 0;
      this.fling = 0;
      this.lastTouchT = performance.now();
    };
    const tm = (e: TouchEvent) => {
      if (this.touchY === null || e.touches.length !== 1) return;
      const y = e.touches[0].clientY;
      const dy = this.touchY - y;
      this.touchY = y;
      const now = performance.now();
      const dt = Math.max(1, now - this.lastTouchT);
      this.lastTouchT = now;
      if (Math.abs(dy) > 1) this.onUser(false);
      this.touchV = MathUtils.lerp(this.touchV, (dy * 1.8) / dt, 0.5);
      this.push(dy * 1.8);
      if (e.cancelable) e.preventDefault();
    };
    const te = () => {
      if (this.touchY === null) return;
      this.touchY = null;
      if (performance.now() - this.lastTouchT < 80) this.fling = MathUtils.clamp(this.touchV, -1.5, 1.5);
    };
    const key = (e: KeyboardEvent) => {
      if (!this.enabled || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      // keys belong to a dialog only while it is actually open
      const modal = t?.closest?.("[data-modal]") as HTMLDialogElement | null | undefined;
      if (modal && modal.open) return;
      const onControl = !!t && (t.tagName === "BUTTON" || t.tagName === "A" || t.tagName === "SUMMARY");
      let dir: 1 | -1 | 0 = 0;
      if (e.key === "ArrowDown" || e.key === "PageDown") dir = 1;
      else if (e.key === "ArrowUp" || e.key === "PageUp") dir = -1;
      else if (e.key === " " && !onControl) dir = e.shiftKey ? -1 : 1;
      if (dir) {
        e.preventDefault();
        this.onUser(true);
        if (!this.hold) this.onStep(dir);
      }
    };
    el.addEventListener("wheel", wheel, { passive: true });
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te, { passive: true });
    el.addEventListener("touchcancel", te, { passive: true });
    window.addEventListener("keydown", key);
    this.dispose.push(
      () => el.removeEventListener("wheel", wheel),
      () => el.removeEventListener("touchstart", ts),
      () => el.removeEventListener("touchmove", tm),
      () => el.removeEventListener("touchend", te),
      () => el.removeEventListener("touchcancel", te),
      () => window.removeEventListener("keydown", key),
    );
  }

  private blocked(t: EventTarget | null) {
    const el = (t as HTMLElement | null)?.closest?.("[data-scroll],[data-modal]") as HTMLDialogElement | null | undefined;
    return !!el && (el.tagName !== "DIALOG" || el.open);
  }

  /** A panel just closed: scrolling that is still running out must not push past the end and open it again. */
  calm() {
    this.over = 0;
    this.fling = 0;
    this.calmed = performance.now();
    this.calmUntil = this.calmed + 700;
  }

  push(d: number) {
    if (this.hold) return;
    this.rest = 0;
    if (Math.abs(d) > 1) this.heading = d > 0 ? 1 : -1;
    // a push the other way turns round from here, instead of finishing the move first
    if (Math.abs(d) > 4 && (this.target - this.x) * d < 0) this.target = this.x;
    const before = this.target;
    const to = this.target + d;
    // one stop at a time: what lies beyond waits until the camera has got there
    const bound = d > 0 ? Math.min(to, Math.max(this.target, this.reach(this.x, 1))) : Math.max(to, Math.min(this.target, this.reach(this.x, -1)));
    this.target = MathUtils.clamp(bound, 0, this.max);
    if (this.target === before && Math.abs(d) > 0) {
      const atEnd = this.target >= this.max - 1 && d > 0;
      const atStart = this.target <= 1 && d < 0;
      const now = performance.now();
      if (now < this.calmUntil) this.calmUntil = Math.max(this.calmUntil, Math.min(now + 180, this.calmed + 2000));
      else if (atEnd || atStart) {
        this.over += Math.abs(d);
        if (this.over > 420) {
          this.over = 0;
          this.onOverscroll(atEnd ? 1 : -1);
        }
      }
    } else this.over = 0;
  }

  setRange(max: number, at = 0) {
    this.max = Math.max(1, max);
    this.x = this.target = MathUtils.clamp(at, 0, this.max);
    this.v = 0;
    this.limit = 0;
    this.over = 0;
    this.fling = 0;
  }

  /** Glide to a position (station buttons, keyboard). */
  goTo(px: number) {
    this.target = MathUtils.clamp(px, 0, this.max);
    this.over = 0;
    this.fling = 0;
  }

  get settled() {
    return Math.abs(this.target - this.x) < 2 && Math.abs(this.v) < 4;
  }

  /** A finger is on the screen. */
  get touching() {
    return this.touchY !== null;
  }

  update(dt: number) {
    this.rest += dt;
    if (this.fling) {
      this.push(this.fling * dt * 1000);
      this.fling *= Math.exp(-dt * 3.2);
      if (Math.abs(this.fling) < 0.02) this.fling = 0;
    }
    const w = this.stiffness;
    const want = this.pace(this.x, this.target);
    this.limit = this.limit ? MathUtils.damp(this.limit, want, 9, dt) : want;
    let remaining = Math.min(dt, 0.1);
    while (remaining > 0) {
      const h = Math.min(remaining, 1 / 120);
      const a = w * w * (this.target - this.x) - 2 * w * this.v;
      this.v = MathUtils.clamp(this.v + a * h, -this.limit, this.limit);
      this.x += this.v * h;
      remaining -= h;
    }
    if (this.x < 0) {
      this.x = 0;
      this.v = 0;
    } else if (this.x > this.max) {
      this.x = this.max;
      this.v = 0;
    }
    return this.x;
  }

  destroy() {
    this.dispose.forEach((d) => d());
  }
}
