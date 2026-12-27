import { CustomToneMapping, MathUtils, Object3D, PerspectiveCamera, SRGBColorSpace, Vector3, WebGLRenderer, type Mesh, type MeshStandardMaterial, type ShaderMaterial, type Texture } from "three";
import { effect } from "@preact/signals";
import { floors } from "../content/floors";
import { arrivalStops, tr } from "../i18n";
import { autoplay, finale, lang, liftFrom, liftPanel, liftPhase, liftTo, loadProgress, moved, ready3d, scene, station, struggling, anyModal, type SceneId, arrived, floorById, cut, flying, night, setNight, speaking } from "../state";
import { onProgress, prefetch } from "./assets";
import { Guide } from "./guide";
import { ScrollInput } from "./input";
import { Backdrop } from "./backdrop";
import { City } from "./city";
import { FloorMirror } from "./gfx/mirror";
import { Post } from "./gfx/post";
import { detectQuality, LEVELS, type Level, type Quality } from "./gfx/quality";
import { SunMap, useShadows } from "./gfx/shadow";
import { U } from "./gfx/shared";
import { Labels, type LabelDef } from "./labels";
import type { TourScene } from "./scene";

const DOOR_MS = 620;
const remember = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const tmpPos = new Vector3();
const tmpTgt = new Vector3();
const right = new Vector3();

export class Engine {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(50, 1, 0.16, 4000);
  readonly input: ScrollInput;
  readonly labels: Labels;
  readonly guide = new Guide();
  readonly lowTier: boolean;
  readonly city: City;
  quality: Quality;
  private level: Level;
  private post: Post | null = null;
  private near: SunMap;
  private moving: SunMap | null = null;
  private mirror: FloorMirror | null = null;
  private backdrop: Backdrop;
  current: TourScene | null = null;
  /** Scene-specific label text provider (set by scenes on enter). */
  labelDefs: () => LabelDef[] = () => [];
  private scenes = new Map<SceneId, TourScene>();
  private raf = 0;
  private last = 0;
  private time = 0;
  private running = false;
  private paused = false;
  private w = 1;
  private h = 1;
  private pr = 1;
  private prMax = 1;
  private prMin = 0.7;
  private ema = 16;
  private slowFor = 0;
  private fastFor = 0;
  private badFor = 0;
  private trial: { before: number; pr: number; t: number } | null = null;
  private prLocked = false;
  private steady = 0;
  private savedPr = 0;
  /** What each zone has had to give up so far: 1 contact shadows, 2 canvas pixels too. */
  private trims = { out: 0, in: 0 };
  /** The camera rests: every pixel of the screen is filled in. How far that goes is learned per zone (0 = not at all). */
  private still = false;
  private restK = { out: 1, in: 1 };
  private emaMoving = 16;
  private slowRest = 0;
  private easyRest = 0;
  /** Seconds of ease before a sharpness given up at rest is tried again; longer each time. */
  private restWait = 5;
  /** Set when the device cannot hold frame rate: scenes drop optional background life. */
  lean = false;
  private wanted: SceneId = "arrival";
  private travelling = false;
  private lastStation = -2;
  private aheadStation = -2;
  private px = 0;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  private offset = { x: 0, y: 0, tx: 0, ty: 0 };
  private frameTimes: number[] | null = null;
  private factory: (id: SceneId, engine: Engine) => TourScene;

  constructor(
    private canvas: HTMLCanvasElement,
    private stage: HTMLElement,
    labelsHost: HTMLElement,
    factory: (id: SceneId, engine: Engine) => TourScene,
  ) {
    this.factory = factory;
    const coarse = matchMedia("(pointer: coarse)").matches;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    this.lowTier = coarse || mem <= 4;
    this.renderer = new WebGLRenderer({ canvas, antialias: this.lowTier, powerPreference: "high-performance", alpha: false, stencil: false });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = CustomToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.info.autoReset = false;
    this.quality = detectQuality(this.renderer, this.lowTier);
    this.level = LEVELS[this.quality];
    if (this.level.post) this.post = new Post(this.renderer, this.level.post);
    if (this.level.mirror) this.mirror = new FloorMirror(this.renderer);
    if (this.level.moving) this.moving = new SunMap(this.level.moving, this.level.moving).clear(this.renderer);
    this.near = new SunMap(this.level.near, this.level.near);
    useShadows(this.renderer, null, null, null);
    this.city = new City(this.renderer, this.level.city, !this.post && !!this.renderer.getContext().getContextAttributes()?.antialias);
    this.backdrop = new Backdrop(this.level.view);
    this.prMax = Math.min(devicePixelRatio || 1, this.level.prMax);
    this.prMin = this.level.prMin;
    // start at the sharpness this device settled on last time, instead of finding it again in view
    this.pr = this.startPr();
    this.input = new ScrollInput(stage);
    this.input.onStep = (d) => this.step(d);
    this.input.reach = (x, dir) => {
      const rail = this.current?.rail;
      return rail ? rail.centers[rail.nextStop(x + dir * 90, dir)] : x;
    };
    this.input.pace = (x, target) => {
      const rail = this.current?.rail;
      if (!rail) return 900;
      // called to a stop several legs away, the camera goes there briskly rather than touring the rest
      const legs = Math.abs(rail.nearest(target) - rail.nearest(x));
      return rail.pace(x) * Math.min(3, 1 + Math.max(0, legs - 1) * 0.6);
    };
    this.input.onUser = (sure) => {
      autoplay.value = false;
      this.current?.onUser(sure);
    };
    this.input.onOverscroll = (d) => {
      if (d > 0) this.current?.onEnd();
    };
    this.labels = new Labels(labelsHost);
    this.labels.onPick = (i) => this.goStation(i);
    if (!coarse)
      window.addEventListener("pointermove", (e) => {
        this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
        this.pointer.y = (e.clientY / innerHeight) * 2 - 1;
      });
    new ResizeObserver(() => this.resize()).observe(stage);
    this.resize();
    onProgress((d, t) => {
      if (!ready3d.value) loadProgress.value = Math.max(loadProgress.value, t ? d / (t + 1) : 0);
    });
    // Labels follow the language; modals pause scroll input.
    effect(() => {
      void lang.value;
      this.refreshLabels();
      this.aheadStation = -2; // the guide changes side with the text card
    });
    effect(() => {
      const on = !anyModal.value && liftPhase.value === "idle" && finale.value !== "farewell";
      if (on && !this.input.enabled) this.input.calm();
      this.input.enabled = on;
    });
    if (new URLSearchParams(location.search).has("probe")) {
      this.frameTimes = [];
      (window as unknown as { __fast: unknown }).__fast = { engine: this, frames: this.frameTimes };
    }
  }

  sceneFor(id: SceneId) {
    let s = this.scenes.get(id);
    if (!s) {
      s = this.factory(id, this);
      this.scenes.set(id, s);
    }
    return s;
  }

  // ------------------------------------------------------------------------------------ lifecycle
  async start(id: SceneId) {
    this.wanted = id;
    const s = this.sceneFor(id);
    await s.load();
    await this.swap(s);
    this.run();
    // two frames so the first presented image is complete before the poster lifts
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    loadProgress.value = 1;
    ready3d.value = true;
    this.guide.load().then(() => {
      if (this.current) this.attachGuide(this.current);
      this.prefetchNext();
    });
  }

  run() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private attachGuide(s: TourScene) {
    if (!this.guide.loaded) return;
    s.root.add(this.guide.root);
    for (const m of this.guide.meshes) if (!s.movers.includes(m)) s.movers.push(m);
    this.guide.groundY = s.groundY;
    this.guide.setLook(s.guideLook ?? s.look);
    s.placeGuide(this.guide);
    this.aheadStation = -2;
  }

  private async swap(s: TourScene) {
    this.current?.exit();
    const zone = this.zone;
    this.current = s;
    if (this.zone !== zone) {
      // behind closed doors, so the change is never seen
      this.pr = this.startPr();
      this.savedPr = this.pr;
      this.prLocked = false; // what held the street back says nothing about a room
      this.trial = null;
      this.slowFor = this.fastFor = 0;
      this.ema = 16;
      this.resize();
    }
    const resized = this.zone !== zone;
    scene.value = s.id;
    finale.value = "none";
    this.input.setRange(s.rail.length, s.entryPx());
    this.px = this.input.x;
    this.lastStation = -2;
    this.aheadStation = -2;
    // new picture buffers and new light in one frame would be felt as a freeze: give each its own
    if (resized) for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    await this.light(s);
    this.attachGuide(s);
    s.enter();
    this.refreshLabels();
    this.sampleCamera(0);
    await this.warm(s);
    history.replaceState(null, "", s.id === "arrival" ? location.pathname + location.search : `#${s.id}`);
  }

  /** The open city costs far more to draw than a room, so each keeps its own sharpness. */
  private get zone() {
    const id = this.current?.id ?? "arrival";
    return id === "arrival" || id === "roof" ? "out" : "in";
  }
  private startPr() {
    const out = this.zone === "out";
    const saved = Number(remember.get(`fast.scene${this.quality}.${this.zone}`));
    // integrated graphics: better to begin a touch soft and smooth than sharp and stuttering
    return MathUtils.clamp(saved || this.level.prStart * (this.quality === 1 && out ? 0.82 : 1), this.prMin, this.prMax);
  }

  /** Sun, sky, city and shadows for the scene about to be shown. */
  private async light(s: TourScene) {
    U.uDrop.value = s.drop;
    this.city.group.visible = true;
    this.backdrop.mesh.removeFromParent();
    this.city.attach(s.root, s.drop, s.ownPlaza);
    s.setEnv(await this.city.relight(await s.setNight(night.peek())));
    this.city.attach(s.root, s.drop, s.ownPlaza);
    s.root.updateMatrixWorld(true);
    this.near.fit(s.sunBox, s.sunReach);
    this.near.render(this.renderer, s.root, (m) => (m.userData.cast === true || m.userData.solid === true) && m.visible);
    useShadows(this.renderer, this.city.shadow, this.near, this.moving);
    U.uPlanarOn.value = 0;
    if (s.backdrop) {
      this.backdrop.capture(this.renderer, this.city.group, s.backdrop);
      s.root.add(this.backdrop.mesh);
      this.city.group.visible = false;
    }
    if (this.post) {
      this.post.grade = s.grade;
      this.post.forget();
    }
  }

  /**
   * Compile programs and push every buffer / texture to the GPU while the picture is covered (poster or
   * lift doors). Compilation runs in parallel in the driver where the browser supports it, so the door
   * animation stays smooth; the draw that follows goes to the canvas itself, because a render target
   * would need a second, different set of shader variants.
   */
  /**
   * Let the graphics card work through what it has been given (sun maps, the city behind the windows) while
   * frames keep coming. Asking it anything before then, such as whether a shader is ready, stops the page.
   */
  private async drained() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    for (let i = 0; i < 60; i++) {
      await new Promise(requestAnimationFrame);
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) break;
    }
    gl.deleteSync(fence);
  }

  private uploaded = new WeakSet<Texture>();
  private async warm(s: TourScene) {
    await this.drained();
    try {
      await this.compile(s);
    } catch {
      /* compileAsync is an optimisation only */
    }
    // boards full of logos and certificates: hand the pictures to the graphics card a few at a time
    const pictures = new Set<Texture>();
    const take = (t: unknown) => {
      const p = t as Texture | null;
      if (p?.isTexture && !p.isRenderTargetTexture && p.image) pictures.add(p);
    };
    s.root.traverse((o) => {
      for (const m of [(o as Mesh).material ?? []].flat()) {
        take((m as MeshStandardMaterial).map);
        for (const u of Object.values((m as ShaderMaterial).uniforms ?? {})) take(u.value);
      }
    });
    let since = performance.now();
    for (const p of pictures) {
      if (this.uploaded.has(p)) continue;
      this.uploaded.add(p);
      this.renderer.initTexture(p);
      if (performance.now() - since < 7) continue;
      await new Promise(requestAnimationFrame);
      since = performance.now();
    }
    await this.drained();
    const culled: Object3D[] = [];
    s.root.traverse((o) => {
      if (o.frustumCulled) {
        o.frustumCulled = false;
        culled.push(o);
      }
    });
    if (this.mirror && s.mirror) this.mirror.render(s.root, this.camera, this.city.group);
    this.draw(s, 0);
    culled.forEach((o) => (o.frustumCulled = true));
  }

  /** Programs depend on where they draw to, so compile with the camera pipeline's own target bound. */
  private compile(s: TourScene) {
    const back = this.renderer.getRenderTarget();
    if (this.post) this.post.begin();
    const done = this.renderer.compileAsync(s.root, this.camera);
    this.renderer.setRenderTarget(back);
    return done;
  }

  private draw(s: TourScene, dt: number) {
    U.uTime.value = this.time;
    const ex = s.grade.exposure * (this.post?.pulse ?? 1);
    U.uExposure.value = ex;
    if (this.post) this.post.render(s.root, this.camera, dt);
    else {
      U.uHdr.value = 0;
      this.renderer.toneMappingExposure = ex;
      this.renderer.setRenderTarget(null);
      this.renderer.render(s.root, this.camera);
    }
  }

  /**
   * Get a scene the visitor is likely to choose next ready in the background: download it and compile its
   * programs without blocking, so the first lift ride is as quick as the later ones.
   */
  private prewarming = new Set<SceneId>();
  private pendingPrewarm: SceneId | null = null;
  private idleFor = 0;
  private prewarm(id: SceneId) {
    if (this.prewarming.has(id) || this.current?.id === id) return;
    this.prewarming.add(id);
    const s = this.sceneFor(id);
    void s
      .load()
      .then(() => this.compile(s))
      .catch(() => {});
  }

  // ------------------------------------------------------------------------------------ navigation
  /** Ride the lift to another scene. Safe to call again mid-ride: the latest choice wins. */
  async travel(to: SceneId) {
    this.wanted = to;
    liftPanel.value = false;
    if (this.travelling) {
      liftTo.value = to;
      return;
    }
    if (this.current?.id === to) {
      this.input.goTo(this.current.entryPx());
      return;
    }
    this.travelling = true;
    liftFrom.value = scene.value;
    liftTo.value = to;
    liftPhase.value = "closing";
    await wait(DOOR_MS);
    liftPhase.value = "moving";
    this.paused = true;
    const started = performance.now();
    let target = this.wanted;
    for (;;) {
      liftTo.value = target;
      const s = this.sceneFor(target);
      try {
        await s.load();
      } catch (e) {
        console.error("[fast] scene failed to load", target, e);
        if (!this.current) break;
        target = this.wanted = this.current.id;
        break;
      }
      if (this.wanted !== target) {
        target = this.wanted;
        continue;
      }
      if (this.current !== s) await this.swap(s);
      const min = 1100 - (performance.now() - started);
      if (min > 0) await wait(min);
      if (this.wanted !== target) {
        target = this.wanted;
        continue;
      }
      break;
    }
    this.paused = false;
    this.last = performance.now();
    // present one finished frame behind the doors before they part
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    liftPhase.value = "opening";
    await wait(DOOR_MS);
    liftPhase.value = "idle";
    this.travelling = false;
    this.prefetchNext();
    if (this.wanted !== this.current?.id) void this.travel(this.wanted);
  }

  /** After settling somewhere, prepare the floor the visitor is most likely to ride to next. */
  private prefetchNext() {
    const id = this.current?.id;
    const i = floors.findIndex((f) => f.id === id);
    const next = floors[i + 1];
    // deferred to the frame loop: it starts once the visitor has stood still for a moment
    if (next) this.pendingPrewarm = next.id;
    else if (id === "roof") prefetch(["models/arrival.glb"]);
  }

  /** Turn the evening into night, or back, behind a short dip to black. */
  async toggleNight() {
    const s = this.current;
    if (!s || this.travelling || cut.peek()) return;
    setNight(!night.peek());
    cut.value = true;
    await wait(300);
    if (this.current === s && !this.travelling) {
      this.paused = true;
      await this.light(s);
      if (this.guide.loaded) this.guide.setLook(s.guideLook ?? s.look);
      await this.drained();
      this.paused = false;
      this.last = performance.now();
    }
    cut.value = false;
  }

  goStation(i: number) {
    const s = this.current;
    if (!s) return;
    const k = s.rail.keys.findIndex((key) => key.station === i);
    if (k >= 0) {
      this.input.goTo(s.rail.centers[k]);
      moved.value = true;
    }
  }

  step(dir: 1 | -1) {
    const s = this.current;
    if (!s) return;
    const atEnd = this.input.target >= s.rail.length - 2;
    if (dir > 0 && atEnd) {
      s.onEnd();
      return;
    }
    const k = s.rail.nextStop(this.input.target, dir);
    this.input.goTo(s.rail.centers[k]);
    moved.value = true;
  }

  /** Jump the scroll position (used by "skip"). */
  jumpTo(shotId: string, instant = false) {
    const s = this.current;
    if (!s) return;
    const k = s.rail.indexOf(shotId);
    if (k < 0) return;
    if (instant) this.input.setRange(s.rail.length, s.rail.centers[k]);
    else this.input.goTo(s.rail.centers[k]);
  }

  /** Fraction of the viewport to shift the picture by, so the subject clears the text panel. */
  setLayout(x: number, y: number) {
    this.offset.tx = x;
    this.offset.ty = y;
  }

  refreshLabels() {
    this.labels.set(this.current ? this.current.labels() : []);
    this.labels.setActive(station.value);
  }

  // ------------------------------------------------------------------------------------ frame
  private resize() {
    const r = this.stage.getBoundingClientRect();
    this.w = Math.max(1, Math.round(r.width));
    this.h = Math.max(1, Math.round(r.height));
    // with the camera pipeline the canvas keeps its size: only the scene behind it is drawn finer or coarser
    const trim = this.trims[this.zone];
    if (this.post) this.post.contact = trim < 1;
    const shown = this.post ? this.canvasRatio(trim) : this.pr;
    this.renderer.setDrawingBufferSize(this.w, this.h, shown);
    // in a room people and machines stand close: at rest they are drawn with every pixel there is
    const pr = this.still && this.zone === "in" ? Math.max(this.pr, shown) : this.pr;
    if (this.post) this.post.whole = this.still && shown > (devicePixelRatio || 1) * 0.99;
    this.post?.setSize(this.w * pr, this.h * pr, this.w * shown, this.h * shown);
    this.mirror?.setSize(this.w * this.pr * this.level.mirror, this.h * this.pr * this.level.mirror);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }

  /** Canvas pixels per CSS pixel: a fixed amount of work while moving, all the screen has once the camera rests. */
  private canvasRatio(trim: number) {
    const dpr = devicePixelRatio || 1;
    const fit = (million: number) => Math.sqrt((million * 1e6) / (this.w * this.h));
    const moving = Math.min(dpr * this.level.move, fit(this.level.out[this.zone === "out" ? 0 : 1])) * (trim < 2 ? 1 : 0.85);
    return this.still ? Math.max(moving, Math.min(dpr, fit(this.level.rest)) * this.restK[this.zone]) : moving;
  }

  /**
   * Sharp when it is looked at. A picture that moves hides its softness and shows every dropped frame; one that
   * stands still does the opposite. So the canvas is filled completely as soon as the camera rests, and the frames
   * gathered so far are carried over, which reads as the picture coming into focus.
   */
  private focus() {
    const still = !!this.post && this.idleFor > 0.18 && !flying.peek() && !this.travelling && finale.peek() === "none";
    if (still === this.still) return;
    if (still) this.emaMoving = this.ema;
    else this.ema = this.emaMoving; // resting frames say nothing about moving ones
    this.still = still;
    this.slowRest = 0;
    this.resize();
  }

  /** Resting frames may take longer, but not so long that people and cars start to stutter. */
  private governRest(raw: number, dt: number) {
    if (raw > 250) return;
    this.ema += (raw - this.ema) * 0.08;
    // a floor that has just opened is still busy with loading
    this.slowRest = this.ema > 41 && this.idleFor > 2.5 ? this.slowRest + dt : Math.max(0, this.slowRest - dt);
    const z = this.zone;
    // the machine was busy with something else, and is not any more
    this.easyRest = this.ema < 31 && this.restK[z] < 1 ? this.easyRest + dt : 0;
    if (this.easyRest > this.restWait) {
      this.easyRest = 0;
      this.restWait = Math.min(60, this.restWait * 1.6);
      this.restK[z] = this.restK[z] ? Math.min(1, this.restK[z] / 0.88) : 0.78;
      this.resize();
    }
    if (this.slowRest < 2.2) return;
    this.slowRest = 0;
    if (this.restK[z] > 0) {
      this.restK[z] = this.restK[z] > 0.75 ? this.restK[z] * 0.88 : 0;
      this.resize();
    } else if (this.ema > 42) this.govern(raw, dt);
  }

  private sampleCamera(dt: number) {
    const s = this.current!;
    const fov = s.rail.sample(this.px, tmpPos, tmpTgt);
    // portrait screens need a wider lens to hold the same subject
    const aspect = this.w / this.h;
    const over = s.cameraOverride(tmpPos, tmpTgt, this.time);
    const fv = typeof over === "number" ? over : fov;
    const fovAdj = aspect < 1 ? MathUtils.clamp(fv * (1 + (1 - aspect) * 0.55), fv, 86) : fv;
    const p = this.pointer;
    p.sx = MathUtils.damp(p.sx, p.x, 3, dt);
    p.sy = MathUtils.damp(p.sy, p.y, 3, dt);
    this.camera.position.copy(tmpPos);
    this.camera.lookAt(tmpTgt);
    if (p.sx || p.sy) {
      // a small look-around: the visitor's own head, not a camera move
      const d = tmpPos.distanceTo(tmpTgt);
      right.setFromMatrixColumn(this.camera.matrixWorld, 0);
      tmpTgt.addScaledVector(right, p.sx * d * 0.035);
      tmpTgt.y -= p.sy * d * 0.022;
      this.camera.lookAt(tmpTgt);
    }
    if (Math.abs(this.camera.fov - fovAdj) > 0.01) {
      this.camera.fov = fovAdj;
      this.camera.updateProjectionMatrix();
    }
    const o = this.offset;
    const nx = MathUtils.damp(o.x, o.tx, 3.5, dt || 1);
    const ny = MathUtils.damp(o.y, o.ty, 3.5, dt || 1);
    if (Math.abs(nx - o.x) > 0.0005 || Math.abs(ny - o.y) > 0.0005 || !this.camera.view) {
      o.x = nx;
      o.y = ny;
      this.camera.setViewOffset(this.w, this.h, -o.x * this.w, o.y * this.h, this.w, this.h);
    } else if (this.camera.view && (this.camera.view.fullWidth !== this.w || this.camera.view.fullHeight !== this.h)) {
      this.camera.setViewOffset(this.w, this.h, -o.x * this.w, o.y * this.h, this.w, this.h);
    }
  }

  private frame = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const raw = now - this.last;
    this.last = now;
    const dt = Math.min(0.1, raw / 1000);
    const s = this.current;
    if (!s || this.paused) return;
    this.frameTimes?.push(raw);
    if (this.still) this.governRest(raw, dt);
    else this.govern(raw, dt);
    this.time += dt;
    this.idleFor = this.input.settled ? this.idleFor + dt : 0;
    this.focus();
    if (this.pendingPrewarm && this.idleFor > 0.9) {
      const id = this.pendingPrewarm;
      this.pendingPrewarm = null;
      this.prewarm(id);
    }
    this.px = this.input.update(dt);
    this.magnet(s);
    this.auto(s, dt);
    if (!moved.peek() && this.px > 60) moved.value = true;
    this.sampleCamera(dt);

    // stops: where the camera is, and where it is heading (the guide walks ahead of the camera)
    const k = s.rail.nearest(this.px);
    const st = s.rail.keys[k].station;
    if (st !== this.lastStation) {
      this.lastStation = st;
      station.value = st;
      this.labels.setActive(st);
    }
    const ka = s.rail.nearest(this.input.target);
    const ahead = s.rail.keys[ka].station;
    if (ahead * 1000 + ka !== this.aheadStation) {
      this.aheadStation = ahead * 1000 + ka;
      if (this.guide.loaded) s.guidePlan(ahead, this.guide, ka);
    }
    const settled = Math.abs(this.px - s.rail.centers[k]) < s.rail.keys[k].hold / 2 + 60;
    arrived.value = settled;
    if (this.guide.loaded) {
      if (ahead === st) this.guide.catchUp(this.camera);
      s.guideFrame(this.guide, st, settled, dt);
      this.guide.lookTarget.copy(this.camera.position);
      this.guide.update(dt);
    }
    s.update(dt, this.time, this.px);
    this.city.update(this.time);
    this.renderer.info.reset();
    if (this.moving && s.movers.length) {
      const list = s.movers.filter((m) => m.parent && m.visible);
      this.moving.fit(s.movingBox(this.camera), 14);
      U.uShCM.value.copy(this.moving.matrix);
      this.moving.renderMoving(this.renderer, s.root, list);
    }
    if (this.mirror && s.mirror) this.mirror.render(s.root, this.camera, this.city.group);
    else U.uPlanarOn.value = 0;
    this.draw(s, dt);
    this.labels.update(this.camera, this.w, this.h, s.opened);
  };

  /**
   * Hands-free visit: rest at each stop long enough to read the card and hear the guide out, then move on,
   * floor by floor to the roof, where the closing flight takes over.
   */
  private rested = 0;
  private auto(s: TourScene, dt: number) {
    if (!autoplay.peek()) return;
    if (finale.peek() !== "none") {
      autoplay.value = false;
      return;
    }
    if (flying.peek() || anyModal.peek() || this.travelling || !arrived.peek() || !this.input.settled) {
      this.rested = 0;
      return;
    }
    this.rested += dt;
    if (this.rested < this.dwell(s) || speaking.peek()) return;
    this.rested = 0;
    if (this.input.target < s.rail.length - 2) this.step(1);
    else {
      const next = floors[floors.findIndex((f) => f.id === s.id) + 1];
      if (next) void this.travel(next.id);
      else autoplay.value = false;
    }
  }

  /** Seconds a visitor needs at the current stop: a glance to find the card, then reading pace. */
  private dwell(s: TourScene) {
    const st = station.peek();
    const f = floorById(s.id);
    if (s.rail.keys[s.rail.nearest(this.px)].id === "arrive" || (f && s.id !== "roof" && st > f.stations.length)) return 0.8;
    const body = f ? (st === 0 ? f.intro : f.stations[st - 1]?.body) : arrivalStops[st]?.body;
    return MathUtils.clamp(2.4 + (body ? tr(body).length : 0) / 27, 3.5, 11);
  }

  /** Between two stops nothing is composed: once the visitor lets go, glide on to the one they were making for. */
  private magnet(s: TourScene) {
    const i = this.input;
    if (i.rest < 0.32 || i.rest > 8 || i.touching || !i.enabled || i.hold) return;
    const { keys, centers } = s.rail;
    const k = s.rail.nearest(i.target);
    if (keys[k].hold > 0 && Math.abs(i.target - centers[k]) <= keys[k].hold / 2 + 20) return;
    const to = s.rail.nextStop(i.target, i.heading);
    // barely left: slide back instead of setting off
    const back = s.rail.nextStop(i.target, i.heading > 0 ? -1 : 1);
    const gone = Math.abs(i.target - centers[back]) - keys[back].hold / 2;
    i.goTo(centers[gone < 90 ? back : to]);
    i.rest = 9;
  }

  /** Keep frame time under control by trading resolution first; report when even that is not enough. */
  private govern(raw: number, dt: number) {
    if (raw > 250) return; // tab switch / load hitch, not a rendering cost
    this.ema += (raw - this.ema) * 0.08;
    if (this.ema > 20.5) {
      this.slowFor += dt;
      this.fastFor = 0;
    } else if (this.ema < 13.5) {
      this.fastFor += dt;
      this.slowFor = 0;
    } else {
      this.slowFor = Math.max(0, this.slowFor - dt);
      this.fastFor = 0;
    }
    this.steady = this.trial || this.slowFor > 0 ? 0 : this.steady + dt;
    if (this.steady > 6 && this.savedPr !== this.pr) {
      this.savedPr = this.pr;
      remember.set(`fast.scene${this.quality}.${this.zone}`, this.pr.toFixed(3));
    }
    if (this.trial) {
      // Judge a run of cuts only once enough pixels are gone: a display shows a frame every 16 ms or every
      // 33, so small savings change nothing until together they fit. If frame time still did not improve,
      // shed background life; and where pixels show (no camera pipeline to fill them in), give them back.
      this.trial.t += dt;
      if (this.ema < 19) this.trial = null;
      else if (this.trial.t > 1.3) {
        const next = Math.max(this.prMin, this.pr * 0.88);
        if (this.ema > this.trial.before * 0.95 && next >= this.pr - 0.01) {
          if (this.pr < this.trial.pr * 0.84) {
            this.lean = true;
            if (!this.post) {
              this.pr = this.trial.pr;
              this.prLocked = true;
              this.resize();
            }
          }
          this.trial = null;
        } else if (next < this.pr - 0.01) {
          this.pr = next;
          this.trial.t = 0;
          this.resize();
        } else this.trial = null;
        this.slowFor = 0;
      }
    } else if (this.slowFor > 1.2 && this.pr > this.prMin + 0.01 && !this.prLocked) {
      // far from the goal: a big step; close to it: a small one
      this.trial = { before: this.ema, pr: this.pr, t: 0 };
      this.pr = Math.max(this.prMin, this.pr * (this.ema > 30 ? 0.76 : 0.88));
      this.slowFor = 0;
      this.resize();
    } else if (this.slowFor > 2 && this.trims[this.zone] < 2 && this.post) {
      // resolution is spent: give up contact shadows first, then a little of the canvas
      this.trims[this.zone]++;
      this.slowFor = 0;
      this.resize();
    } else if (this.slowFor > 2.5 && !this.lean) {
      this.lean = true;
    } else if (this.fastFor > 5 && this.pr < this.prMax - 0.01) {
      this.pr = Math.min(this.prMax, this.pr * 1.1);
      this.fastFor = 0;
      this.resize();
    }
    if (this.ema > 42 && (this.pr <= this.prMin + 0.01 || this.prLocked)) {
      this.badFor += dt;
      if (this.badFor > 6) struggling.value = true;
    } else this.badFor = Math.max(0, this.badFor - dt * 2);
  }

  get portrait() {
    return this.w < 900 || this.w <= this.h;
  }

  get pixelRatio() {
    return this.pr;
  }
}
