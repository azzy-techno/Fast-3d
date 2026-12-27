import type { WebGLRenderer } from "three";
import type { CityDetail } from "../city";
import type { PostLevel } from "./post";

/** 0 phones and weak machines · 1 integrated graphics · 2 gaming-class · 3 everything on. */
export type Quality = 0 | 1 | 2 | 3;
export type Level = {
  /** Canvas size in millions of pixels while the camera moves, outdoors and in (0 = the canvas follows the scene). */
  out: [number, number];
  /** The same while it stands still and the picture is looked at. */
  rest: number;
  /** Largest share of the screen's own pixels to fill while moving. */
  move: number;
  /** Highest scene pixels per CSS pixel, and the floor the governor may trade down to. */
  prMax: number;
  /** Where to start; the governor goes up or down from here. */
  prStart: number;
  prMin: number;
  post: PostLevel | null;
  city: CityDetail;
  /** Size of the scene's own sun map, and of the moving-things map (0 = none). */
  near: number;
  moving: number;
  /** Floor mirror resolution relative to the picture (0 = room reflection map only). */
  mirror: number;
  /** Face size of the city picture behind the gallery windows. */
  view: number;
};

export const LEVELS: Record<Quality, Level> = {
  0: { out: [0, 0], rest: 0, move: 1, prMax: 1.6, prStart: 1.6, prMin: 0.7, post: null, city: { shadow: 2048, cube: 128, ao: 512, life: 0.45, trees: 0.55 }, near: 1536, moving: 0, mirror: 0, view: 640 },
  1: { out: [1.2, 1.85], rest: 2.4, move: 0.9, prMax: 0.9, prStart: 0.82, prMin: 0.56, post: { packed: true, light: true, bloom: true, ao: 6, shafts: true, lens: false }, city: { shadow: 4096, cube: 256, ao: 1024, life: 0.7, trees: 0.7 }, near: 3072, moving: 1024, mirror: 0, view: 1024 },
  2: { out: [5, 5], rest: 6, move: 1, prMax: 1.5, prStart: 1.25, prMin: 0.7, post: { bloom: true, ao: 9, shafts: true, lens: true }, city: { shadow: 4096, cube: 256, ao: 1024, life: 1, trees: 1 }, near: 4096, moving: 1024, mirror: 0.5, view: 1536 },
  3: { out: [9, 9], rest: 9, move: 1, prMax: 2, prStart: 1.5, prMin: 0.8, post: { bloom: true, ao: 14, shafts: true, lens: true }, city: { shadow: 8192, cube: 512, ao: 1024, life: 1, trees: 1.3 }, near: 4096, moving: 2048, mirror: 0.75, view: 1536 },
};

/** First guess from the graphics card's name; the frame governor corrects it while the visitor walks. */
export function detectQuality(r: WebGLRenderer, low: boolean): Quality {
  const q = new URLSearchParams(location.search).get("gfx") ?? localStorage.getItem("fast.gfx");
  if (q !== null && /^[0-3]$/.test(q)) return Number(q) as Quality;
  if (low) return 0;
  const gl = r.getContext();
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "");
  if (/SwiftShader|llvmpipe|Basic Render/i.test(name)) return 0;
  if (/RTX [2-9]0[6-9]0|RTX [45]0\d0|RX (6[789]|7[6-9]|9)\d\d0?|Apple M\d+ (Pro|Max|Ultra)/i.test(name)) return 3;
  if (/RTX|GTX 1[06]\d0|RX \d{3,4}|Apple M|Arc/i.test(name)) return 2;
  return 1;
}
