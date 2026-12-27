import { AdditiveBlending, BackSide, CanvasTexture, Color, DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, ImageBitmapLoader, LinearFilter, Mesh, PMREMGenerator, RepeatWrapping, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Texture, Vector3, WebGLRenderer } from "three";
import { loadTexture, url } from "./assets";
import { DECL, TONE, U } from "./gfx/shared";
import type { Look } from "./materials";

export type SkyName = "sunset" | "dusk" | "night";
type RGB = [number, number, number];

/**
 * The skies of the visit: two measured from the rendered panoramas (tools/sky.mjs writes them to
 * _work/sky.json) and the night the second one turns into, with a moon for a sun. Radiance is relative to a sunlit white wall at about 1.5.
 */
const SKIES: Record<SkyName, { dir: RGB; sun: RGB; up: RGB; hor: RGB; low: RGB; airA: RGB; airB: RGB; air: [number, number, number]; lamp: number; night: number }> = {
  sunset: { dir: [-0.5279, 0.2164, 0.8212], sun: [5.4, 3.15, 1.5], up: [0.36, 0.38, 0.52], hor: [0.62, 0.5, 0.42], low: [1.9, 1.1, 0.5], airA: [0.62, 0.54, 0.54], airB: [2.1, 1.2, 0.56], air: [0.00088, 0.011, 0.9], lamp: 0.1, night: 0 },
  dusk: { dir: [-0.5407, 0.0305, 0.8406], sun: [0.95, 0.3, 0.08], up: [0.155, 0.155, 0.285], hor: [0.31, 0.195, 0.22], low: [1.7, 0.5, 0.15], airA: [0.26, 0.2, 0.28], airB: [1.7, 0.52, 0.17], air: [0.00082, 0.013, 0.88], lamp: 1, night: 0 },
  night: { dir: [-0.44, 0.47, 0.765], sun: [0.14, 0.21, 0.38], up: [0.026, 0.038, 0.088], hor: [0.056, 0.054, 0.1], low: [0.16, 0.09, 0.12], airA: [0.042, 0.044, 0.088], airB: [0.075, 0.075, 0.13], air: [0.00082, 0.013, 0.88], lamp: 1, night: 0.92 },
};

/** Point every shader at this sky's sun, colours and air. */
export function applySky(name: SkyName) {
  const k = SKIES[name];
  U.uSunDir.value.set(...k.dir).normalize();
  U.uSunCol.value.setRGB(...k.sun);
  U.uSkyUp.value.setRGB(...k.up);
  U.uSkyHor.value.setRGB(...k.hor);
  U.uSkySun.value.setRGB(...k.low);
  U.uFogA.value.setRGB(...k.airA);
  U.uFogB.value.setRGB(...k.airB);
  U.uFogK.value.set(k.air[0], k.air[1], k.air[2], 0);
  U.uLamp.value = k.lamp;
  U.uNight.value = k.night;
  U.uDusk.value = name === "sunset" ? 0 : 1;
}

const NIGHT = { up: [0.03, 0.04, 0.095], hor: [0.062, 0.052, 0.1], low: [0.3, 0.1, 0.07], airA: [0.036, 0.036, 0.075], airB: [0.3, 0.11, 0.075] } as const;
const c0 = new Color();
/** Evening turning to night over the city: 0 = the dusk sky as it is, 1 = dark, with the lights carrying the picture. */
export function nightfall(k: number, moon = false) {
  const d = SKIES.dusk;
  const go = (u: { value: Color }, a: RGB, b: readonly number[]) => u.value.setRGB(a[0], a[1], a[2]).lerp(c0.setRGB(b[0], b[1], b[2]), k);
  go(U.uSkyUp, d.up, NIGHT.up);
  go(U.uSkyHor, d.hor, NIGHT.hor);
  go(U.uSkySun, d.low, NIGHT.low);
  go(U.uFogA, d.airA, NIGHT.airA);
  go(U.uFogB, d.airB, NIGHT.airB);
  if (moon) U.uSunCol.value.setRGB(...SKIES.night.sun);
  else U.uSunCol.value.setRGB(...d.sun).multiplyScalar(Math.max(0, 1 - k * 1.6));
  U.uNight.value = k;
}

/** Runtime light for people and vehicles out of doors: open sky above, warm ground below. */
export function applyRig(look: Look, name: SkyName, scale = 1) {
  const k = SKIES[name];
  look.sunCol.value.setRGB(0, 0, 0);
  look.sunDir.value.set(...k.dir).normalize();
  if (name === "night") {
    // under the street lamps; scenes dim everything baked by day, these included, so they start out strong
    look.sky.value.setRGB(0.55 * scale, 0.6 * scale, 0.9 * scale);
    look.ground.value.setRGB(2.3 * scale, 1.5 * scale, 0.85 * scale);
    return;
  }
  look.sky.value.setRGB(k.up[0] * 1.5 * scale, k.up[1] * 1.45 * scale, k.up[2] * 1.4 * scale);
  look.ground.value.setRGB(k.hor[0] * 0.75 * scale, k.hor[1] * 0.68 * scale, k.hor[2] * 0.6 * scale);
}

const envCache = new Map<string, Promise<Texture>>();
const flipLoader = new ImageBitmapLoader();
flipLoader.setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });

/** Panoramas store radiance as sqrt( value / 16 ), so lamps and sunny windows stay far brighter than walls. */
function decodePano(bmp: ImageBitmap) {
  const { width: w, height: h } = bmp;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(bmp, 0, 0);
  const src = x.getImageData(0, 0, w, h).data;
  const lut = Uint16Array.from({ length: 256 }, (_, i) => DataUtils.toHalfFloat((i / 255) ** 2 * 16));
  const one = DataUtils.toHalfFloat(1);
  const out = new Uint16Array(w * h * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = lut[src[i]];
    out[i + 1] = lut[src[i + 1]];
    out[i + 2] = lut[src[i + 2]];
    out[i + 3] = one;
  }
  const t = new DataTexture(out, w, h);
  t.type = HalfFloatType;
  t.wrapS = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.mapping = EquirectangularReflectionMapping;
  t.needsUpdate = true;
  return t;
}

/** Prefiltered reflection map of an interior, from its small rendered panorama. */
export function loadEnv(renderer: WebGLRenderer, name: string): Promise<Texture> {
  let p = envCache.get(name);
  if (!p) {
    p = flipLoader.loadAsync(url(`tex/env_${name}.webp`)).then((bmp) => {
      const eq = decodePano(bmp);
      const pm = new PMREMGenerator(renderer);
      const rt = pm.fromEquirectangular(eq);
      pm.dispose();
      eq.dispose();
      return rt.texture;
    });
    envCache.set(name, p);
  }
  return p;
}

const VS = /* glsl */ `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; gl_Position.z = p.w * 0.999999; }`;

// The panorama holds zenith to 6 degrees below the horizon as sqrt( radiance / 6 ), without the sun itself.
// Clouds travel: two copies slide along the wind and cross-fade, so there is never a jump.
const FS = /* glsl */ `
varying vec3 vD; uniform sampler2D tSky;
vec3 pano( vec2 uv ) { vec3 c = texture2D( tSky, vec2( fract( uv.x ), clamp( uv.y, 0.002, 0.998 ) ) ).rgb; return c * c * 6.0; }
void main() {
  vec3 d = normalize( vD ); float az = atan( d.z, d.x ) / 6.2831853 + 0.5, el = asin( clamp( d.y, -1.0, 1.0 ) ); vec2 uv = vec2( az, ( 1.5707963 - el ) / 1.6755161 );
  float up = smoothstep( 0.02, 0.3, d.y ) * ( 1.0 - smoothstep( 0.86, 0.97, d.y ) ), T = uTime / 110.0;
  vec2 w = vec2( 0.034 / max( 0.35, sqrt( 1.0 - d.y * d.y ) ), 0.006 ) * up; float a = fract( T ), b = fract( T + 0.5 );
  vec3 c = mix( pano( uv + w * ( a - 0.5 ) ), pano( uv + w * ( b - 0.5 ) ), abs( a * 2.0 - 1.0 ) );
  c = mix( c, mix( c, dot( c, vec3( 0.3, 0.45, 0.25 ) ) * vec3( 0.55, 0.78, 1.4 ), 0.94 ) * vec3( 0.105, 0.12, 0.155 ), min( 1.0, uNight * 1.09 ) );
  float s = dot( d, uSunDir );
  if ( uDusk > 0.5 && d.y > 0.2 ) { vec2 g = vec2( az * 420.0, el * 130.0 ); vec2 h = fHash2( floor( g ) ), f = fract( g ) - 0.2 - 0.6 * h; float tw = 0.7 + 0.3 * sin( uTime * ( 1.0 + 3.0 * h.x ) + h.y * 40.0 ); c += vec3( 0.8, 0.86, 1.0 ) * step( 0.93, fHash( floor( g ) + 3.0 ) ) * smoothstep( 0.09, 0.0, length( f ) ) * smoothstep( 0.2, 0.6, d.y ) * tw * ( 1.0 + uNight ) * ( 1.0 - smoothstep( 0.15, 0.6, c.r ) ); }
  if ( uCapture < 0.5 ) c += uSunCol * ( 42.0 * smoothstep( 0.99994, 0.99998, s ) + 0.55 * pow( max( s, 0.0 ), 1400.0 ) + 0.06 * pow( max( s, 0.0 ), 120.0 ) ) * smoothstep( -0.012, 0.004, d.y );
  c = mix( c, fAir( d ), exp( -max( d.y, 0.0 ) * 30.0 ) * 0.86 ); if ( d.y < 0.0 ) c = fAir( d );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const domes = new Map<SkyName, Promise<Mesh>>();
/** Sky dome for a scene; the texture and material are shared, the mesh is not. */
export async function makeSky(name: SkyName): Promise<Mesh> {
  let p = domes.get(name);
  if (!p) {
    p = loadTexture(`tex/sky_${name === "night" ? "dusk" : name}.webp`, { mips: false, srgb: false }).then((t) => {
      const m = new ShaderMaterial({ uniforms: { ...U, tSky: { value: t } }, vertexShader: VS, fragmentShader: `${DECL}\n${TONE}\n${FS}`, side: BackSide, depthWrite: false });
      return new Mesh(new SphereGeometry(900, 40, 24), m);
    });
    domes.set(name, p);
  }
  const base = await p;
  const mesh = new Mesh(base.geometry, base.material);
  mesh.renderOrder = 3; // after everything solid, so only open sky is shaded
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.userData.noSun = true;
  return mesh;
}

let glowTex: CanvasTexture | null = null;
/** Soft additive halo used on lamps and headlights: the wide half of bloom. */
export function makeGlow(color: string | number, size: number, at: Vector3, opacity = 0.9): Sprite {
  if (!glowTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,0.55)");
    g.addColorStop(0.45, "rgba(255,255,255,0.14)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    glowTex = new CanvasTexture(c);
  }
  const m = new SpriteMaterial({ map: glowTex, color: new Color(color), blending: AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false, toneMapped: false });
  const s = new Sprite(m);
  s.scale.setScalar(size);
  s.position.copy(at);
  s.renderOrder = 5;
  return s;
}
