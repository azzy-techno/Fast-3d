import { Box3, CatmullRomCurve3, Color, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3, BackSide, FrontSide, type Side } from "three";
import { arrivalStops, tr } from "../../i18n";
import { autoplay, cut, flying, liftPanel, liftPhase, ready3d, reducedMotion, station } from "../../state";
import { loadTexture } from "../assets";
import { poolMaterial, patchBaked, pictureMaterial } from "../materials";
import { loadEnv, makeGlow } from "../sky";
import { TourScene } from "../scene";
import { U } from "../gfx/shared";
import { directoryTexture, logoTexture, nameplateTexture } from "../signs";
import type { Guide } from "../guide";
import { makeJets } from "../fountain";
import { makeMotes } from "../motes";
import { People } from "../people";
import { Traffic } from "../traffic";

/** Reception state wall: sign material name -> image. Sources and licences are listed in docs/assets.md. */
const STATE_IMAGES: Record<string, string> = {
  sign_king: "brand/state/king-salman.webp",
  sign_cp: "brand/state/crown-prince.webp",
  sign_flag: "brand/state/flag-ksa.webp",
};

/** Length of a flag in metres: a little less than the distance between two poles. */
const FLAG = 1.95;

/**
 * The opening: a drone finds the tower from far behind it, against the sun, swings round its shoulder over
 * the park and comes to rest above the boulevard, which is the tour's first stop.
 * [camera, looking at, field of view], in metres from the middle of the front doors.
 */
const HOVER = { pos: new Vector3(-30, 23, 99), target: new Vector3(-1, 30.5, -8), fov: 47 };
const OPENING: [Vector3, Vector3, number][] = [
  [new Vector3(150, 142, -355), new Vector3(0, 34, -13), 36],
  [new Vector3(196, 122, -190), new Vector3(0, 36, -13), 38],
  [new Vector3(172, 98, -20), new Vector3(0, 38, -13), 42],
  [new Vector3(112, 74, 92), new Vector3(0, 36, -12), 44],
  [new Vector3(36, 40, 124), new Vector3(0, 32, -10), 46],
  [HOVER.pos, HOVER.target, HOVER.fov],
];
const FLIGHT = 15;
const params = new URLSearchParams(location.search);
/** Measurements and tests go straight to work unless they ask for the flight. */
const NO_FLIGHT = reducedMotion || (params.has("probe") && !params.has("fly"));

type Slider = { node: Object3D; x0: number; slide: number };

/** Street, plaza, tower exterior and the ground-floor reception: one continuous walk to the lift. */
const v0 = new Vector3();
const v1 = new Vector3();

export class ArrivalScene extends TourScene {
  private doors: Slider[] = [];
  private liftDoors: Slider[] = [];
  private flags: { mesh: Mesh; base: Float32Array; phase: number }[] = [];
  private doorOpen = 0;
  private liftOpen = 0;
  private entrance = new Vector3(0, 1.6, 0);
  private liftFront = new Vector3(-8, 1.6, -13.6);
  private greeted = false;
  private panelArmed = true;
  private traffic: Traffic | null = null;
  private people = new People(this);
  fromLift = false;
  private flightPos = new CatmullRomCurve3(OPENING.map((o) => o[0]), false, "centripetal");
  private flightTgt = new CatmullRomCurve3(OPENING.map((o) => o[1]), false, "centripetal");
  /** Seconds into the opening flight; -1 when it is not being flown. */
  private flight = -1;
  private clock = 0;
  private nudges = 0;
  /** What only shows from the street or inside. */
  private indoors: Mesh[] = [];
  private aloft = false;
  private still: number | null = null;

  protected async build() {
    await Promise.all([
      this.setSky("sunset", "lobby"),
      this.loadTextures(["granite", "stone", "precast", "wood", "marble", "carpet"]),
      this.loadLightmaps(["lm_arrival", "lm_lobby"]),
      loadEnv(this.engine.renderer, "lobby").then((t) => (this.look.envs.lobby = t)),
    ]);
    // the engineer is always indoors in this scene: soft warm light from above, no sun
    this.guideLook = { ...this.look, exposure: this.look.inside, env: this.look.envs.lobby, envIntensity: 0.8, sky: { value: new Color(0.95, 0.86, 0.72) }, ground: { value: new Color(0.42, 0.38, 0.33) }, sunCol: { value: new Color(0.12, 0.1, 0.08) }, sunDir: this.look.sunDir };
    this.ownPlaza = true;
    this.sunBox.set(new Vector3(-34, -0.2, -16), new Vector3(34, 9, 40));
    this.sunReach = 160;
    this.look.boxes.lobby = { min: new Vector3(-19.4, 0, -14), max: new Vector3(19.4, 8, -0.35), at: new Vector3(0.5, 1.7, -6.5) };
    const { inst } = await this.addModel("models/arrival.glb");

    // signs: the real FAST logo, drawn to fit each plate
    const [logo, logoPlate] = await Promise.all([logoTexture("brand/fast-logo-hd.png", 3.357, 0), logoTexture("brand/fast-logo-hd.png", 3.357, 0.085, "#f6f8fa")]);
    inst.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const name = (m.material as MeshBasicMaterial).name;
      if (name === "sign_logo") {
        const onDark = /crown|totem|reception/.test(String(m.userData.group));
        m.material = pictureMaterial({ map: onDark ? logoPlate : logo, transparent: true, alphaTest: 0.04 });
      } else if (STATE_IMAGES[name]) {
        // the reception's state wall: official portraits and the national flag, shown flat and unmirrored
        void loadTexture(STATE_IMAGES[name], { mips: true, anisotropy: 8 })
          .then((tex) => (m.material = pictureMaterial({ map: tex })))
          .catch(() => (m.visible = false));
      } else if (name === "sign_v2030") {
        void logoTexture("brand/state/vision-2030.webp", 1.5, 0.07, "#ffffff")
          .then((tex) => (m.material = pictureMaterial({ map: tex, transparent: true, alphaTest: 0.04 })))
          .catch(() => (m.visible = false));
      } else if (name === "sign_cap_king") {
        m.material = pictureMaterial({
          map: nameplateTexture({ en: "Custodian of the Two Holy Mosques", ar: "خادم الحرمين الشريفين" }, { en: "King Salman bin Abdulaziz Al Saud", ar: "الملك سلمان بن عبدالعزيز آل سعود" }),
        });
      } else if (name === "sign_cap_cp") {
        m.material = pictureMaterial({
          map: nameplateTexture({ en: "Crown Prince and Prime Minister", ar: "ولي العهد رئيس مجلس الوزراء" }, { en: "HRH Prince Mohammed bin Salman", ar: "صاحب السمو الملكي الأمير محمد بن سلمان" }),
        });
      } else if (name === "sign_dir") {
        m.material = pictureMaterial({ map: directoryTexture() });
        m.userData.directory = true;
      }
    });

    for (const mk of this.markers) if (mk.kind === "glow") this.root.add(makeGlow(String(mk.data.color ?? "#ffd9a0"), Number(mk.data.size ?? 2.4), mk.pos, 0.75));

    // reflecting pool and its jets
    const jets = this.markers.filter((k) => k.kind === "jet").map((k) => k.pos.clone());
    inst.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && (m.material as MeshStandardMaterial).name === "water") m.material = poolMaterial(jets);
    });
    if (jets.length) this.root.add(makeJets(jets, this.engine.quality > 0 ? 800 : 260));

    for (const n of ["doorL", "doorR"]) {
      const node = this.pivot(n);
      if (node) this.doors.push({ node, x0: node.position.x, slide: Number(node.userData.slide) });
    }
    for (const n of ["liftDoorL", "liftDoorR"]) {
      const node = this.pivot(n);
      if (node) this.liftDoors.push({ node, x0: node.position.x, slide: Number(node.userData.slide) });
    }

    // flags: replace the static plates with cloth that moves, the national flag between two of the company's
    const plates: Object3D[] = [];
    inst.traverse((o) => void (o.userData.flag && !o.parent?.userData.flag && plates.push(o)));
    const [ksa, own] = await Promise.all([loadTexture(STATE_IMAGES.sign_flag, { mips: true, anisotropy: 8 }), logoTexture("brand/fast-logo-hd.png", 1.5, 0.16, "#ffffff")]);
    plates.sort((a, b) => Number(a.userData.phase) - Number(b.userData.phase));
    plates.forEach((o, i) => {
      o.visible = false;
      const g = new PlaneGeometry(FLAG, FLAG / 1.5, 14, 5);
      for (let k = 0, a = g.attributes.uv; k < a.count; k++) a.setY(k, 1 - a.getY(k)); // pictures arrive top row first
      const map = i === 1 ? ksa : own;
      const cloth = (side: Side) => patchBaked(new MeshStandardMaterial({ map, roughness: 0.8, side }), "dyn", this.look);
      const mesh = new Mesh(g, cloth(FrontSide));
      // the writing reads the right way round on both faces, as it does on the real ones
      const back = g.clone();
      back.setAttribute("position", g.attributes.position);
      const uv = back.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, 1 - uv.getX(k));
      mesh.add(new Mesh(back, cloth(BackSide)));
      o.getWorldPosition(mesh.position);
      mesh.position.x += FLAG / 2 + 0.05;
      this.root.add(mesh);
      this.flags.push({ mesh, base: (g.attributes.position.array as Float32Array).slice(), phase: Number(o.userData.phase ?? 0) * 2 });
    });

    const first = this.marker("cam", "street")!;
    first.pos.copy(HOVER.pos);
    first.target = HOVER.target.clone();
    first.data.fov = HOVER.fov;
    this.flightPos.arcLengthDivisions = 400;
    this.buildRail([
      ["street", 320, 0],
      ["plaza", 320, 1],
      ["doors", 0, -1],
      ["reception", 380, 2],
      ["liftwalk", 0, -1],
      ["lift", 320, 3],
    ]);
    this.stations = [this.stationFrom("tower", "tower", "-"), this.stationFrom("entrance", "entrance", "-"), this.stationFrom("desk", "desk", "reception"), this.stationFrom("lift", "lift", "lift")];

    // reception is staffed, and colleagues cross the lobby on their way to the lifts
    if (!this.engine.lowTier)
      void this.people
        .add(
          [
            { who: 1, path: [[8.4, -11.75]], face: [4, -4] },
            { who: 0, path: [[-14.2, -8.0], [-3.4, -8.0], [-1.0, -5.6], [-1.0, -2.2], [-1.0, -5.6], [-3.4, -8.0]], speed: 1.0, pause: 0.4 },
            { who: 2, path: [[-13.6, -2.4]], face: [-12.4, -5.5] },
          ],
          this.guideLook,
        )
        .catch(() => {});
    this.root.add(makeMotes(new Box3(new Vector3(-10, 0.2, -13), new Vector3(16, 5, -0.6)), this.engine.quality > 0 ? 1400 : 400));

    // from the air none of this is more than a speck, and it is a third of the scene's draw calls
    this.root.updateMatrixWorld(true);
    const box = new Box3();
    inst.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh || !m.visible) return;
      box.setFromObject(m);
      if (box.max.z < -0.4 && box.max.y < 9 && box.min.z > -27) this.indoors.push(m);
    });

    this.traffic = new Traffic(this);
    void this.traffic.load().catch((e) => console.warn("[fast] traffic unavailable", e));
  }

  protected onNight(on: boolean) {
    this.look.exposure.value = on ? 0.17 : 1;
    this.look.lamp.value = on ? 1 : 0;
  }

  protected labelText(i: number) {
    return i ? tr(arrivalStops[i].label) : ""; // the tower needs no pin
  }

  entryPx() {
    return this.fromLift ? this.rail.length : 0;
  }

  enter() {
    this.greeted = this.fromLift;
    this.panelArmed = !this.fromLift;
    this.doorOpen = this.fromLift ? 0 : 0;
    this.liftOpen = this.fromLift ? 1 : 0;
    if (!this.fromLift && !NO_FLIGHT) this.playOpening();
  }

  /** Fly the opening shot (again). */
  playOpening() {
    if (reducedMotion) return;
    this.engine.input.setRange(this.rail.length, 0);
    this.engine.input.hold = true;
    this.flight = 0;
    this.nudges = 0;
    flying.value = true;
  }

  private land() {
    this.flight = -1;
    this.still = null;
    this.engine.input.hold = false;
    flying.value = false;
  }

  /** Cut to the first stop behind a short dip to black: rushing the flight would be unpleasant to watch. */
  skipOpening() {
    if (this.flight < 0 || cut.peek()) return;
    cut.value = true;
    setTimeout(() => {
      this.land();
      setTimeout(() => (cut.value = false), 60);
    }, 280);
  }

  /** Hold one frame of the flight, 0..1 (for photographs). */
  holdOpening(u: number) {
    this.flight = 0;
    this.still = u;
  }

  onUser(sure = false) {
    // a resting finger or the tail of a page scroll is not a wish to leave
    if (this.flight > 0.6 && (sure || ++this.nudges > 3)) this.skipOpening();
  }

  cameraOverride(pos: Vector3, target: Vector3, time: number): number | void {
    if (this.flight >= 0) {
      const u = this.still ?? MathUtils.clamp(this.flight / FLIGHT, 0, 1);
      // away gently, a long glide, and a soft landing
      const e = u < 0.14 ? (u * u) / 0.28 : u < 0.55 ? u - 0.07 : 0;
      const w = u < 0.55 ? e / 0.48 : 1;
      const k = u < 0.55 ? 0.62 * w : 0.62 + 0.38 * (1 - (1 - (u - 0.55) / 0.45) ** 1.53);
      const t = this.flightPos.getUtoTmapping(this.still === null ? k : u, 0);
      this.flightPos.getPoint(t, pos);
      this.flightTgt.getPoint(t, target);
      const f = t * (OPENING.length - 1);
      const i = Math.min(OPENING.length - 2, Math.floor(f));
      return MathUtils.lerp(OPENING[i][2], OPENING[i + 1][2], MathUtils.smoothstep(f - i, 0, 1));
    }
    // hovering: a drone is never quite still
    const near = MathUtils.clamp(1 - this.engine.input.x / 500, 0, 1);
    if (near > 0) {
      pos.x += Math.sin(time * 0.21) * 1.1 * near;
      pos.y += Math.sin(time * 0.33 + 1) * 0.45 * near;
    }
  }

  placeGuide(guide: Guide) {
    const st = this.standFor(this.fromLift ? 3 : 2);
    guide.root.visible = true;
    if (st) guide.place(st.pos, st.face);
  }

  guidePlan(st: number, guide: Guide, _key = -1) {
    const stand = this.standFor(st >= 3 ? 3 : 2);
    if (stand) guide.walkTo(stand.pos, stand.face);
  }

  protected pointsAt(st: number) {
    return st === 3;
  }

  guideFrame(guide: Guide, st: number, settled: boolean, dt: number) {
    super.guideFrame(guide, st, settled, dt);
    if (st === 2 && settled && !this.greeted) {
      this.greeted = true;
      guide.wave();
    }
  }

  exit() {
    this.fromLift = true;
    if (this.flight >= 0) this.land();
  }

  onEnd() {
    liftPanel.value = true;
  }

  movingBox(cam: { position: Vector3 }) {
    const c = cam.position;
    if (c.z < 0) return this.moveBox.set(v0.set(-15, -0.1, -14), v1.set(15, 2.4, 1));
    return this.moveBox.set(v0.set(c.x - 24, -0.2, c.z - 30), v1.set(c.x + 24, 2.6, c.z + 8));
  }
  private moveBox = new Box3();

  update(dt: number, t: number, px: number) {
    // by the clock, not by the frame: on a slow machine the flight gets coarser, never longer
    const now = performance.now();
    const tick = Math.min((now - this.clock) / 1000, 0.25);
    this.clock = now;
    if (this.flight >= 0 && this.still === null) {
      // the flight waits for the poster to clear, or for the lift doors
      if (ready3d.peek() && (liftPhase.peek() === "idle" || liftPhase.peek() === "opening")) this.flight += tick;
      if (this.flight >= FLIGHT) this.land();
    }
    const cam = this.engine.camera.position;
    const dDoor = cam.distanceTo(this.entrance);
    const aloft = dDoor > 122;
    if (aloft !== this.aloft) {
      this.aloft = aloft;
      for (const m of this.indoors) m.visible = !aloft;
    }
    this.doorOpen = MathUtils.damp(this.doorOpen, dDoor < 8.5 ? 1 : 0, 3.2, dt);
    for (const d of this.doors) d.node.position.x = d.x0 + d.slide * this.doorOpen;
    const dLift = cam.distanceTo(this.liftFront);
    this.liftOpen = MathUtils.damp(this.liftOpen, dLift < 6.5 ? 1 : 0, 2.6, dt);
    for (const d of this.liftDoors) d.node.position.x = d.x0 + d.slide * this.liftOpen;

    if (!aloft) for (const f of this.flags) {
      const pos = f.mesh.geometry.attributes.position;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < pos.count; i++) {
        const x = f.base[i * 3] + FLAG / 2;
        const k = x / FLAG;
        arr[i * 3 + 2] = Math.sin(x * 2.4 - t * 4.2 + f.phase) * 0.13 * k + Math.sin(x * 5.1 - t * 6.3 + f.phase * 2) * 0.04 * k;
        arr[i * 3 + 1] = f.base[i * 3 + 1] - k * k * 0.12;
      }
      pos.needsUpdate = true;
    }
    this.traffic?.update(dt, t);
    this.people.update(dt);
    // the eye opens up on the way in from the bright street
    const inside = MathUtils.smoothstep(-cam.z, -3.2, 2.4);
    // and stops down when the lens looks into the sun
    const glare = MathUtils.smoothstep(this.engine.camera.getWorldDirection(v0).dot(U.uSunDir.value), 0.1, 0.85);
    this.grade.exposure = MathUtils.lerp(this.night ? 1.24 : 0.92 - 0.26 * glare, 1.12, inside);
    this.grade.shafts = this.night ? 0 : MathUtils.lerp(0.5, 0.25, inside);
    this.grade.bloom = this.night ? 0.1 : 0.06;

    // arriving in front of the lift calls it: the floor selector opens once per approach
    const atLift = station.value === 3 && px > this.rail.length - 30 && this.engine.input.settled;
    if (atLift && this.panelArmed && liftPhase.peek() === "idle") {
      this.panelArmed = false;
      if (!autoplay.peek()) liftPanel.value = true;
    } else if (station.value !== 3) this.panelArmed = true;
  }
}
