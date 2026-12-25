import * as THREE from 'three';
import { TAU, mulberry32 } from './utils/math.js';

const SNOW_VERT = /* glsl */`
  uniform float uTime;
  uniform float uStorm;
  uniform float uSwirlPhase;
  uniform float uRadius;
  uniform float uPixelScale;
  uniform float uSize;
  uniform float uMaxPoint;

  attribute vec3 aSeed;
  attribute float aSize;
  attribute float aSpeed;
  attribute float aPhase;

  varying float vAlpha;
  varying float vTwinkle;
  varying float vTint;
  varying float vSettle;

  const float TAU = 6.28318530718;

  void main() {
    float storm = clamp(uStorm, 0.0, 1.25);

    // ---- Calm snow: falls from the top of the glass to the snow ground,
    // rests there for a moment, then respawns at the top. ----
    float life = fract(aSeed.y + uTime * (0.085 + aSpeed * 0.075));
    float topY = uRadius * (0.88 + 0.06 * aSeed.z);
    float groundY = -uRadius * (0.40 + 0.045 * aSeed.z);
    float fallSpan = topY - groundY;
    // Slight acceleration as the flake falls; the last 7% of the cycle is
    // spent settled on the snow.
    float falling = clamp(life / 0.93, 0.0, 1.0);
    float fallT = falling * falling * 0.35 + falling * 0.65;
    float fy = topY - fallT * fallSpan;
    float settle = smoothstep(0.90, 0.95, life);

    float driftAng = aSeed.x * TAU + uTime * (0.10 + aSpeed * 0.2);
    float shell = sqrt(max(0.0, 1.0 - pow(clamp(fy / uRadius, -0.97, 0.97), 2.0)));
    float driftR = (0.06 + 0.88 * pow(aSeed.z, 0.62)) * shell * 0.96;
    vec3 calmP = vec3(cos(driftAng) * driftR, fy, sin(driftAng) * driftR);
    // Gentle side-to-side flutter, fades out once the flake has landed.
    calmP.x += sin(uTime * (0.7 + aSpeed * 1.1) + aPhase) * 0.018 * (1.0 - settle);
    calmP.z += cos(uTime * (0.6 + aSpeed * 0.9) + aPhase * 1.7) * 0.018 * (1.0 - settle);
    calmP.y = mix(calmP.y, groundY + 0.012, settle);

    // ---- Storm swirl: a dense, fast swirl that fills the whole glass. ----
    float stormAng = aSeed.x * TAU
      + uSwirlPhase * (4.2 + aSpeed * 6.0)
      + uTime * (0.5 + aSpeed * 0.9);
    float sy = fract(aSeed.y * 1.37 + uSwirlPhase * (0.30 + aSpeed * 0.42)) * 1.84 - 0.92;
    sy *= uRadius;
    float sShell = sqrt(max(0.0, uRadius * uRadius - sy * sy));
    float sOrbit = (0.04 + 0.93 * pow(aSeed.z, 0.52)) * sShell * 0.975;
    vec3 stormP = vec3(cos(stormAng) * sOrbit, sy, sin(stormAng) * sOrbit);
    stormP.x += sin(stormAng * 3.0 + aPhase * 2.0 + uTime * 2.6) * 0.13;
    stormP.z += cos(stormAng * 2.0 - aPhase * 1.3 + uTime * 2.1) * 0.13;
    stormP.y += sin(stormAng * 1.7 + aSeed.z * 31.0) * 0.06;

    vec3 p = mix(calmP, stormP, clamp(storm, 0.0, 1.0));

    float len = length(p);
    if (len > uRadius * 0.985) {
      p *= (uRadius * 0.985) / len;
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float twinkle = 0.7 + 0.3 * sin(uTime * (1.3 + aSpeed * 1.9) + aPhase * 3.0);
    vTwinkle = twinkle;
    vTint = 0.5 + 0.5 * sin(aSeed.x * 41.0 + aSeed.z * 17.0);
    vSettle = settle * (1.0 - clamp(storm, 0.0, 1.0));

    float sizeWorld = aSize * (1.0 + storm * 1.35);
    gl_PointSize = clamp(sizeWorld * uSize * uPixelScale / max(0.1, -mv.z), 1.2, uMaxPoint);

    // Flakes fade in at the top, fade out after settling. Storm snow is at
    // full strength so the swirl reads as dense as possible.
    float lifeFade = smoothstep(0.0, 0.055, life) * (1.0 - smoothstep(0.955, 1.0, life) * (1.0 - settle * 0.4));
    float alpha = (0.46 + 0.34 * aSeed.z) * mix(lifeFade, 1.35, clamp(storm, 0.0, 1.0));
    vAlpha = clamp(alpha, 0.0, 1.0);
  }
`;

const SNOW_FRAG = /* glsl */`
  precision highp float;

  uniform sampler2D uMap;
  uniform float uBrightness;
  uniform float uStorm;

  varying float vAlpha;
  varying float vTwinkle;
  varying float vTint;
  varying float vSettle;

  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    if (tex.a < 0.015) discard;

    // Cool, crystal flakes against the warm room.
    vec3 cool = vec3(0.93, 0.97, 1.0);
    vec3 warm = vec3(1.0, 0.94, 0.84);
    vec3 col = mix(warm, cool, 0.78 + 0.22 * vTint);
    col *= uBrightness * mix(0.84, 1.26, vTwinkle) * (1.0 + uStorm * 0.16);

    gl_FragColor = vec4(col, tex.a * vAlpha);
  }
`;

/**
 * GPU snow that lives inside the globe. A single points draw call covers both
 * the calm fall-and-settle cycle and the dense swirling storm. During the
 * storm every flake is drawn; calm snow uses half, and the adaptive quality
 * governor can thin it further on slow phones.
 */
export function createSnow({ count, radius, texture, pixelScale, maxPoint = 20, size = 1 }) {
  const random = mulberry32(20261225);

  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    seeds[i * 3] = random();
    seeds[i * 3 + 1] = random();
    seeds[i * 3 + 2] = random();
    // Mostly small flakes, with a scattering of larger soft ones.
    sizes[i] = 0.0065 + 0.030 * Math.pow(random(), 2.6);
    speeds[i] = random();
    phases[i] = random() * TAU;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const uniforms = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uSwirlPhase: { value: 0 },
    uRadius: { value: radius },
    uPixelScale: { value: pixelScale },
    uSize: { value: size },
    uMaxPoint: { value: maxPoint },
    uBrightness: { value: 1.16 },
    uMap: { value: texture }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SNOW_VERT,
    fragmentShader: SNOW_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 20;

  let density = 1;
  const applyRange = () => {
    const storm = Math.max(0, Math.min(1.25, uniforms.uStorm.value));
    // Calm snow needs fewer flakes than the swirling storm.
    const stormFrac = 0.42 + 0.58 * Math.min(1, storm);
    const amount = Math.max(1, Math.floor(count * Math.min(1, Math.max(0.1, density * stormFrac))));
    geometry.setDrawRange(0, amount);
  };
  applyRange();

  return {
    points,
    uniforms,
    setPixelScale(value) {
      uniforms.uPixelScale.value = value;
    },
    setStorm(value) {
      uniforms.uStorm.value = value;
      applyRange();
    },
    setBrightness(value) {
      uniforms.uBrightness.value = value;
    },
    setDensity(fraction) {
      density = Math.min(1, Math.max(0.1, fraction));
      applyRange();
    },
    advance(dt) {
      const storm = Math.max(0, Math.min(1.25, uniforms.uStorm.value));
      uniforms.uSwirlPhase.value += dt * storm;
    },
    update(time) {
      uniforms.uTime.value = time;
    }
  };
}
