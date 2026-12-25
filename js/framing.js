// Render pipeline: HDR scene target -> bloom -> colour grade -> screen pass
// (depth of field, fixed portrait framing, blurred sides on wide screens, vignette, grain).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { COMP_ASPECT } from './config.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/* Exposure, ACES filmic curve, warm-highlight / cool-shadow split tone, saturation, contrast, sRGB encode. */
const GradeShader = {
  name: 'GradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.05 },
    uSaturation: { value: 1.1 },
    uContrast: { value: 1.06 },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uSaturation;
    uniform float uContrast;
    varying vec2 vUv;

    vec3 aces(vec3 x) {
      x = max(x, 0.0);
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }
    vec3 toSRGB(vec3 c) {
      vec3 lo = c * 12.92;
      vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
      return mix(lo, hi, step(vec3(0.0031308), c));
    }

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * uExposure;
      c = aces(c);
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // split tone: cool blue-teal shadows, warm golden highlights
      vec3 shadowTint = vec3(0.9, 0.98, 1.12);
      vec3 highTint = vec3(1.08, 1.0, 0.88);
      c *= mix(shadowTint, highTint, smoothstep(0.04, 0.62, luma));
      luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, uSaturation);
      c = (c - 0.5) * uContrast + 0.5;
      // gentle lifted toe so darks stay cosy, not crushed
      c = max(c, vec3(0.0));
      c = c * (1.0 - 0.018) + 0.018 * vec3(1.0, 0.94, 0.86);
      gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);
    }
  `,
};

/* Separable gaussian used for the side blur on wide screens. */
const BlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStep: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uStep;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;
      c += (texture2D(tDiffuse, vUv + uStep * 1.3846153846).rgb + texture2D(tDiffuse, vUv - uStep * 1.3846153846).rgb) * 0.3162162162;
      c += (texture2D(tDiffuse, vUv + uStep * 3.2307692308).rgb + texture2D(tDiffuse, vUv - uStep * 3.2307692308).rgb) * 0.0702702703;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

/* Final screen composite. */
const ScreenShader = {
  uniforms: {
    tColor: { value: null },
    tBlur: { value: null },
    tDepth: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uRtAspect: { value: COMP_ASPECT },
    uScreenAspect: { value: COMP_ASPECT },
    uNear: { value: 0.1 },
    uFar: { value: 40 },
    uFocus: { value: 4.68 },
    uFocusRange: { value: 2.5 },
    uBlurMax: { value: 0.0125 },
    uTime: { value: 0 },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tColor;
    uniform sampler2D tBlur;
    uniform sampler2D tDepth;
    uniform vec2 uRes;
    uniform float uRtAspect;
    uniform float uScreenAspect;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocus;
    uniform float uFocusRange;
    uniform float uBlurMax;
    uniform float uTime;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float linDepth(float d) {
      float z = d * 2.0 - 1.0;
      return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
    }

    vec2 mirrorUV(vec2 uv) {
      vec2 m = abs(mod(uv, 2.0));
      return 1.0 - abs(m - 1.0);
    }

    // Background depth of field: golden-angle disc gather, weighted to far pixels.
    vec3 sampleSharp(vec2 uv) {
      vec3 c = texture2D(tColor, uv).rgb;
      float ld = linDepth(texture2D(tDepth, uv).x);
      float coc = smoothstep(uFocus + 0.6, uFocus + uFocusRange, ld);
      if (coc < 0.02) return c;

      float radius = coc * uBlurMax;
      float ang = hash12(gl_FragCoord.xy) * 6.2831853;
      vec3 acc = c;
      float wsum = 1.0;
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float a = ang + fi * 2.3999632;
        float r = sqrt((fi + 0.5) / 12.0) * radius;
        vec2 off = vec2(cos(a) * r / uRtAspect, sin(a) * r);
        vec2 suv = clamp(uv + off, vec2(0.002), vec2(0.998));
        float sd = linDepth(texture2D(tDepth, suv).x);
        float w = smoothstep(uFocus + 0.1, uFocus + 0.75, sd);
        acc += texture2D(tColor, suv).rgb * w;
        wsum += w;
      }
      return acc / wsum;
    }

    void main() {
      // f = width fraction of the fixed portrait composition when fitted to the screen height.
      float f = uRtAspect / uScreenAspect;
      vec2 rtUV = vec2((vUv.x - 0.5) / f + 0.5, vUv.y);
      float sideMix = 0.0;
      if (f < 1.0) {
        float d = abs(vUv.x - 0.5) - 0.5 * f;              // distance outside the sharp frame
        float dn = d / max(0.5 * (1.0 - f), 1e-4);          // 0 at frame edge, 1 at screen edge
        sideMix = smoothstep(0.0, 0.5, dn);
      }

      vec3 col;
      if (sideMix > 0.999) {
        col = texture2D(tBlur, mirrorUV(rtUV)).rgb;
      } else {
        col = sampleSharp(rtUV);
        if (sideMix > 0.0) {
          vec3 side = texture2D(tBlur, mirrorUV(rtUV)).rgb;
          col = mix(col, side, sideMix);
        }
      }

      // vignette in composition space (mirrored so the blurred sides stay even)
      vec2 vc = vec2((mirrorUV(vec2(clamp(rtUV.x, 0.0, 1.0), 0.5)).x - 0.5) / (0.5 * uRtAspect), (rtUV.y - 0.5) / 0.5);
      float r = length(vc);
      col *= 1.0 - 0.36 * smoothstep(0.55, 1.38, r);

      // fine film grain doubles as dither
      col += (hash12(gl_FragCoord.xy + fract(uTime * 0.7) * 57.0) - 0.5) * 0.022;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export class PostPipeline {
  constructor(renderer, scene, camera, opts = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.coarse = !!opts.coarse;

    this.rtW = 0;
    this.rtH = 0;
    this.sceneRT = null;
    this.composer = null;
    this.texturePass = null;
    this.bloom = null;
    this.grade = null;
    this.blurA = null;
    this.blurB = null;

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(BlurShader.uniforms),
      vertexShader: BlurShader.vertexShader,
      fragmentShader: BlurShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.blurQuad = new FullScreenQuad(this.blurMat);

    this.screenMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(ScreenShader.uniforms),
      vertexShader: ScreenShader.vertexShader,
      fragmentShader: ScreenShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.screenQuad = new FullScreenQuad(this.screenMat);

    // look tuning
    this.screenMat.uniforms.uFocus.value = opts.focus ?? 4.68;
    this.screenMat.uniforms.uFocusRange.value = opts.focusRange ?? 2.95;
    this.screenMat.uniforms.uBlurMax.value = opts.blurMax ?? 0.0078;
  }

  setSize(cssW, cssH, dpr) {
    const sa = cssW / cssH;
    const maxH = this.coarse ? 1360 : 1800;
    let rtH = Math.round(cssH * dpr * (this.coarse ? 1.0 : 1.3));
    rtH = Math.max(640, Math.min(maxH, rtH));
    rtH = Math.round(rtH / 2) * 2;
    const rtW = Math.round((rtH * COMP_ASPECT) / 2) * 2;

    this.screenMat.uniforms.uRes.value.set(Math.round(cssW * dpr), Math.round(cssH * dpr));
    this.screenMat.uniforms.uScreenAspect.value = sa;

    if (this.sceneRT && rtW === this.rtW && rtH === this.rtH) return;
    this.rtW = rtW;
    this.rtH = rtH;

    if (this.sceneRT) {
      if (this.sceneRT.depthTexture) this.sceneRT.depthTexture.dispose();
      this.sceneRT.dispose();
    }
    const rt = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    rt.texture.name = 'SceneHDR';
    const depth = new THREE.DepthTexture(rtW, rtH);
    depth.format = THREE.DepthFormat;
    depth.type = THREE.UnsignedIntType;
    depth.minFilter = THREE.NearestFilter;
    depth.magFilter = THREE.NearestFilter;
    rt.depthTexture = depth;
    this.sceneRT = rt;

    const r = this.renderer;
    if (!this.composer) {
      const tmpl = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
        stencilBuffer: false,
      });
      this.composer = new EffectComposer(r, tmpl);
      this.texturePass = new TexturePass(rt.texture);
      this.composer.addPass(this.texturePass);
      this.bloom = new UnrealBloomPass(new THREE.Vector2(rtW, rtH), 0.5, 0.55, 0.9);
      this.composer.addPass(this.bloom);
      this.grade = new ShaderPass(GradeShader);
      this.composer.addPass(this.grade);
      this.composer.renderToScreen = false;
    } else {
      this.texturePass.map = rt.texture;
      this.composer.setSize(rtW, rtH);
    }

    if (this.blurA) {
      this.blurA.dispose();
      this.blurB.dispose();
    }
    const bw = Math.max(4, Math.round(rtW / 4));
    const bh = Math.max(4, Math.round(rtH / 4));
    const blurOpts = {
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.blurA = new THREE.WebGLRenderTarget(bw, bh, blurOpts);
    this.blurB = new THREE.WebGLRenderTarget(bw, bh, blurOpts);
  }

  render(dt, time) {
    const r = this.renderer;
    const cam = this.camera;
    const su = this.screenMat.uniforms;

    // 1. HDR scene into fixed-aspect target (depth texture attached)
    r.setRenderTarget(this.sceneRT);
    r.render(this.scene, cam);

    // 2. Bloom + grading
    this.composer.render(dt);
    const finalTex = this.composer.readBuffer.texture;

    // 3. Side blur (only when the screen is wider than the composition)
    if (su.uScreenAspect.value > COMP_ASPECT + 0.002) {
      const m = this.blurMat;
      const bw = this.blurA.width;
      const bh = this.blurA.height;
      m.uniforms.tDiffuse.value = finalTex;
      m.uniforms.uStep.value.set(0, 0);
      r.setRenderTarget(this.blurA);
      this.blurQuad.render(r);
      for (let i = 0; i < 2; i++) {
        m.uniforms.tDiffuse.value = this.blurA.texture;
        m.uniforms.uStep.value.set(1.7 / bw, 0);
        r.setRenderTarget(this.blurB);
        this.blurQuad.render(r);
        m.uniforms.tDiffuse.value = this.blurB.texture;
        m.uniforms.uStep.value.set(0, 1.7 / bh);
        r.setRenderTarget(this.blurA);
        this.blurQuad.render(r);
      }
    }

    // 4. Final screen composite
    su.tColor.value = finalTex;
    su.tBlur.value = this.blurA.texture;
    su.tDepth.value = this.sceneRT.depthTexture;
    su.uNear.value = cam.near;
    su.uFar.value = cam.far;
    su.uTime.value = time;
    su.uRtAspect.value = COMP_ASPECT;

    r.setRenderTarget(null);
    r.clear();
    this.screenQuad.render(r);
  }
}
