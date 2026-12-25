import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CONFIG } from './config.js';

const FULLSCREEN_VERT = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/* ---------------- Colour grade (linear HDR, before tone mapping) ---------------- */

const GradeShader = {
  name: 'CabinGradeShader',
  uniforms: {
    tDiffuse: { value: null }
  },
  vertexShader: FULLSCREEN_VERT,
  fragmentShader: /* glsl */`
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tDiffuse;

    void main() {
      vec3 c = max(texture2D(tDiffuse, vUv).rgb, vec3(0.0));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));

      // Split tone: cool, inky shadows; creamy golden highlights.
      vec3 shadowTint = vec3(0.88, 0.98, 1.12);
      vec3 midTint = vec3(1.035, 1.0, 0.955);
      vec3 highTint = vec3(1.07, 1.0, 0.89);
      vec3 tint = mix(shadowTint, mix(midTint, highTint, smoothstep(0.32, 1.35, l)), smoothstep(0.012, 0.4, l));
      c *= tint;

      // Richness and a gentle S-curve in linear light.
      float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l2), c, 1.16);
      c = pow(max(c, vec3(0.0)), vec3(1.05));
      c *= 1.04;

      gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
    }
  `
};

/* ---------------- Framing + final output pass ---------------- */

class FramingPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    this.enabled = true;

    this.uniforms = {
      tDiffuse: { value: null },
      tWide: { value: null },
      uWideSpan: { value: 6.4 },
      uWideDim: { value: 1 },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uCompOrigin: { value: new THREE.Vector2(0, 0) },
      uCompSize: { value: new THREE.Vector2(1, 1) },
      uCompAspect: { value: CONFIG.baseAspect },
      uExposure: { value: CONFIG.exposure },
      uTime: { value: 0 },
      uGrain: { value: 0.014 },
      uGrade: { value: 0 },
      uGlobeCenter: { value: new THREE.Vector2(0.5, 0.68) },
      uGlobeRadius: { value: 0.3 },
      uRefract: { value: 0 }
    };

    const material = new THREE.ShaderMaterial({
      name: 'FramingFinalShader',
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: /* glsl */`
        precision highp float;
        varying vec2 vUv;

        uniform sampler2D tDiffuse;
        uniform sampler2D tWide;
        uniform float uWideSpan;
        uniform float uWideDim;
        uniform vec2 uResolution;
        uniform vec2 uCompOrigin;
        uniform vec2 uCompSize;
        uniform float uCompAspect;
        uniform float uExposure;
        uniform float uTime;
        uniform float uGrain;
        uniform float uGrade;
        uniform vec2 uGlobeCenter;
        uniform float uGlobeRadius;
        uniform float uRefract;

        // The wide sides come from a separate, wider bake of the same room.
        // It continues the cabin naturally: no mirrored duplicates, no
        // clamped edge columns and no smeared streaks.
        vec3 softSide(vec2 uv, float radius) {
          vec3 col = vec3(0.0);
          float total = 0.0;
          for (int i = 0; i < 8; i++) {
            float fi = float(i) + 0.5;
            float r = sqrt(fi / 8.0) * radius;
            float a = fi * 2.39996323;
            vec2 offs = vec2(cos(a), sin(a)) * r;
            col += texture2D(tWide, clamp(uv + offs, 0.0, 1.0)).rgb;
            total += 1.0;
          }
          return col / total;
        }

        vec3 applyGrade(vec3 c) {
          c = max(c, vec3(0.0));
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          vec3 shadowTint = vec3(0.88, 0.98, 1.12);
          vec3 midTint = vec3(1.035, 1.0, 0.955);
          vec3 highTint = vec3(1.07, 1.0, 0.89);
          vec3 tint = mix(shadowTint, mix(midTint, highTint, smoothstep(0.32, 1.35, l)), smoothstep(0.012, 0.4, l));
          c *= tint;
          float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l2), c, 1.16);
          c = pow(max(c, vec3(0.0)), vec3(1.05));
          return c * 1.04;
        }

        vec3 RRTAndODTFit(vec3 v) {
          vec3 a = v * (v + 0.0245786) - 0.000090537;
          vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
          return a / b;
        }

        vec3 ACESFilmicToneMapping(vec3 color) {
          const mat3 ACESInputMat = mat3(
            vec3(0.59719, 0.07600, 0.02840),
            vec3(0.35458, 0.90834, 0.13383),
            vec3(0.04823, 0.01566, 0.83777)
          );
          const mat3 ACESOutputMat = mat3(
            vec3(1.60475, -0.10208, -0.00327),
            vec3(-0.53108, 1.10813, -0.07276),
            vec3(-0.07367, -0.00605, 1.07602)
          );
          color *= uExposure / 0.6;
          color = ACESInputMat * color;
          color = RRTAndODTFit(color);
          color = ACESOutputMat * color;
          return clamp(color, 0.0, 1.0);
        }

        vec3 linearToSRGB(vec3 c) {
          c = max(c, vec3(0.0));
          return mix(
            1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055,
            c * 12.92,
            step(c, vec3(0.0031308))
          );
        }

        float hash12(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          // Work in physical pixel coordinates so the portrait frame is exact.
          vec2 frag = gl_FragCoord.xy;
          vec2 compUv = (frag - uCompOrigin) / uCompSize;
          vec2 sceneUv = clamp(compUv, 0.0, 1.0);
          vec3 sharp = vec3(0.0);
          vec3 edgeGlow = vec3(0.0);

          // Crystal glass refraction: the globe bends the scene behind it,
          // strongest near the rim and clear in the centre, with a slight
          // colour split and a hairline fresnel edge. Runs on phones and
          // desktops in this one pass, so it costs no extra render target.
          if (uRefract > 0.0) {
            vec2 gd = vec2((compUv.x - uGlobeCenter.x) * uCompAspect, compUv.y - uGlobeCenter.y);
            float gr = length(gd) / max(0.0001, uGlobeRadius);
            if (gr < 1.06 && compUv.x > -0.02 && compUv.x < 1.02 && compUv.y > -0.02 && compUv.y < 1.02) {
              float inside = 1.0 - smoothstep(0.975, 1.03, gr);
              float rc = clamp(gr, 0.0, 1.0);
              vec2 dir = gr > 0.0001 ? gd / (gr * uGlobeRadius) : vec2(0.0);
              dir.x /= uCompAspect;
              // Pull samples toward the centre: contents compress at the rim
              // like curved glass. Cubic falloff keeps the middle clear.
              vec2 off = -dir * (uRefract * pow(rc, 2.6) * inside);
              sceneUv = clamp(sceneUv + off, 0.0, 1.0);
              sharp.r = texture2D(tDiffuse, clamp(sceneUv + off * 0.16, 0.0, 1.0)).r;
              sharp.g = texture2D(tDiffuse, sceneUv).g;
              sharp.b = texture2D(tDiffuse, clamp(sceneUv - off * 0.16, 0.0, 1.0)).b;
              // Hairline fresnel line just inside the glass edge.
              float edgeLine = smoothstep(0.90, 0.992, gr) * (1.0 - smoothstep(0.992, 1.035, gr));
              edgeGlow = vec3(0.72, 0.84, 1.0) * edgeLine * 0.26;
            } else {
              sharp = texture2D(tDiffuse, sceneUv).rgb;
            }
          } else {
            sharp = texture2D(tDiffuse, sceneUv).rgb;
          }

          // Distance (in composition widths) outside the fixed portrait frame.
          float d = max(max(-compUv.x, compUv.x - 1.0), max(-compUv.y, compUv.y - 1.0));
          vec3 color = sharp;

          if (d > 0.0002) {
            float dc = min(d, 2.6);
            // Map the portrait coordinate into the wide room bake. The centre
            // 9:16 crop of that wider camera matches this scene's perspective.
            vec2 wideUv = vec2(0.5 + (compUv.x - 0.5) / uWideSpan, compUv.y);
            float radius = 0.0015 + dc * 0.0035;
            vec3 bg = softSide(wideUv, radius) * uWideDim;

            // Blurred sides stay in the same warm cabin: only a gentle falloff,
            // with no dark bands toward the screen edges.
            float lum = dot(bg, vec3(0.2126, 0.7152, 0.0722));
            bg = mix(vec3(lum), bg, 0.9);
            float far = smoothstep(0.02, 2.4, dc);
            bg *= mix(1.0, 0.97, far);
            bg = mix(bg, vec3(0.028, 0.016, 0.01), far * 0.02);

            // Smooth start right at the edge: no seam and no hard transition.
            float weight = smoothstep(0.0, 0.18, d);
            color = mix(sharp, bg, weight);
          }

          // Thin glass edge and chromatic fringe live inside the frame only.
          if (d <= 0.0002) color += edgeGlow;

          // On phones the colour grade runs here, in the only post pass.
          if (uGrade > 0.5) color = applyGrade(color);

          // Subtle cinematic vignette inside the portrait composition only;
          // the blurred sides keep their full brightness.
          if (d <= 0.0002) {
            vec2 vuv = clamp(compUv, 0.0, 1.0) - 0.5;
            float vig = 1.0 - smoothstep(0.24, 0.86, length(vuv * vec2(1.02, 0.86)));
            color *= mix(0.84, 1.0, vig);
          } else {
            color *= 0.98;
          }

          color = ACESFilmicToneMapping(color);
          color = linearToSRGB(color);

          // Fine grain + dither so dark gradients never band.
          float n = hash12(frag + vec2(floor(uTime * 24.0) * 17.13, floor(uTime * 24.0) * 9.71)) - 0.5;
          color += n * uGrain;

          gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
        }
      `
    });

    this.material = material;
    this.fsQuad = new FullScreenQuad(material);
  }

  setLayout({ vw, vh, cw, ch }) {
    this.uniforms.uResolution.value.set(vw, vh);
    this.uniforms.uCompSize.value.set(cw, ch);
    // Symmetric placement, origin at the bottom-left for gl_FragCoord.
    this.uniforms.uCompOrigin.value.set((vw - cw) * 0.5, (vh - ch) * 0.5);
    this.uniforms.uCompAspect.value = cw / ch;
  }

  setTime(time) {
    this.uniforms.uTime.value = time;
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    const previousAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    this.fsQuad.render(renderer);
    renderer.autoClear = previousAutoClear;
  }
}

/* ---------------- Pipeline ---------------- */

export class Pipeline {
  constructor(renderer, scene, camera, options = {}) {
    const mobile = Boolean(options.mobile);
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.mobile = mobile;
    this.physical = { vw: 1, vh: 1, cw: 1, ch: 1 };
    this.ready = false;

    // HDR target for scene rendering. Phone tier keeps one 8-bit-style final
    // pass only: no bloom chain, no separate grade pass.
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: mobile ? THREE.HalfFloatType : THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });

    this.composer = new EffectComposer(renderer, target);
    this.composer.renderToScreen = true;

    // The room behind is baked and blurred once at start-up, so the sharpest
    // depth-of-field is only needed on desktop. Phones fake it with the bake.
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bokehPass = null;
    this.bloomPass = null;
    this.gradePass = null;

    if (!mobile) {
      this.bokehPass = new BokehPass(scene, camera, {
        focus: options.focusDistance ?? 9.3,
        aperture: 0.00016,
        maxblur: 0.0042
      });
      this.composer.addPass(this.bokehPass);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(1, 1),
        CONFIG.bloom.strength,
        CONFIG.bloom.radius,
        CONFIG.bloom.threshold
      );
      this.composer.addPass(this.bloomPass);

      this.gradePass = new ShaderPass(GradeShader);
      this.composer.addPass(this.gradePass);
    }

    this.framingPass = new FramingPass();
    // Phones fold the gentle colour grade into the single final pass.
    this.framingPass.uniforms.uGrade.value = mobile ? 1 : 0;
    this.composer.addPass(this.framingPass);
  }

  get bloomEnabled() {
    return this.bloomPass ? this.bloomPass.enabled : false;
  }

  get postPasses() {
    return this.mobile ? 1 : 4;
  }

  get dofEnabled() {
    return this.bokehPass ? this.bokehPass.enabled : false;
  }

  setDofEnabled(enabled) {
    if (this.bokehPass) this.bokehPass.enabled = Boolean(enabled);
  }

  setBloomEnabled(enabled) {
    if (this.bloomPass) this.bloomPass.enabled = Boolean(enabled);
  }

  setWideBackdrop(texture, span = 6.4) {
    this.framingPass.uniforms.tWide.value = texture;
    this.framingPass.uniforms.uWideSpan.value = span;
  }

  /** Brightness of the blurred side room (the 2026 globe dims the room). */
  setWideDim(value) {
    this.framingPass.uniforms.uWideDim.value = value;
  }

  /** Where the globe sits on screen (composition UV) and how strongly the
   * crystal bends the scene behind it. Phones use a cheaper, gentler bend. */
  setGlobeRefraction(centerX, centerY, radiusUv) {
    this.framingPass.uniforms.uGlobeCenter.value.set(centerX, centerY);
    this.framingPass.uniforms.uGlobeRadius.value = radiusUv;
    this.framingPass.uniforms.uRefract.value = this.mobile ? 0.016 : 0.022;
  }

  setSize({ viewportW, viewportH, compW, compH, pixelRatio }) {
    const vw = Math.max(2, Math.round(viewportW * pixelRatio));
    const vh = Math.max(2, Math.round(viewportH * pixelRatio));
    const cw = Math.max(2, Math.round(compW * pixelRatio));
    const ch = Math.max(2, Math.round(compH * pixelRatio));

    // Skip the reallocation (and the canvas clear it causes) when the pixel
    // sizes did not actually change.
    const prev = this.physical;
    if (this.ready && prev.vw === vw && prev.vh === vh && prev.cw === cw && prev.ch === ch) {
      return prev;
    }

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(vw, vh, false);

    this.composer.setPixelRatio(1);
    this.composer.setSize(cw, ch);

    if (this.bokehPass) {
      this.bokehPass.setSize(cw, ch);
    }

    // Keep the bloom mip chain at half the composition resolution.
    if (this.bloomPass) {
      this.bloomPass.setSize(
        Math.max(2, Math.round(cw * 0.5)),
        Math.max(2, Math.round(ch * 0.5))
      );
    }

    this.framingPass.setLayout({ vw, vh, cw, ch });
    this.physical = { vw, vh, cw, ch };
    this.ready = true;
    return this.physical;
  }

  render(dt, time) {
    this.framingPass.setTime(time);
    this.composer.render(dt);
  }
}
