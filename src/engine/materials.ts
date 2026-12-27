import { Color, DoubleSide, FrontSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, ShaderChunk, ShaderMaterial, Texture, Vector3, Vector4, type Material, type MeshBasicMaterialParameters, type WebGLProgramParametersWithUniforms } from "three";
import { bindShared, DECL, TONE, U } from "./gfx/shared";
import { cityMaterial, ROOMS, TAIL } from "./city/facade";

/** Baked lighting is stored as sqrt(value / RANGE); see tools/blender/fastlib.py. */
export const RANGE = 4;

// Without the camera pipeline (phones, weak machines) the same film curve is applied by the materials.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,
  "vec3 CustomToneMapping( vec3 color ) { vec3 x = max( color * toneMappingExposure, vec3( 0.0 ) ); x = clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 ); return x; }",
);

export type Box = { min: Vector3; max: Vector3; at: Vector3 };

/** Per-scene lighting state shared by every material in that scene. */
export type Look = {
  env: Texture | null;
  envIntensity: number;
  exposure: { value: number };
  /** The same for what stands indoors, which the evening outside does not darken. */
  inside: { value: number };
  /** Street lamps and floodlights on baked surfaces, 0..1: daylight bakes know nothing of them. */
  lamp: { value: number };
  sky: { value: Color };
  ground: { value: Color };
  sunDir: { value: Vector3 };
  sunCol: { value: Color };
  lightmaps: Record<string, Texture>;
  textures: Record<string, Texture>;
  /** Named reflection maps for parts of the scene (e.g. an interior seen from outside). */
  envs: Record<string, Texture>;
  /** Room each named reflection map was rendered in, so reflections line up with the walls. */
  boxes: Record<string, Box>;
  /** Exhibition stages (x, z, brightness, scan height) and the floor's accent, for materials that stand on them. */
  bays: { value: Vector4[] };
  accent: { value: Color };
};

export const makeLook = (): Look => ({
  env: null,
  envIntensity: 1,
  exposure: { value: 1 },
  inside: { value: 1 },
  lamp: { value: 0 },
  sky: { value: new Color(0.55, 0.6, 0.7) },
  ground: { value: new Color(0.22, 0.2, 0.18) },
  sunDir: { value: new Vector3(0.4, 0.5, 0.6).normalize() },
  sunCol: { value: new Color(0, 0, 0) },
  lightmaps: {},
  textures: {},
  envs: {},
  boxes: {},
  bays: { value: Array.from({ length: 5 }, () => new Vector4(0, 999, 1, 99)) },
  accent: { value: new Color(0.2, 0.6, 1) },
});

type Mode = "lm" | "vc" | "dyn";
type Extra = { box?: Box; mirror?: boolean; bays?: boolean; inside?: boolean };
const DARK = { value: 0 };

// Exhibits stand on stages. The one being visited is lit, its neighbours step back; and when the lift
// doors open each machine is first a glowing drawing, turned into the real thing by a rising scan line.
const BAY_V = /* glsl */ `
vBay = vec2( 1.0, 9.0 );
for ( int i = 0; i < 5; i ++ ) { vec2 q = vFW.xz - uBay[ i ].xy; if ( dot( q, q ) < 7.8 ) vBay = vec2( uBay[ i ].z, uBay[ i ].w - vFW.y ); }`;
const BAY_F = /* glsl */ `
if ( vBay.y < 0.0 ) {
  vec3 bn = normalize( cross( dFdx( vFW ), dFdy( vFW ) ) ), bv = normalize( cameraPosition - vFW ), bg = abs( fract( vFW * 3.0 ) - 0.5 );
  bg *= step( abs( bn ), vec3( 0.8 ) ); float ln = smoothstep( 0.46, 0.5, max( bg.x, max( bg.y, bg.z ) ) );
  gl_FragColor.rgb = uAccent * ( 0.12 + 1.1 * pow( 1.0 - abs( dot( bn, bv ) ), 2.0 ) + 0.5 * ln );
} else gl_FragColor.rgb *= vBay.x;
gl_FragColor.rgb += uAccent * 4.0 * exp( -abs( vBay.y ) * 24.0 ) * step( vBay.y, 6.0 );
`;
const BAY_U = "uniform vec4 uBay[ 5 ];\n", BAY_FU = "uniform vec3 uAccent;\nvarying vec2 vBay;\n";

const FAST = /* glsl */ `
${DECL}
uniform float fastExposure, fastLamp; uniform vec3 fastSky, fastGround, fastSunDir, fastSunCol, fastBoxA, fastBoxB, fastBoxP;
varying vec3 vFW;
`;

// Replaces the stock lights_fragment_maps chunk. Soft light (sky, lamps, bounce) comes from the bake, or
// from a tiny rig for things that move; the sun is real, with shadows; reflections follow the room.
const MAPS = /* glsl */ `
vec3 fastN = inverseTransformDirection( geometryNormal, viewMatrix ), fastG = inverseTransformDirection( normalize( vNormal ), viewMatrix );
#ifdef DOUBLE_SIDED
  if ( ! gl_FrontFacing ) fastG = -fastG;
#endif
#if defined( RE_IndirectDiffuse )
  #if defined( FAST_LM )
    vec3 fastBake = texture2D( lightMap, vLightMapUv ).rgb;
    fastBake = fastBake * fastBake * ${RANGE.toFixed(1)};
  #elif defined( FAST_VC )
    vec3 fastBake = vColor.rgb;
    fastBake = fastBake * fastBake * ${RANGE.toFixed(1)};
  #else
    vec3 fastBake = mix( fastGround, fastSky, fastN.y * 0.5 + 0.5 ) + fastSunCol * max( dot( fastN, fastSunDir ), 0.0 );
  #endif
  irradiance = fastBake * PI * fastExposure;
  #if defined( FAST_LM ) || defined( FAST_VC )
    if ( fastLamp > 0.0 ) { // pools of lamplight near the street, floodlights on the crown (building.py: the roof is 59.8 m up)
      float fh = vFW.y + uDrop;
      irradiance += vec3( 1.0, 0.63, 0.34 ) * fastLamp * clamp( dot( fastBake, vec3( 0.75 ) ), 0.0, 1.0 ) * ( 2.3 * exp( -max( fh, 0.0 ) / 5.5 ) + 1.9 * smoothstep( 57.0, 65.0, fh ) + 0.3 );
    }
  #endif
#endif
float fastSh = fSun( vFW, fastG );
if ( fastSh > 0.0 ) {
  vec3 fastE = uSunCol * fastSh * max( dot( fastN, uSunDir ), 0.0 );
  reflectedLight.directDiffuse += fastE * BRDF_Lambert( material.diffuseColor );
  reflectedLight.directSpecular += min( fastE * BRDF_GGX( normalize( ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz ), geometryViewDir, geometryNormal, material ), vec3( 40.0 ) );
}
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  float fastOcc = clamp( dot( fastBake, vec3( 0.5 ) ) + 0.12, 0.0, 1.0 );
  vec3 fastV = inverseTransformDirection( geometryViewDir, viewMatrix ), fastR = reflect( -fastV, fastN );
  fastR = normalize( mix( fastR, fastN, material.roughness * material.roughness ) );
  #ifdef FAST_BOX
    { vec3 inv = 1.0 / ( fastR + vec3( equal( fastR, vec3( 0.0 ) ) ) * 1e-4 ), t = max( ( fastBoxA - vFW ) * inv, ( fastBoxB - vFW ) * inv ); fastR = vFW + fastR * max( min( t.x, min( t.y, t.z ) ), 0.0 ) - fastBoxP; }
  #endif
  vec3 fastRad = textureCubeUV( envMap, envMapRotation * fastR, material.roughness ).rgb * envMapIntensity * fastOcc;
  #ifdef FAST_MIRROR
    if ( uPlanarOn > 0.5 ) { vec4 pc = uPlanarM * vec4( vFW, 1.0 ); vec2 pu = pc.xy / pc.w + fastN.xz * 0.035; float rl = material.roughness; fastRad = mix( fastRad, textureLod( uPlanar, pu, rl * 7.0 ).rgb, 0.92 * smoothstep( 0.75, 0.25, rl ) ); }
  #endif
  radiance += fastRad;
#endif
`;

const FOG = "gl_FragColor.rgb = fFog( gl_FragColor.rgb, vFW );\n#include <tonemapping_fragment>";
const WORLD = /* glsl */ `#include <project_vertex>
vec4 fastW = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  fastW = instanceMatrix * fastW;
#endif
vFW = ( modelMatrix * fastW ).xyz;`;

export function patchBaked(m: MeshStandardMaterial, mode: Mode, look: Look, x: Extra = {}) {
  const md = m as MeshStandardMaterial & { defines?: Record<string, string> };
  md.defines = { ...(md.defines ?? {}), [mode === "lm" ? "FAST_LM" : mode === "vc" ? "FAST_VC" : "FAST_DYN"]: "" };
  if (x.box) md.defines.FAST_BOX = "";
  if (x.mirror) md.defines.FAST_MIRROR = "";
  const lift = x.bays ? BAY_F : "";
  m.fog = false;
  m.onBeforeCompile = (shader) => {
    bindShared(shader);
    Object.assign(shader.uniforms, { fastExposure: x.inside ? look.inside : look.exposure, fastLamp: x.inside ? DARK : look.lamp, fastSky: look.sky, fastGround: look.ground, fastSunDir: look.sunDir, fastSunCol: look.sunCol });
    if (x.box) Object.assign(shader.uniforms, { fastBoxA: { value: x.box.min }, fastBoxB: { value: x.box.max }, fastBoxP: { value: x.box.at } });
    if (x.bays) Object.assign(shader.uniforms, { uBay: look.bays, uAccent: look.accent });
    shader.vertexShader = "varying vec3 vFW;\n" + (x.bays ? BAY_U + "varying vec2 vBay;\n" : "") + shader.vertexShader.replace("#include <project_vertex>", WORLD + (x.bays ? BAY_V : ""));
    let f = shader.fragmentShader;
    f = f.replace("#include <common>", "#include <common>\n" + FAST + (x.bays ? BAY_FU : ""));
    f = f.replace("#include <lights_fragment_maps>", MAPS);
    f = f.replace("#include <tonemapping_fragment>", lift + FOG);
    // wear and polish: the lighter grain of a surface is a little smoother than the dark joints
    f = f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n#ifdef USE_MAP\n  roughnessFactor = clamp( roughnessFactor * ( 1.0 + ( 0.86 - dot( sampledDiffuseColor.rgb, vec3( 0.33 ) ) ) * 1.7 ), 0.03, 1.0 );\n#endif");
    if (mode === "vc") f = f.replace("#include <color_fragment>", "");
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => "fast-" + mode + (x.box ? "-b" : "") + (x.mirror ? "-m" : "") + (x.bays ? "-y" : "");
  return m;
}

/** Fog and shared state for plain emissive surfaces. */
function patchEmit(m: MeshBasicMaterial, look?: Look) {
  m.fog = false;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    bindShared(s);
    if (look) Object.assign(s.uniforms, { uBay: look.bays, uAccent: look.accent });
    s.vertexShader = "varying vec3 vFW;\n" + (look ? BAY_U + "varying vec2 vBay;\n" : "") + s.vertexShader.replace("#include <project_vertex>", WORLD + (look ? BAY_V : ""));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${DECL}\nvarying vec3 vFW;\n${look ? BAY_FU : ""}`).replace("#include <tonemapping_fragment>", (look ? BAY_F : "") + FOG);
  };
  m.customProgramCacheKey = () => "fast-emit" + (look ? "-y" : "");
  return m;
}

/**
 * Logos, portraits, photographs and screens: shown in exactly their own colours. The camera pipeline ends
 * in a film curve, so these are written through its inverse.
 */
export function pictureMaterial(p: MeshBasicMaterialParameters) {
  const m = new MeshBasicMaterial({ ...p, toneMapped: false, fog: false });
  m.onBeforeCompile = (s) => {
    bindShared(s);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${TONE}\nuniform float uHdr, uExposure;`).replace("#include <tonemapping_fragment>", "if ( uHdr > 0.5 ) gl_FragColor.rgb = fastToneInv( gl_FragColor.rgb ) / uExposure;");
  };
  m.customProgramCacheKey = () => "fast-picture";
  return m;
}

/**
 * The media wall of a gallery floor: the floor's sign over a slow field of light in its accent colour.
 * Drawn in the shader, so it is always moving and never a video.
 */
export function mediaWall(sign: Texture, accent: Color) {
  return new ShaderMaterial({
    uniforms: { ...U, tSign: { value: sign }, uAccent: { value: accent } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `${DECL}
${TONE}
varying vec2 vUv; varying vec3 vW; uniform sampler2D tSign; uniform vec3 uAccent;
void main() {
  vec2 p = vec2( vUv.x * 3.0, vUv.y ); float T = uTime * 0.09; vec3 c = mix( vec3( 0.006, 0.012, 0.024 ), uAccent * 0.075, smoothstep( 0.2, 1.1, vUv.y ) );
  // layered ridges of light drifting past each other
  for ( int i = 0; i < 5; i ++ ) { float k = float( i ), y = 0.42 + k * 0.105 + 0.13 * sin( p.x * ( 1.5 + k * 0.33 ) + T * ( 3.0 + k ) + k * 1.9 ) + 0.06 * sin( p.x * 4.1 - T * 5.0 + k * 2.7 ); float d = vUv.y - y;
    c += uAccent * ( 0.0026 / ( abs( d ) + 0.0035 ) * ( 0.75 - k * 0.1 ) + 0.05 * smoothstep( 0.32, 0.0, d ) * step( 0.0, d ) ); }
  // a fine dot screen that breathes, and a sweep of light now and then
  vec2 g = fract( p * 34.0 ) - 0.5; float n = fNoise( p * 2.2 + vec2( T * 2.0, -T ) ); c += uAccent * smoothstep( 0.17, 0.09, length( g ) ) * n * n * 0.42;
  float s = fract( uTime * 0.07 ) * 5.0 - 1.0; c += uAccent * 0.35 * exp( -pow( ( p.x - s + vUv.y * 0.5 ) * 3.5, 2.0 ) );
  vec4 t = texture2D( tSign, vUv ); float shade = texture2D( tSign, vUv + vec2( 0.004, -0.012 ) ).a;
  c *= 1.0 - 0.72 * max( t.a, shade * 0.8 ); c = mix( c, t.rgb * 0.98, t.a );
  gl_FragColor = vec4( uHdr > 0.5 ? fastToneInv( c ) / uExposure : c, 1.0 );
  #include <colorspace_fragment>
}`,
    toneMapped: false,
  });
}

// ------------------------------------------------------------------------------------------- glass
const GVS = /* glsl */ `varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vN = normalize( mat3( modelMatrix ) * normal ); gl_Position = projectionMatrix * viewMatrix * w; }`;

/**
 * The tower's own curtain wall: galleries behind every pane, the real surroundings mirrored in it. The wall
 * curves, so rooms are laid out along it: uv is metres round the building and metres above the street.
 */
const towerGlass = () =>
  cityMaterial({
    vs: "varying vec2 vU;\n" + GVS.replace("{ vec4 w", "{ vU = uv; vec4 w"),
    fs: /* glsl */ `varying vec3 vW, vN; varying vec2 vU; uniform float uBase;
${ROOMS}
void main() {
  vec3 n = normalize( vN ), v = normalize( vW - cameraPosition ); if ( dot( n, v ) > 0.0 ) n = -n; vec3 q = vW + vec3( 0.0, uDrop, 0.0 );
  vec3 fn = normalize( vec3( n.x, 0.0, n.z ) ), T = vec3( fn.z, 0.0, -fn.x );
  vec3 rd = vec3( dot( v, T ), v.y, max( -dot( v, fn ), 0.04 ) ); float x = vU.x, y = q.y - 8.6; float fl = floor( y / 6.4 ); vec2 id = vec2( floor( x / 8.0 ), fl );
  float sun = fSun( vW, fn ), ao = fCityAO( q, fn ); vec3 r = reflect( v, n ); float c = clamp( -dot( v, n ), 0.0, 1.0 ), F = 0.2 + 0.8 * pow( 1.0 - c, 5.0 );
  vec3 px = fwidth( vW ); float e = max( px.x, max( px.y, px.z ) ), afar = smoothstep( 0.05, 0.26, e ); vec3 room = fRoom( vec2( x - floor( x / 8.0 ) * 8.0, y - fl * 6.4 ), rd, vec3( 8.0, 6.0, 9.0 ), id, 0.75 + 0.35 * uLamp, e );
  // from afar a curtain wall reads as one sheet of sky, with only a hint of the rooms behind it
  room = mix( room, vec3( 0.62, 0.6, 0.56 ) * ( 0.5 + 0.35 * dot( room, vec3( 0.33 ) ) ), 0.72 * afar * ( 1.0 - 0.7 * uNight ) ); F = mix( F, 1.0, 0.16 * afar );
  // after dark some rooms are still at work, most in warm light, and the rest have gone home
  room *= mix( vec3( 1.0 ), mix( vec3( 1.0, 0.7, 0.4 ), vec3( 0.8, 0.88, 1.0 ), step( 0.78, fHash( id + 8.1 ) ) ) * ( 0.045 + 0.8 * step( fHash( id * 1.7 + 3.7 ), 0.56 ) ), uNight );
  vec3 env = fCube( r, 0.6 ) * mix( 0.8, 1.0, ao ); float g = max( dot( r, uSunDir ), 0.0 ); env += uSunCol * ( 9.0 * smoothstep( 0.9985, 0.9999, g ) + 1.1 * pow( g, 200.0 ) ) * sun;
  vec3 tint = vec3( 0.36, 0.6, 0.94 ); vec3 col = room * mix( tint, vec3( 0.95, 0.9, 0.82 ), 0.75 * uNight ) * ( 1.0 - F ) * mix( 0.75, 1.5, uLamp ) + env * mix( tint * 1.3, vec3( 1.0 ), 0.3 ) * F * 1.3 + tint * 0.03 * ( fSky( fn ) * ao + uSunCol * max( dot( fn, uSunDir ), 0.0 ) * sun ) * 0.3183;
  fOut( col, vW, 1.0 );
  ${TAIL}
}`,
    uniforms: { uBase: { value: 0 } },
    double: true,
  });

/** Clear glazing: faint tint, reflections that grow towards grazing angles, a hard glint of sun. */
const clearGlass = () => {
  const m = cityMaterial({
    vs: GVS,
    fs: /* glsl */ `varying vec3 vW, vN; void main() { vec3 n = normalize( vN ), v = normalize( vW - cameraPosition ); if ( dot( n, v ) > 0.0 ) n = -n; bool inside = cameraPosition.z < -0.3 && abs( cameraPosition.x ) < 20.0 && cameraPosition.y + uDrop < 59.0 && cameraPosition.z > -26.0; vec3 r = reflect( v, n ); float F = 0.045 + 0.955 * pow( 1.0 - clamp( -dot( v, n ), 0.0, 1.0 ), 5.0 );
  vec3 e; if ( inside ) e = mix( vec3( 0.34, 0.31, 0.28 ), vec3( 1.2, 1.1, 0.95 ), smoothstep( 0.35, 0.8, r.y ) ); else { e = fCube( r, 0.8 ); float g = max( dot( r, uSunDir ), 0.0 ); e += uSunCol * 9.0 * smoothstep( 0.9985, 0.9999, g ) * fSun( vW, n ); }
  gl_FragColor = vec4( e * F, F + ( inside ? 0.04 : 0.13 ) ); ${TAIL} }`,
    transparent: true,
    depthWrite: false,
    double: true,
  });
  m.premultipliedAlpha = true;
  return m;
};

const POOL = /* glsl */ `varying vec3 vW, vN; uniform vec4 uJets[ 5 ];
void main() { vec3 v = normalize( vW - cameraPosition ); vec2 p = vW.xz, s = vec2( 0.0 );
  for ( int i = 0; i < 5; i ++ ) { vec2 d = p - uJets[ i ].xy; float r = length( d ) + 0.02; s += d / r * sin( r * 15.0 - uTime * 8.0 ) * exp( -r * 1.3 ) * 0.17 * uJets[ i ].w; }
  s += ( vec2( fNoise( p * 3.1 + uTime * 0.8 ), fNoise( p * 3.1 + 17.0 - uTime * 0.7 ) ) - 0.5 ) * 0.09;
  vec3 n = normalize( vec3( -s.x, 1.0, -s.y ) ), r = reflect( v, n ); r.y = abs( r.y ); float F = 0.04 + 0.96 * pow( 1.0 - max( -dot( v, n ), 0.0 ), 5.0 ), sun = fSun( vW, vec3( 0.0, 1.0, 0.0 ) );
  vec2 t = abs( fract( ( p + v.xz / max( -v.y, 0.2 ) * 0.25 + s * 0.3 ) * 2.5 ) - 0.5 ); vec3 bed = mix( vec3( 0.03, 0.12, 0.14 ), vec3( 0.05, 0.2, 0.22 ), smoothstep( 0.48, 0.44, max( t.x, t.y ) ) );
  vec3 col = bed * ( fSky( n ) + uSunCol * uSunDir.y * sun * ( 1.0 + 3.0 * max( 0.0, s.x + s.y ) ) ) * 0.32 * ( 1.0 - F ) + fCube( r, 1.0 ) * F + uSunCol * F * 60.0 * pow( max( dot( r, uSunDir ), 0.0 ), 700.0 ) * sun;
  fOut( col, vW, 1.0 ); ${TAIL} }`;
export const poolMaterial = (jets: Vector3[]) => cityMaterial({ vs: GVS, fs: POOL, uniforms: { uJets: { value: Array.from({ length: 5 }, (_, i) => (jets[i] ? new Vector4(jets[i].x, jets[i].z, 0, 1) : new Vector4())) } } });

export type MatExtras = { kind?: string; tex?: string; rough?: number; metal?: number; emit?: number; glass?: string; side?: string; env?: number; windows?: number };

/**
 * Replace the plain glTF materials under `root` with baked / emissive / glass materials according to the
 * extras written by the Blender scripts. Returns materials by their Blender name for scene-specific tweaks.
 */
export function applyMaterials(root: Object3D, look: Look, defaultLm = "", bays = false) {
  const cache = new Map<string, Material>();
  const byName = new Map<string, Material[]>();
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as MeshStandardMaterial;
    const ex = (src.userData ?? {}) as MatExtras;
    const bake = (mesh.userData.bake as string) || "none";
    const lmName = (mesh.userData.lm as string) || defaultLm;
    const kind = ex.kind || "";
    const envName = (mesh.userData.env as string) || "";
    const key = `${src.uuid}|${bake}|${lmName}|${envName}`;
    let m = cache.get(key);
    if (!m) {
      m = build(src, ex, kind, bake, lmName, look, mesh, envName, bays);
      m.name = src.name;
      cache.set(key, m);
      const list = byName.get(src.name) ?? [];
      list.push(m);
      byName.set(src.name, list);
    }
    mesh.material = m;
    // glass, lamps, signs and water let the sun through
    mesh.userData.cast = !kind;
  });
  return byName;
}

const depthOnly = [FrontSide, DoubleSide].map((side) => new MeshBasicMaterial({ side, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 0.5, polygonOffsetUnits: 1 }));

/**
 * Lay down the depth of the solid parts first: the lit materials behind them are then never shaded, which
 * is where most of an integrated graphics chip's time went.
 */
export function prepass(root: Object3D) {
  const solid: Mesh[] = [];
  root.traverse((o) => (o as Mesh).isMesh && o.userData.cast && solid.push(o as Mesh));
  for (const m of solid) {
    const d = new Mesh(m.geometry, depthOnly[(m.material as Material).side === DoubleSide ? 1 : 0]);
    d.renderOrder = -10;
    d.matrixAutoUpdate = false;
    d.userData.pre = true;
    m.add(d);
  }
}

/** Relief drawn out of the colour textures, in metres of height difference. */
const RELIEF: Record<string, number> = { paving: 5, stone: 1.2, asphalt: 5, concrete: 2, precast: 2.4, wood: 1.4, marble: 0.25, polished: 0.5, granite: 2.2, carpet: 3 };

function build(src: MeshStandardMaterial, ex: MatExtras, kind: string, bake: string, lmName: string, look: Look, mesh: Mesh, envName: string, bays: boolean): Material {
  const side = ex.side === "double" ? DoubleSide : FrontSide;
  const env = look.envs[envName] ?? look.env;
  const envK = look.envs[envName] ? 1 : look.envIntensity;
  if (kind === "emit" || kind === "sign" || kind === "screen") {
    const k = ex.emit ?? 1;
    const lit = src.emissive && src.emissive.r + src.emissive.g + src.emissive.b > 0;
    const c = lit ? src.emissive.clone() : src.color.clone();
    // Blender emission strengths are tuned for baking; compress them for display.
    const gain = kind === "emit" ? Math.min(9, 1.2 + Math.log2(1 + k) * 1.05) : 1;
    return patchEmit(new MeshBasicMaterial({ color: c.multiplyScalar(gain), side }), bays && kind === "emit" ? look : undefined);
  }
  if (kind === "glass") {
    if (ex.glass === "mirror") return towerGlass();
    if (ex.glass === "clear" || /glass_clear/.test(src.name)) return clearGlass();
    return patchBaked(
      new MeshStandardMaterial({ color: src.color, metalness: 0.9, roughness: ex.rough ?? 0.06, envMap: env, envMapIntensity: envK * (ex.env ?? 1), transparent: true, opacity: src.opacity < 1 ? src.opacity : 0.28, depthWrite: false, side, emissive: ex.emit ? src.emissive : new Color(0), emissiveIntensity: ex.emit ? 2.2 : 0 }),
      "dyn",
      look,
    );
  }
  const mode: Mode = bake === "lm" && look.lightmaps[lmName] ? "lm" : bake === "vc" && mesh.geometry.attributes.color ? "vc" : "dyn";
  const floor = /^floor_/.test(src.name);
  const m = new MeshStandardMaterial({ color: src.color, roughness: ex.rough ?? src.roughness, metalness: ex.metal ?? src.metalness, envMap: env, envMapIntensity: envK * (ex.env ?? 1), side });
  if (ex.tex && look.textures[ex.tex]) {
    m.map = look.textures[ex.tex];
    m.bumpMap = m.map;
    m.bumpScale = (RELIEF[ex.tex] ?? 2) * (floor ? 0.15 : 1);
  }
  if (mode === "lm") {
    m.lightMap = look.lightmaps[lmName];
    m.lightMap.channel = 1;
  }
  if (mode === "vc") m.vertexColors = true;
  if (kind === "water") {
    m.roughness = 0.05;
    m.metalness = 0.6;
  }
  if (env && !look.envs[envName]) m.userData.outdoor = envK * (ex.env ?? 1);
  return patchBaked(m, mode, look, { box: look.envs[envName] ? look.boxes[envName] : undefined, mirror: floor, bays, inside: !!look.envs[envName] });
}

/** Material for runtime-lit dynamic objects (characters, cars). */
export function dynMaterial(base: MeshStandardMaterial, look: Look) {
  const m = base.clone();
  m.envMap = look.env;
  m.envMapIntensity = look.envIntensity * 0.6;
  return patchBaked(m, "dyn", look);
}
