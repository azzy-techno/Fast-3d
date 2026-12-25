import { AnimationMixer, MathUtils, MeshStandardMaterial, Object3D, SkinnedMesh, Vector3, type AnimationAction, type AnimationClip } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadGLB } from "./assets";
import { dynMaterial, type Look } from "./materials";
import type { TourScene } from "./scene";

const FILES = ["models/ped-1.glb", "models/ped-2.glb", "models/ped-3.glb"];
const step = new Vector3();

/** `path` walks a loop (or back and forth with `turn`); a single point stands and faces `face`. */
export type Person = { who: 0 | 1 | 2; path: [number, number][]; face?: [number, number]; speed?: number; pause?: number; at?: number; y?: number };

type Walker = Person & { node: Object3D; mixer: AnimationMixer; walk: AnimationAction; idle: AnimationAction | null; pos: Vector3; leg: number; w: number; wait: number; heading: number; meshes: SkinnedMesh[] };

/**
 * People going about their day around the visitor: they walk their round, pause at its corners, and stop
 * for anyone standing in their way.
 */
export class People {
  readonly list: Walker[] = [];

  constructor(private scene: TourScene) {}

  async add(people: Person[], look: Look) {
    const gl = await Promise.all(FILES.map((f) => loadGLB(f)));
    const clips: AnimationClip[] = gl[0].animations;
    const walkClip = clips.find((c) => c.name === "Walk");
    const idleClip = clips.find((c) => c.name === "Idle");
    if (!walkClip) return;
    people.forEach((p, i) => {
      const node = cloneSkinned(gl[p.who].scene) as Object3D;
      const meshes: SkinnedMesh[] = [];
      node.traverse((o) => {
        const sm = o as SkinnedMesh;
        if (!sm.isSkinnedMesh) return;
        sm.material = dynMaterial(sm.material as MeshStandardMaterial, look);
        sm.frustumCulled = false;
        meshes.push(sm);
      });
      const mixer = new AnimationMixer(node);
      const walk = mixer.clipAction(walkClip);
      walk.play();
      walk.time = (i * 0.37) % walkClip.duration;
      const idle = idleClip ? mixer.clipAction(idleClip) : null;
      if (idle) {
        idle.play();
        idle.time = (i * 1.7) % idleClip!.duration;
      }
      const moving = p.path.length > 1;
      const a = p.path[0];
      const b = p.face ?? p.path[1] ?? a;
      const w: Walker = { ...p, node, mixer, walk, idle, meshes, pos: new Vector3(a[0], p.y ?? 0, a[1]), leg: moving ? 1 : 0, w: moving ? 1 : 0, wait: 0, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
      if (moving && p.at) w.pos.set(MathUtils.lerp(a[0], p.path[1][0], p.at), p.y ?? 0, MathUtils.lerp(a[1], p.path[1][1], p.at));
      walk.setEffectiveWeight(Math.max(0.001, w.w));
      idle?.setEffectiveWeight(1 - w.w);
      node.position.copy(w.pos);
      node.rotation.y = w.heading;
      this.scene.root.add(node);
      this.scene.movers.push(...meshes);
      this.list.push(w);
    });
  }

  update(dt: number) {
    const cam = this.scene.engine.camera.position;
    const lean = this.scene.engine.lean;
    const guide = this.scene.engine.guide.pos;
    for (const p of this.list) {
      p.node.visible = !lean;
      if (lean) continue;
      let go = 0;
      if (p.path.length > 1) {
        const to = p.path[p.leg];
        step.set(to[0] - p.pos.x, 0, to[1] - p.pos.z);
        const left = step.length();
        step.normalize();
        // someone in the way: the visitor (camera) or the guide
        const blocked = (x: number, z: number) => {
          const dx = x - p.pos.x;
          const dz = z - p.pos.z;
          const ahead = dx * step.x + dz * step.z;
          return ahead > -0.2 && ahead < 2.2 && Math.abs(dx * step.z - dz * step.x) < 1.1;
        };
        p.wait = Math.max(0, p.wait - dt);
        go = p.wait > 0 || blocked(cam.x, cam.z) || blocked(guide.x, guide.z) ? 0 : 1;
        if (go) {
          let d = Math.atan2(step.x, step.z) - p.heading;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          p.heading += d * Math.min(1, dt * 4);
          if (Math.abs(d) > 0.9) go = 0.25;
        }
        if (left < 0.12) {
          p.leg = (p.leg + 1) % p.path.length;
          p.wait = p.pause ?? 0;
        }
        p.pos.addScaledVector(step, Math.min(left, (p.speed ?? 0.95) * p.w * go * dt));
      }
      p.w = MathUtils.damp(p.w, go, 5, dt);
      p.node.position.copy(p.pos);
      p.node.rotation.y = p.heading;
      p.walk.setEffectiveWeight(Math.max(0.001, p.w));
      p.idle?.setEffectiveWeight(1 - p.w);
      if (p.pos.distanceToSquared(cam) < 4900) p.mixer.update(dt);
    }
  }
}
