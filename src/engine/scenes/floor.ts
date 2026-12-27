import { Box3, Color, MathUtils, Matrix4, Mesh, MeshBasicMaterial, Object3D, Vector3, type MeshStandardMaterial } from "three";
import { floors } from "../../content/floors";
import type { Floor } from "../../content/types";
import { t, tr } from "../../i18n";
import { arrived, lang, liftPanel, station } from "../../state";
import { loadTexture } from "../assets";
import { collectSpinners, Flow, type Spinner } from "../fx";
import { callouts } from "../../content/callouts";
import { collectMotions, glowMotion, Openers, Sparks, Spray } from "../motion";
import { Screens } from "../screens";
import type { Guide } from "../guide";
import type { LabelDef } from "../labels";
import { mediaWall, pictureMaterial } from "../materials";
import { makeMotes } from "../motes";
import { People } from "../people";
import { TourScene } from "../scene";
import { floorSignTexture } from "../signs";
import { loadEnv, makeGlow } from "../sky";
import { Stages } from "../stages";
import { animators, type FloorAnimator } from "./exhibits";

type Slider = { node: Object3D; x0: number; slide: number };
const v0 = new Vector3();
const UP = new Vector3(0, 1, 0);

/** Finished floor level of gallery k (1..8) above the plaza; must match tools/blender/building.py. */
export const floorElevation = (k: number) => 8.6 + (k - 1) * 6.4;

/**
 * One gallery floor: the shared hall (baked once), five round stages with the floor's own machines, the
 * city outside the glass at the right height, and a rail that runs lift -> overview -> each stage -> back
 * to the lift. The exhibits are drawn in by a scan line as the doors open; the machine being visited opens
 * up and its parts are named.
 */
export class FloorScene extends TourScene {
  readonly floor: Floor = floors.find((f) => f.id === this.id)!;
  private people = new People(this);
  private liftDoors: Slider[] = [];
  private liftOpen = 0;
  private liftFront = new Vector3(-8, 1.6, -13.6);
  private flows: Flow[] = [];
  private spinners: Spinner[] = [];
  private motions: ((t: number, dt: number) => void)[] = [];
  private screens: Screens | null = null;
  private sparks: Sparks[] = [];
  private sprays: Spray[] = [];
  private animator: FloorAnimator | null = null;
  private overviewStand: { pos: Vector3; face: Vector3 } | null = null;
  private stages!: Stages;
  private openers!: Openers;
  exhibit: Object3D | null = null;

  protected async build() {
    const f = this.floor;
    const level = floors.indexOf(f) + 1;
    await Promise.all([
      this.setSky("sunset", "floor"),
      this.loadTextures(),
      this.loadLightmaps(["lm_floor"]),
      loadEnv(this.engine.renderer, "floor").then((tex) => (this.look.envs.floor = tex)),
    ]);
    this.drop = floorElevation(level);
    this.mirror = true;
    this.backdrop = new Vector3(3, 2.2, -8);
    const accent = new Color(f.accent);
    this.look.accent.value.copy(accent);
    this.look.boxes.floor = { min: new Vector3(-19.4, 0, -14), max: new Vector3(19.4, 6, -0.35), at: new Vector3(3, 1.7, -8) };
    this.guideLook = {
      ...this.look,
      env: this.look.envs.floor,
      envIntensity: 0.8,
      sky: { value: new Color(0.95, 0.93, 0.9) },
      ground: { value: new Color(0.4, 0.39, 0.37) },
      sunCol: { value: new Color(0.25, 0.2, 0.14) },
      sunDir: { value: new Vector3(-0.3, 0.25, 0.9).normalize() },
    };

    const [shell, ex] = await Promise.all([this.addModel("models/floor.glb", { clone: true, lm: "lm_floor" }), this.addModel(`models/ex_${f.id}.glb`, { clone: true, bays: true })]);
    this.exhibit = ex.inst;

    // signs: floor graphic, real project photographs, accent colour
    // a floor with fewer than three photographs of its own borrows the lead picture of other floors
    const pool = [...f.photos, ...floors.filter((o) => o.id !== f.id && o.id !== "roof").map((o) => o.photos[0]).filter(Boolean)];
    const photoTex = await Promise.all(pool.slice(0, 3).map((p) => loadTexture(p.src, { mips: true }).catch(() => null)));
    for (const inst of [shell.inst, ex.inst]) {
      inst.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        const mat = m.material as MeshBasicMaterial;
        if (mat.name === "sign_floor") {
          m.material = mediaWall(floorSignTexture(f.level, f.name, f.accent, 3), accent);
        } else if (mat.name.startsWith("sign_photo")) {
          const tex = photoTex[Number(mat.name.slice(10))];
          if (tex) {
            m.material = pictureMaterial({ map: tex });
            // cover-fit the photograph in its 1.5 x 1.12 frame
            const img = tex.image as { width: number; height: number };
            const ia = img.width / img.height;
            const fa = 1.5 / 1.12;
            if (ia > fa) {
              tex.repeat.set(fa / ia, 1);
              tex.offset.set((1 - fa / ia) / 2, 0);
            } else {
              tex.repeat.set(1, ia / fa);
              tex.offset.set(0, (1 - ia / fa) / 2);
            }
          } else m.visible = false;
        } else if (mat.name === "oak_fin") {
          (mat as unknown as MeshStandardMaterial).color.multiplyScalar(2.1); // the wave overhead sees little light of its own
        } else if (mat.name === "accent") {
          m.material = new MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.7), toneMapped: true });
        }
      });
    }

    for (const n of ["liftDoorL", "liftDoorR"]) {
      const node = this.pivot(n);
      if (node) this.liftDoors.push({ node, x0: node.position.x, slide: Number(node.userData.slide) });
    }
    const exMatrix = new Matrix4().copy(ex.inst.matrixWorld);
    for (const mk of this.markers) {
      if (mk.kind === "glow") {
        const g = makeGlow(String(mk.data.color ?? "#ffffff"), Number(mk.data.size ?? 1.2), mk.pos, 0.7);
        this.root.add(g);
        const gm = glowMotion(g, mk.data);
        if (gm) this.motions.push(gm);
      } else if (mk.kind === "sparks") {
        const sp = new Sparks(mk.pos);
        this.sparks.push(sp);
        this.root.add(sp.points);
      } else if (mk.kind === "spray") {
        const sp = new Spray(Number(mk.data.radius ?? 1), Number(mk.data.height ?? 1.6), { count: 150, cone: true });
        sp.points.position.copy(mk.pos);
        this.sprays.push(sp);
        this.root.add(sp.points);
      } else if (mk.kind === "flow") {
        const fl = new Flow(mk, exMatrix);
        fl.points.name = `flow:${mk.id}`;
        this.flows.push(fl);
        this.root.add(fl.points);
      }
    }
    // visitors on the far side of the gallery, and dust in the low sun
    if (!this.engine.lowTier)
      void this.people
        .add(
          [
            { who: ((this.drop | 0) % 3) as 0 | 1 | 2, path: [[-15.6, -10.8], [-10.2, -10.8]], speed: 0.8, pause: 4, at: 0.4 },
            { who: (((this.drop | 0) + 1) % 3) as 0 | 1 | 2, path: [[3.3, -1.15]], face: [2.4, 6] },
          ],
          this.guideLook ?? this.look,
        )
        .catch(() => {});
    this.stages = new Stages(this.markers, this.look.bays, this.look.accent.value);
    this.openers = new Openers(ex.inst);
    this.root.add(this.stages.group);
    this.grade.exposure = 0.8;
    this.grade.bloom = 0.04;
    this.grade.shafts = 0.22;
    this.grade.lift.setRGB(0.006, 0.006, 0.008);
    this.root.add(makeMotes(new Box3(new Vector3(-10, 0.2, -13.5), new Vector3(18, 4.5, -0.5)), this.engine.quality > 0 ? 1600 : 400));
    this.spinners = collectSpinners(ex.inst);
    this.motions.push(...collectMotions(ex.inst));
    this.screens = new Screens(ex.inst);

    // rail: lift -> overview -> every station -> back to the lift
    const plan: [string, number, number][] = [
      ["arrive", 300, 0],
      ["overview", 260, 0],
    ];
    const via = (after: string) => {
      for (let n = 0; this.marker("cam", `via:${after}:${n}`); n++) plan.push([`via:${after}:${n}`, 0, -1]);
    };
    via("overview");
    f.stations.forEach((s, i) => {
      plan.push([s.id, 380, i + 1]);
      via(s.id);
    });
    via("end");
    plan.push(["lift", 320, f.stations.length + 1]);
    this.buildRail(plan, true);
    this.stations = [this.stationFrom("intro", "-", "arrive"), ...f.stations.map((s) => this.stationFrom(s.id)), this.stationFrom("lift", "lift", "lift")];
    const ov = this.marker("stand", "overview");
    if (ov?.target) this.overviewStand = { pos: ov.pos.clone(), face: ov.target.clone() };

    const make = animators[f.id];
    if (make) this.animator = make({ scene: this, exhibit: ex.inst, flows: this.flows, look: this.look });
  }

  labels(): LabelDef[] {
    const out = super.labels();
    // names of the parts, shown while their machine stands open
    for (const mk of this.markers) {
      if (mk.kind !== "call") continue;
      const [st, n] = mk.id.split(":");
      const text = callouts[this.floor.id]?.[st]?.[Number(n)];
      if (text) out.push({ pos: text.shift ? mk.pos.clone().add(v0.set(...text.shift)) : mk.pos, text: tr(text), index: Number(mk.data.i) + 1, call: true });
    }
    return out;
  }

  /** After dark the hall is lit by its own lamps, and the city glitters behind the glass. */
  protected onNight(on: boolean) {
    this.look.exposure.value = this.look.inside.value = on ? 0.74 : 1;
    this.grade.exposure = on ? 0.9 : 0.8;
    this.grade.shafts = on ? 0 : 0.22;
    this.grade.bloom = on ? 0.06 : 0.04;
  }

  protected labelText(i: number) {
    if (i === 0) return "";
    const s = this.floor.stations[i - 1];
    return s ? tr(s.label) : t("lift");
  }

  enter() {
    this.liftOpen = 1;
    this.stages.reveal();
    this.animator?.enter?.();
  }

  /** The camera circles a little around the machine it is looking at, and keeps clear of every stage. */
  cameraOverride(pos: Vector3, target: Vector3, time: number) {
    const { keys, centers } = this.rail;
    const px = this.engine.input.x;
    const k = this.rail.nearest(px);
    const b = this.stages.list[keys[k].station - 1];
    if (b) {
      const u = MathUtils.clamp((px - centers[k]) / (keys[k].hold / 2 + 200), -1, 1);
      const w = (1 - u * u) ** 2;
      const a = 0.62 * u * w + 0.034 * Math.sin(time * 0.24) * w;
      // the picture is measured from the stage centre, so the exhibit stays put while the hall slides behind it
      v0.subVectors(pos, b.pos).applyAxisAngle(UP, a);
      pos.copy(b.pos).add(v0);
      v0.subVectors(target, b.pos).applyAxisAngle(UP, a);
      target.copy(b.pos).add(v0);
    }
    for (const s of this.stages.list) {
      v0.subVectors(pos, s.pos).setY(0);
      const d = v0.length();
      const min = s.r + 0.6;
      if (d < min) pos.addScaledVector(v0.divideScalar(Math.max(d, 0.01)), min - d);
    }
    pos.x = MathUtils.clamp(pos.x, -18.6, 18.6);
    pos.z = MathUtils.clamp(pos.z, -13.45, -0.95);
  }

  guidePlan(st: number, guide: Guide, key = -1) {
    if (st === 0 && this.overviewStand && this.rail.keys[key]?.id === "overview") {
      guide.walkTo(this.overviewStand.pos, this.overviewStand.face);
      return;
    }
    const stand = this.standFor(st);
    const shot = this.rail.keys[key] ?? this.rail.keys.find((k) => k.station === st);
    if (!stand || !shot) return;
    // the last steps come from beside the visitor, so the guide never crosses in front of the exhibit
    const axis = new Vector3().subVectors(shot.target, shot.pos).setY(0).normalize();
    const right = new Vector3(-axis.z, 0, axis.x);
    const side = Math.sign(new Vector3().subVectors(stand.pos, shot.pos).dot(right)) || 1;
    const beside = shot.pos.clone().addScaledVector(right, side * 2).addScaledVector(axis, 0.5).setY(0);
    beside.x = MathUtils.clamp(beside.x, -18.4, 18.4);
    beside.z = MathUtils.clamp(beside.z, -13.3, -0.8);
    const near = guide.distanceTo(stand.pos) < 2.4;
    guide.walkTo(stand.pos, stand.face, near ? [] : [...this.stages.route(guide.pos, beside, (i) => this.front(i)), beside]);
  }

  /**
   * The guide presents from beside the stage, a step behind its middle: near enough to point, never in
   * front of the machine, and on the side away from the text.
   */
  standFor(st: number) {
    const s = this.stages.list[st - 1];
    const shot = this.rail.keys.find((k) => k.station === st);
    if (!s || !shot) return super.standFor(st);
    const axis = new Vector3().subVectors(shot.target, shot.pos).setY(0).normalize();
    const right = new Vector3(-axis.z, 0, axis.x);
    if (lang.peek() === "ar" && !this.engine.portrait) right.negate();
    // on Level 01 the boards fill the picture, so he talks from just outside it, next to the visitor
    const about = this.floor.id === "about";
    const reach = s.r + (about ? 0.95 : 0.45);
    let best: Vector3 | null = null;
    for (const deg of about ? [-36, -48, -24] : [22, 40, 5, -14, -32]) {
      const a = MathUtils.degToRad(deg);
      const p = s.pos.clone().setY(0).addScaledVector(right, Math.cos(a) * reach).addScaledVector(axis, Math.sin(a) * reach);
      const free = Math.abs(p.x) < 18.4 && p.z > -13.4 && p.z < -0.7 && this.stages.list.every((o) => o === s || Math.hypot(o.pos.x - p.x, o.pos.z - p.z) > o.r + 0.3);
      if (free) {
        best = p;
        break;
      }
    }
    return best ? { pos: best, face: shot.pos } : super.standFor(st);
  }

  /** Direction from a stage towards the visitor's place in front of it. */
  private front(i: number) {
    const key = this.rail.keys.find((k) => k.station === i + 1);
    return key ? new Vector3().subVectors(key.pos, this.stages.list[i].pos).setY(0).normalize() : new Vector3(0, 0, -1);
  }

  protected pointsAt(st: number) {
    return st >= 1;
  }

  onEnd() {
    liftPanel.value = true;
  }

  update(dt: number, time: number, px: number) {
    const cam = this.engine.camera.position;
    this.liftOpen = MathUtils.damp(this.liftOpen, cam.distanceTo(this.liftFront) < 6.5 ? 1 : 0, 2.6, dt);
    for (const d of this.liftDoors) d.node.position.x = d.x0 + d.slide * this.liftOpen;
    const at = station.peek() - 1;
    const here = this.stages.list[at] ? at : -1;
    this.stages.update(dt, here);
    const open = here >= 0 && arrived.peek() && this.stages.revealed ? here : -1;
    this.openers.update(dt, open);
    this.opened = open >= 0 && this.openers.amount(open) > 0.8 ? open + 1 : -1;
    for (const s of this.spinners) s.node.rotateOnAxis(s.axis, s.speed * dt * (s.bay === undefined ? 1 : this.openers.amount(s.bay)));
    for (const f of this.flows) f.update(time);
    for (const mo of this.motions) mo(time, dt);
    for (const sp of this.sparks) sp.update(dt);
    for (const sp of this.sprays) sp.update(dt);
    this.people.update(dt);
    this.screens?.update(dt, time);
    this.animator?.update(dt, time, px);
  }
}
