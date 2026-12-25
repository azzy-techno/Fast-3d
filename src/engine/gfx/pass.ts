import { BufferGeometry, Float32BufferAttribute, GLSL3, Mesh, NoBlending, OrthographicCamera, RawShaderMaterial, Scene, type IUniform, type WebGLRenderTarget, type WebGLRenderer } from "three";

const tri = new BufferGeometry();
tri.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VS = /* glsl */ `in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/** One full-screen shader. */
export class Pass {
  readonly u: Record<string, IUniform>;
  readonly material: RawShaderMaterial;
  private scene = new Scene();

  constructor(fragment: string, uniforms: Record<string, IUniform>, defines: Record<string, string | number> = {}, blending: RawShaderMaterial["blending"] = NoBlending) {
    this.u = uniforms;
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: "precision highp float;\n" + VS,
      fragmentShader: "precision highp float;\nprecision highp int;\nprecision highp sampler2D;\nin vec2 vUv;\nlayout( location = 0 ) out vec4 o;\n" + fragment,
      uniforms,
      defines,
      depthTest: false,
      depthWrite: false,
      blending,
    });
    const m = new Mesh(tri, this.material);
    m.frustumCulled = false;
    this.scene.add(m);
    this.scene.matrixWorldAutoUpdate = false;
  }

  render(r: WebGLRenderer, target: WebGLRenderTarget | null) {
    r.setRenderTarget(target);
    r.render(this.scene, cam);
  }

  compile(r: WebGLRenderer) {
    r.compile(this.scene, cam);
  }
}
