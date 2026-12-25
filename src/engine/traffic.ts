import { Color, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, Vector3 } from "three";
import { loadGLB } from "./assets";
import { applyMaterials } from "./materials";
import { People } from "./people";
import { makeGlow } from "./sky";
import type { TourScene } from "./scene";

type Car = { node: Object3D; lane: number; x: number; v: number; v0: number; len: number };

// three.js coordinates (Blender y -> -z). Lanes of the boulevard in front of the tower.
const LANES = [
  { z: 19.8, dir: -1 },
  { z: 23.4, dir: -1 },
  { z: 29.4, dir: 1 },
  { z: 33.0, dir: 1 },
] as const;
const ROAD_Y = -0.15;
const HALF = 190;
const PAINTS = [0xc4c6c8, 0x23272c, 0xa39471, 0x173f6e, 0x741616, 0x9fa4a9, 0x323e30, 0x121417];

/**
 * Life on the street that does not depend on the camera: cars keep their lanes and their distance, and
 * stop at the crossing while the visitor walks over; pedestrians stroll the pavement and pause to let
 * the visitor pass.
 */
export class Traffic {
  private cars: Car[] = [];
  private people: People;
  private root = new Group();
  private crossing = 0;

  constructor(private scene: TourScene) {
    scene.root.add(this.root);
    this.people = new People(scene);
  }

  async load() {
    const low = this.scene.engine.lowTier;
    const gltf = await loadGLB("models/cars.glb");
    const src = gltf.scene.clone(true);
    applyMaterials(src, this.scene.look);
    const styles = src.children.filter((c) => c.name.startsWith("car_"));
    if (!styles.length) return;
    const perLane = low ? 3 : 5;
    let n = 0;
    LANES.forEach((lane, li) => {
      for (let i = 0; i < perLane; i++) {
        const proto = styles[(n * 3 + li) % styles.length];
        const node = proto.clone(true);
        const paint = new Color(PAINTS[(n * 5 + li * 3) % PAINTS.length]);
        node.traverse((o) => {
          const m = o as Mesh;
          if (m.isMesh && (m.material as MeshStandardMaterial).name === "carpaint") {
            const mat = (m.material as MeshStandardMaterial).clone();
            mat.onBeforeCompile = (m.material as MeshStandardMaterial).onBeforeCompile;
            mat.customProgramCacheKey = (m.material as MeshStandardMaterial).customProgramCacheKey;
            mat.color = paint;
            // clear lacquer over the paint: it carries the street's reflection
            mat.roughness = 0.16;
            mat.metalness = 0.35;
            mat.envMapIntensity = 1.15;
            m.material = mat;
          }
          o.matrixAutoUpdate = true;
          if (m.isMesh && m.userData.cast) this.scene.movers.push(m);
          m.userData.cast = false;
        });
        node.rotation.y = lane.dir > 0 ? 0 : Math.PI;
        const len = Number(proto.userData.len ?? 4.8);
        // with the camera pipeline on, bloom does this from the lamps themselves
        if (!this.scene.engine.quality) {
          node.add(makeGlow(0xfff0d0, 1.6, new Vector3(len / 2 + 0.4, 0.7, 0), 0.4));
          node.add(makeGlow(0xff3020, 1.2, new Vector3(-len / 2 - 0.35, 0.85, 0), 0.4));
        }
        this.root.add(node);
        const v0 = 9.5 + ((n * 37) % 10) * 0.42;
        this.cars.push({ node, lane: li, x: -HALF + ((i + ((li * 0.37) % 1)) / perLane) * HALF * 2 + ((n * 13) % 9), v: v0, v0, len });
        n++;
      }
    });
    await this.loadPeds(low ? 2 : 5);
  }

  private async loadPeds(count: number) {
    // pavement on the plaza side: close to the kerb and one line further in; one walker across the road
    const rows: [number, number][] = [
      [16.4, 48],
      [14.6, 48],
      [13.2, 40],
      [37.6, 60],
      [16.0, 44],
    ];
    await this.people.add(
      rows.slice(0, count).map(([z, h], i) => ({ who: (i % 3) as 0 | 1 | 2, path: i % 2 ? [[-h, z], [h, z]] : [[h, z], [-h, z]], speed: 0.92 + (i % 3) * 0.07, at: 0.3 + i * 0.13 })),
      this.scene.look,
    );
  }

  update(dt: number, _t: number) {
    const cam = this.scene.engine.camera.position;
    // the visitor is on (or stepping onto) the carriageway: the crossing signal holds the traffic
    const onRoad = cam.z > 16.2 && cam.z < 36.2 && Math.abs(cam.x) < 14;
    this.crossing = MathUtils.damp(this.crossing, onRoad ? 1 : 0, 6, dt);
    const hold = this.crossing > 0.5;

    for (const c of this.cars) {
      const lane = LANES[c.lane];
      let limit = c.v0;
      // stop line 7.5 m before the crossing, seen from the car's direction of travel
      const s = c.x * lane.dir; // distance along travel
      const stopAt = -7.5;
      if (hold && s < stopAt) limit = Math.min(limit, Math.sqrt(Math.max(0, 2 * 4.2 * (stopAt - s - 0.4))));
      // keep distance to the car in front in the same lane
      for (const o of this.cars) {
        if (o === c || o.lane !== c.lane) continue;
        let gap = (o.x - c.x) * lane.dir;
        if (gap < 0) gap += HALF * 2;
        gap -= (o.len + c.len) / 2 + 2.2;
        if (gap < 30) limit = Math.min(limit, Math.max(0, o.v + gap * 0.9));
      }
      c.v = limit < c.v ? Math.max(limit, c.v - 6.5 * dt) : Math.min(limit, c.v + 2.4 * dt);
      c.x += c.v * dt * lane.dir;
      if (c.x > HALF) c.x -= HALF * 2;
      else if (c.x < -HALF) c.x += HALF * 2;
      c.node.position.set(c.x, ROAD_Y, lane.z);
    }

    this.people.update(dt);
  }
}
