// Draws the tour's own seamless surface textures on the GPU through the installed Chrome.
// Stored bright (they are multiplied by a material colour) in public/tex/<name>.webp.
//   node tools/surfaces.mjs [name ...]
import path from "node:path";
import sharp from "sharp";
import puppeteer from "puppeteer-core";

const OUT = path.resolve(import.meta.dirname, "../public/tex");
const N = 1024;

const LIB = /* glsl */ `#version 300 es
precision highp float; out vec4 o; in vec2 vUv;
float h1( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) + 0.13 ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float n( vec2 p, float per ) { vec2 i = floor( p ), f = fract( p ); f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); vec2 a = mod( i, per ), b = mod( i + 1.0, per );
  return mix( mix( h1( a ), h1( vec2( b.x, a.y ) ), f.x ), mix( h1( vec2( a.x, b.y ) ), h1( b ), f.x ), f.y ); }
float fbm( vec2 p, float per, int oct ) { float s = 0.0, a = 0.5, t = 0.0; for ( int i = 0; i < oct; i ++ ) { s += a * n( p + float( i ) * 7.0, per ); t += a; p *= 2.0; per *= 2.0; a *= 0.5; } return s / t; }
vec2 cell( vec2 p, float per, out float id ) { vec2 i = floor( p ), f = fract( p ); float d = 9.0, e = 9.0; for ( int x = -1; x < 2; x ++ ) for ( int y = -1; y < 2; y ++ ) { vec2 g = vec2( x, y ), c = mod( i + g, per ); vec2 r = g + vec2( h1( c + 0.3 ), h1( c + 5.7 ) ) - f; float q = dot( r, r ); if ( q < d ) { e = d; d = q; id = h1( c + 11.0 ); } else if ( q < e ) e = q; } return sqrt( vec2( d, e ) ); }
float joint( vec2 f, vec2 w ) { vec2 e = min( f, 1.0 - f ) / w; return smoothstep( 0.6, 1.3, min( e.x, e.y ) ); }
`;

const SURFACES = {
  // 4.8 m: honed marble slabs 1.2 x 1.2, every slab cut from another part of the block. Veins run mostly one
  // way, break off, and swell and thin along their length
  marble: `float rid( vec2 p, int o ) { return 1.0 - abs( fbm( p, 512.0, o ) - 0.5 ) * 2.0; }
  void main() { vec2 u = vUv * 4.0, id = floor( u ), f = fract( u ); vec2 s = ( h1( id + 2.0 ) > 0.5 ? f : 1.0 - f ) + floor( vec2( h1( id ), h1( id + 9.0 ) ) * 40.0 );
    vec2 r = vec2( s.x * 0.82 + s.y * 0.57, s.y * 0.82 - s.x * 0.57 ) + 60.0; vec2 w = vec2( fbm( r * 1.7, 512.0, 6 ), fbm( r * 1.7 + 31.0, 512.0, 6 ) ) - 0.5;
    vec2 q = vec2( r.x * 0.55, r.y * 2.1 ) + w * vec2( 0.8, 1.25 ); float mask = smoothstep( 0.4, 0.68, fbm( r * 1.25 + 7.0, 512.0, 3 ) ), mask2 = smoothstep( 0.38, 0.62, fbm( r * 2.3 + 70.0, 512.0, 3 ) );
    float a = rid( q, 6 ), b = rid( q * vec2( 1.9, 2.4 ) + 19.0, 5 ); float vein = pow( a, 34.0 ) * mask, halo = pow( a, 7.0 ) * mask, fine = pow( b, 42.0 ) * mask2; float cloud = fbm( vec2( r.x * 0.9, r.y * 1.8 ) + w * 2.0, 512.0, 6 );
    vec3 c = mix( vec3( 0.975, 0.965, 0.945 ), vec3( 0.86, 0.845, 0.82 ), smoothstep( 0.32, 0.74, cloud ) * 0.8 ); c = mix( c, vec3( 0.74, 0.7, 0.655 ), halo * 0.38 ); c = mix( c, vec3( 0.5, 0.465, 0.43 ), vein * 0.6 ); c = mix( c, vec3( 0.68, 0.61, 0.52 ), fine * 0.38 );
    c *= 0.965 + 0.07 * h1( id + 4.0 ); c *= 0.99 + 0.02 * h1( floor( vUv * 1024.0 ) ); c *= mix( 0.66, 1.0, joint( f, vec2( 0.0026 ) ) ); o = vec4( c, 1.0 ); }`,
  // 4 m: power-floated concrete, soft clouds, fine sand, one saw cut each way
  polished: `void main() { vec2 u = vUv; float a = fbm( u * 3.0, 3.0, 6 ), b = fbm( u * 8.0 + a, 8.0, 5 ), sw = fbm( vec2( u.x * 6.0 + b * 0.7, u.y * 14.0 ), 512.0, 3 );
    float id; vec2 c1 = cell( u * 150.0, 150.0, id ); float agg = step( 0.8, id ) * smoothstep( 0.42, 0.3, c1.x );
    vec3 c = mix( vec3( 0.8, 0.795, 0.78 ), vec3( 0.95, 0.945, 0.93 ), smoothstep( 0.28, 0.72, a * 0.6 + b * 0.4 ) ); c *= 0.97 + 0.05 * h1( floor( u * 1024.0 ) ); c = mix( c, c * mix( 0.72, 1.12, h1( vec2( id, 3.0 ) ) ), agg * 0.55 );
    float cr = abs( fbm( u * 4.0 + 9.0, 4.0, 6 ) - 0.5 ); c *= 1.0 - 0.12 * smoothstep( 0.006, 0.0, cr ); vec2 e = min( u, 1.0 - u ) * 4.0; c *= mix( 0.45, 1.0, smoothstep( 0.003, 0.007, min( e.x, e.y ) ) ); o = vec4( c, 1.0 ); }`,
  // 2.4 m: flamed granite slabs 0.8 x 0.4 in running bond
  granite: `void main() { vec2 u = vUv * vec2( 3.0, 6.0 ); u.x += floor( u.y ) * 0.5; vec2 id = mod( floor( u ), vec2( 3.0, 6.0 ) ), f = fract( u ); float i1, i2; vec2 a = cell( vUv * 190.0, 190.0, i1 ), b = cell( vUv * 90.0 + 3.0, 90.0, i2 );
    float t = h1( id + 1.0 ); vec3 base = mix( vec3( 0.86, 0.82, 0.77 ), vec3( 0.7, 0.68, 0.655 ), t * t ); vec3 c = base * mix( 0.72, 1.16, i1 ); c = mix( c, base * 0.42, step( 0.9, i2 ) * smoothstep( 0.42, 0.3, b.x ) * 0.7 ); c = mix( c, vec3( 0.97, 0.93, 0.89 ), step( i2, 0.14 ) * smoothstep( 0.45, 0.3, b.x ) * 0.6 );
    c *= 0.9 + 0.2 * fbm( vUv * 6.0, 6.0, 4 ); vec2 e = min( f, 1.0 - f ) * vec2( 0.8, 0.4 ); float j = min( e.x, e.y ); c *= mix( 0.38, 1.0, smoothstep( 0.0022, 0.005, j ) ); c *= 0.9 + 0.1 * smoothstep( 0.004, 0.02, j ); o = vec4( c * 1.12, 1.0 ); }`,
  // 1 m: loop-pile carpet tile
  carpet: `void main() { vec2 u = vUv * vec2( 128.0, 96.0 ); u.x += mod( floor( u.y ), 2.0 ) * 0.5; vec2 f = fract( u ) - 0.5, id = mod( floor( u ), vec2( 128.0, 96.0 ) ); float l = 1.0 - smoothstep( 0.12, 0.62, length( f * vec2( 1.0, 0.85 ) ) );
    float r = h1( id ), m = fbm( vUv * vec2( 6.0, 24.0 ), 6.0, 4 ); vec3 c = vec3( 0.86 ) * ( 0.45 + 0.65 * l ) * ( 0.75 + 0.5 * r ) * mix( 0.72, 1.2, m ); o = vec4( c, 1.0 ); }`,
  // 1.2 m wide, 2.4 m high: quarter-cut walnut veneer in four leaves
  walnut: `void main() { vec2 u = vUv; float leaf = floor( u.x * 4.0 ), fx = fract( u.x * 4.0 ); float mir = mod( leaf, 2.0 ) < 1.0 ? fx : 1.0 - fx; vec2 p = vec2( mir * 3.0 + floor( leaf / 2.0 ) * 11.0, u.y );
    float bend = fbm( vec2( p.x * 0.8, u.y * 3.0 ), 3.0, 3 ), g = p.x * 9.0 + bend * 5.0; float ring = 0.5 + 0.5 * sin( g * 6.2831 + 2.0 * fbm( vec2( p.x * 3.0, u.y * 4.0 ), 4.0, 3 ) ); float fine = n( vec2( ( u.x + bend * 0.012 ) * 520.0, u.y * 12.0 ), 520.0 ), pore = n( vec2( u.x * 640.0, u.y * 40.0 ), 640.0 );
    vec3 c = mix( vec3( 0.98, 0.83, 0.66 ), vec3( 0.66, 0.47, 0.33 ), smoothstep( 0.2, 0.95, ring ) * 0.62 + 0.25 * fine ); c *= 1.0 - 0.28 * smoothstep( 0.78, 0.95, pore ); c *= 0.93 + 0.12 * h1( vec2( leaf, 3.0 ) ); c *= mix( 0.7, 1.0, smoothstep( 0.0, 0.012, min( fx, 1.0 - fx ) ) ); o = vec4( c, 1.0 ); }`,
};

const names = process.argv.slice(2).filter((a) => SURFACES[a]);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.setContent("<canvas></canvas>");
for (const name of names.length ? names : Object.keys(SURFACES)) {
  const png = await page.evaluate(
    (fs, n) => {
      const c = document.createElement("canvas");
      c.width = c.height = n * 2;
      const gl = c.getContext("webgl2", { preserveDrawingBuffer: true });
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, "#version 300 es\nout vec2 vUv; void main() { vec2 p = vec2( ( gl_VertexID << 1 ) & 2, gl_VertexID & 2 ); vUv = p; gl_Position = vec4( p * 2.0 - 1.0, 0.0, 1.0 ); }"], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(t);
        gl.shaderSource(sh, s);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(p, sh);
      }
      gl.linkProgram(p);
      gl.useProgram(p);
      gl.viewport(0, 0, n * 2, n * 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return c.toDataURL("image/png").split(",")[1];
    },
    LIB + SURFACES[name],
    N,
  );
  const info = await sharp(Buffer.from(png, "base64")).resize(N, N, { kernel: "cubic" }).webp({ quality: 80, effort: 6 }).toFile(path.join(OUT, `${name}.webp`));
  console.log(name, (info.size / 1024).toFixed(0) + " KB");
}
await browser.close();
