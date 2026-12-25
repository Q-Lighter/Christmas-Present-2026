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

  const float TAU = 6.28318530718;

  void main() {
    float ySeed = aSeed.y * 2.0 - 1.0;
    float y = ySeed * uRadius * 0.96;

    // Each flake rides a flattened orbit inside the glass.
    float shell = sqrt(max(0.0, uRadius * uRadius - y * y));
    float orbit = (0.05 + 0.9 * pow(aSeed.z, 0.62)) * shell * 0.975;

    // Calm slow drift, plus a separate integrated swirl phase. The extra
    // phase only advances during the storm, so flakes spin up and then
    // settle where they stopped instead of rewinding.
    float angle = aSeed.x * TAU
      + uTime * (0.09 + aSpeed * 0.16)
      + uSwirlPhase * (2.6 + aSpeed * 3.8);

    float bob = sin(uTime * (0.32 + aSpeed * 0.5) + aPhase) * 0.04 * (1.0 + uStorm * 1.3);
    float lift = uStorm * (0.1 * sin(aSeed.x * 37.0 + aPhase) + 0.16 * (aSeed.z - 0.5));
    y = clamp(y + bob + lift, -uRadius * 0.95, uRadius * 0.95);

    vec3 p = vec3(cos(angle) * orbit, y, sin(angle) * orbit);

    // Storm turbulence, then pull anything straying back inside the glass.
    float turb = uStorm * 0.1;
    p.x += sin(angle * 3.0 + aPhase * 2.0 + uTime * 1.7) * turb;
    p.z += cos(angle * 2.0 - aPhase * 1.3 + uTime * 1.3) * turb;

    float len = length(p);
    if (len > uRadius * 0.985) {
      p *= (uRadius * 0.985) / len;
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float twinkle = 0.7 + 0.3 * sin(uTime * (1.3 + aSpeed * 1.9) + aPhase * 3.0);
    vTwinkle = twinkle;
    vTint = 0.5 + 0.5 * sin(aSeed.x * 41.0 + aSeed.z * 17.0);

    float sizeWorld = aSize * (1.0 + uStorm * 0.45);
    gl_PointSize = clamp(sizeWorld * uSize * uPixelScale / max(0.1, -mv.z), 1.25, uMaxPoint);

    vAlpha = clamp((0.42 + 0.34 * aSeed.z) * (1.0 + uStorm * 0.95), 0.0, 1.0);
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

  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    if (tex.a < 0.015) discard;

    // Cool, crystal flakes against the warm room.
    vec3 cool = vec3(0.93, 0.97, 1.0);
    vec3 warm = vec3(1.0, 0.94, 0.84);
    vec3 col = mix(warm, cool, 0.78 + 0.22 * vTint);
    col *= uBrightness * mix(0.84, 1.26, vTwinkle) * (1.0 + uStorm * 0.12);

    gl_FragColor = vec4(col, tex.a * vAlpha);
  }
`;

/**
 * GPU snow that lives inside the globe. A single points draw call covers both
 * the calm drift and the dense swirling storm.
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

  return {
    points,
    uniforms,
    setPixelScale(value) {
      uniforms.uPixelScale.value = value;
    },
    setStorm(value) {
      uniforms.uStorm.value = value;
    },
    setBrightness(value) {
      uniforms.uBrightness.value = value;
    },
    setDensity(fraction) {
      const amount = Math.max(1, Math.floor(count * Math.min(1, Math.max(0.1, fraction))));
      geometry.setDrawRange(0, amount);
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
