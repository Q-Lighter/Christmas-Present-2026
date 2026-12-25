import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import { createSnow } from './snow.js';
import { lathe } from './utils/geometry.js';
import { mergeStaticMeshes } from './utils/merge.js';
import { clamp, easeOutBack, easeOutCubic } from './utils/math.js';
import { loadScene } from './scenes/index.js';

const CENTER = new THREE.Vector3(...CONFIG.globe.center); // world
const LOCAL_CENTER = new THREE.Vector3(0, CONFIG.globe.center[1], 0);
const GLOBE_RADIUS = CONFIG.globe.radius;

function clearGroup(object) {
  for (let i = object.children.length - 1; i >= 0; i--) {
    const child = object.children[i];
    clearGroup(child);
    if (child.isMesh || child.isPoints || child.isSprite) {
      if (child.geometry) child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!material) continue;
        if (material.map && material.map.isCanvasTexture) material.map.dispose();
        material.dispose();
      }
    }
    object.remove(child);
  }
}

export function createSnowglobe({ mats, quality = {}, lights }) {
  const mobile = Boolean(quality.mobile);
  const group = new THREE.Group();
  group.position.set(...CONFIG.globe.world);

  /* ---------------- Turned wooden plinth with a wide snug collar ---------------- */

  const plinthProfile = [
    [0.0, 0.0], [1.04, 0.0], [1.13, 0.017], [1.165, 0.052], [1.17, 0.115],
    [1.135, 0.155], [1.02, 0.178], [0.975, 0.2], [0.96, 0.238], [0.945, 0.282],
    [0.93, 0.335], [0.918, 0.42], [0.935, 0.455], [0.975, 0.485], [0.982, 0.52],
    [0.955, 0.548], [0.91, 0.57], [0.898, 0.6], [0.898, 0.63], [0.882, 0.662],
    [0.835, 0.7], [0.755, 0.728], [0.0, 0.745]
  ];

  // The neck and rounded lip hug the lower curve of the larger sphere.
  const neckProfile = [
    [0.775, 0.7], [0.798, 0.748], [0.805, 0.8], [0.796, 0.852],
    [0.772, 0.905], [0.742, 0.945], [0.708, 0.982]
  ];
  const collarProfile = [
    [0.615, 1.068], [0.648, 1.045], [0.682, 1.012], [0.708, 0.982]
  ];

  const baseGroup = new THREE.Group();

  const base = new THREE.Mesh(lathe(plinthProfile, mobile ? 56 : 88), mats.plinth);
  base.castShadow = true;
  base.receiveShadow = true;
  baseGroup.add(base);

  const neck = new THREE.Mesh(lathe(neckProfile, mobile ? 56 : 88), mats.plinth);
  neck.castShadow = true;
  neck.receiveShadow = true;
  baseGroup.add(neck);

  // Thick, rounded turned-wood lip that the glass sits down into.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.074, 16, mobile ? 64 : 96), mats.plinth);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.0;
  collar.castShadow = true;
  collar.receiveShadow = true;
  baseGroup.add(collar);

  const innerRim = new THREE.Mesh(lathe(collarProfile, mobile ? 44 : 64), mats.plinth);
  innerRim.receiveShadow = true;
  baseGroup.add(innerRim);

  // Two quiet brass bands on the turned wood.
  for (const [radius, tube, y] of [[0.986, 0.019, 0.52], [0.808, 0.015, 0.748]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, mobile ? 64 : 96), mats.brass);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    baseGroup.add(band);
  }

  mergeStaticMeshes(baseGroup);
  group.add(baseGroup);

  /* ---------------- Raised brass nameplate ---------------- */

  const plate = new THREE.Group();
  plate.position.set(0, 0.345, 0.952);
  plate.rotation.x = -0.1;
  group.add(plate);

  const plateMesh = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 0.292, 0.042, 4, 0.032),
    mats.antiqueBrass
  );
  plateMesh.castShadow = true;
  plateMesh.receiveShadow = true;
  plate.add(plateMesh);

  const rivetGeo = new THREE.SphereGeometry(0.016, 10, 8);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const rivet = new THREE.Mesh(rivetGeo, mats.brass);
      rivet.position.set(sx * 0.487, sy * 0.108, 0.024);
      rivet.castShadow = true;
      plate.add(rivet);
    }
  }

  // Raised brass lettering texture (transparent except for the lettering).
  const engraveCanvas = document.createElement('canvas');
  engraveCanvas.width = 1024;
  engraveCanvas.height = 244;
  const engraveCtx = engraveCanvas.getContext('2d');
  const engraveTexture = new THREE.CanvasTexture(engraveCanvas);
  engraveTexture.colorSpace = THREE.SRGBColorSpace;
  engraveTexture.anisotropy = Math.min(8, quality.anisotropy || 4);

  const engraveMat = new THREE.MeshBasicMaterial({
    map: engraveTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const engraveMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.99, 0.236), engraveMat);
  engraveMesh.position.set(0, 0, 0.0235);
  engraveMesh.renderOrder = 6;
  plate.add(engraveMesh);

  mergeStaticMeshes(plate, { skip: (object) => object === engraveMesh });

  let engravedName = null;

  function drawEngraving(name) {
    const ctx = engraveCtx;
    const w = engraveCanvas.width;
    const h = engraveCanvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!name) {
      engraveTexture.needsUpdate = true;
      return;
    }

    const family = '"Cinzel", "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fontSize = 160;
    ctx.font = `700 ${fontSize}px ${family}`;
    const maxWidth = w * 0.84;
    const width = ctx.measureText(name).width;
    if (width > maxWidth) {
      fontSize = Math.floor(fontSize * (maxWidth / width));
    }
    ctx.font = `700 ${fontSize}px ${family}`;

    const cx = w / 2;
    const cy = h / 2 + 3;

    ctx.save();
    ctx.shadowColor = 'rgba(20, 9, 3, 0.92)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(24, 12, 5, 0.96)';
    ctx.fillText(name, cx, cy);
    ctx.restore();

    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(42, 21, 9, 0.78)';
    ctx.lineWidth = 3.2;
    ctx.strokeText(name, cx, cy);

    const grad = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.8);
    grad.addColorStop(0, '#fff7df');
    grad.addColorStop(0.36, '#f6dc9f');
    grad.addColorStop(0.68, '#d3a155');
    grad.addColorStop(1, '#9a672f');
    ctx.fillStyle = grad;
    ctx.fillText(name, cx, cy);

    ctx.strokeStyle = 'rgba(255, 247, 222, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.strokeText(name, cx, cy - 1.4);

    engraveTexture.needsUpdate = true;
  }

  /* ---------------- Crystal-clear glass ---------------- */

  const glassGeo = new THREE.SphereGeometry(
    GLOBE_RADIUS,
    mobile ? 44 : 80,
    mobile ? 30 : 52
  );
  let glassMat;
  let setGlassWake;
  let glass;

  if (mobile) {
    // Phone tier: one additive shell with a tiny procedural reflection.
    // No environment sampling, no clearcoat, no second rim sphere.
    glassMat = new THREE.ShaderMaterial({
      name: 'PhoneGlassShader',
      uniforms: {
        uCool: { value: new THREE.Color(0xc6ddff) },
        uWarm: { value: new THREE.Color(0xfff0dc) },
        uIntensity: { value: 1.0 }
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform vec3 uCool;
        uniform vec3 uWarm;
        uniform float uIntensity;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        float blob(vec3 r, vec3 d, float tight) {
          return pow(max(dot(r, normalize(d)), 0.0), tight);
        }

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, 3.4);
          vec3 R = reflect(-V, N);

          // Low-resolution studio reflection faked with soft directional lobes.
          vec3 refl = vec3(0.0);
          refl += uWarm * blob(R, vec3(-0.48, 0.56, 0.52), 2.8) * 0.17;
          refl += uCool * blob(R, vec3(0.58, 0.36, -0.22), 3.4) * 0.17;
          refl += vec3(1.0, 0.48, 0.18) * blob(R, vec3(-0.62, 0.08, -0.18), 5.0) * 0.06;
          refl += uWarm * blob(R, vec3(0.02, 0.90, 0.16), 4.0) * 0.06;

          // Two small crisp window glints.
          float spec1 = pow(max(dot(N, normalize(normalize(vec3(-0.48, 0.68, 0.68)) + V)), 0.0), 560.0);
          float halo1 = pow(max(dot(N, normalize(normalize(vec3(-0.48, 0.68, 0.68)) + V)), 0.0), 70.0) * 0.016;
          float spec2 = pow(max(dot(N, normalize(normalize(vec3(0.76, 0.24, 0.5)) + V)), 0.0), 360.0) * 0.2;

          float topRim = smoothstep(-0.1, 0.9, N.y) * fresnel * 0.34;
          vec3 col = mix(uCool, uWarm, 0.22) * (fresnel * 0.23 + topRim * 0.32);
          col += refl * (0.55 + 0.45 * fresnel);
          col += vec3(0.92, 0.96, 1.0) * spec1 * 0.55;
          col += vec3(0.94, 0.9, 0.82) * (halo1 + spec2);
          gl_FragColor = vec4(col * uIntensity, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false
    });
    glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.copy(LOCAL_CENTER);
    glass.renderOrder = 10;
    glass.castShadow = false;
    glass.receiveShadow = false;
    group.add(glass);
    setGlassWake = (wake) => { glassMat.uniforms.uIntensity.value = 1.0 + 0.08 * wake; };
  } else {
    // Desktop: dark additive physical shell for real reflections, plus a thin
    // Fresnel rim with two small window glints.
    glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x000000,
      metalness: 0,
      roughness: 0.02,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.35,
      ior: 1.48,
      specularIntensity: 1,
      specularColor: 0xffffff,
      depthWrite: false
    });
    glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.copy(LOCAL_CENTER);
    glass.renderOrder = 10;
    glass.castShadow = false;
    glass.receiveShadow = false;
    group.add(glass);

    const rimMat = new THREE.ShaderMaterial({
      uniforms: {
        uCool: { value: new THREE.Color(0xc6ddff) },
        uWarm: { value: new THREE.Color(0xfff0dc) },
        uIntensity: { value: 1.0 }
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform vec3 uCool;
        uniform vec3 uWarm;
        uniform float uIntensity;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, 4.0);

          vec3 L1 = normalize(vec3(-0.48, 0.68, 0.68));
          vec3 H1 = normalize(L1 + V);
          float spec1 = pow(max(dot(N, H1), 0.0), 560.0);
          float halo1 = pow(max(dot(N, H1), 0.0), 70.0) * 0.018;

          vec3 L2 = normalize(vec3(0.76, 0.24, 0.5));
          vec3 H2 = normalize(L2 + V);
          float spec2 = pow(max(dot(N, H2), 0.0), 360.0) * 0.22;

          float topRim = smoothstep(-0.1, 0.9, N.y) * fresnel * 0.35;
          vec3 col = mix(uCool, uWarm, 0.22) * (fresnel * 0.23 + topRim * 0.34);
          col += vec3(0.92, 0.96, 1.0) * spec1 * 0.58;
          col += vec3(0.94, 0.9, 0.82) * (halo1 + spec2);
          gl_FragColor = vec4(col * uIntensity, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false
    });
    const glassRim = new THREE.Mesh(glassGeo, rimMat);
    glassRim.position.copy(LOCAL_CENTER);
    glassRim.scale.setScalar(1.004);
    glassRim.renderOrder = 12;
    group.add(glassRim);
    setGlassWake = (wake) => { glassMat.envMapIntensity = 1.3 + 0.25 * wake; };
  }

  /* ---------------- Varied, light snow ---------------- */

  const snow = createSnow({
    count: mobile ? 140 : 420,
    radius: GLOBE_RADIUS * 0.955,
    texture: mats.textures.snow,
    pixelScale: 1900,
    maxPoint: mobile ? 12 : 18,
    size: mobile ? 0.95 : 1.0
  });
  snow.points.position.copy(LOCAL_CENTER);
  group.add(snow.points);

  /* ---------------- Grounding shadow and a quiet warm pool ---------------- */

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 3.1),
    new THREE.MeshBasicMaterial({
      map: mats.textures.contactShadow,
      transparent: true,
      opacity: 0.78,
      color: 0x000000,
      depthWrite: false,
      toneMapped: false
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.004, 0.08);
  shadowPlane.renderOrder = 2;
  group.add(shadowPlane);

  const lightPool = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 3.7),
    new THREE.MeshBasicMaterial({
      map: mats.textures.glow,
      transparent: true,
      opacity: 0.07,
      color: new THREE.Color().setRGB(1.0, 0.6, 0.3),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  );
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.set(0, 0.0055, 0.24);
  lightPool.renderOrder = 3;
  group.add(lightPool);

  /* ---------------- Scene slot (lazy loaded) ---------------- */

  const sceneRoot = new THREE.Group();
  sceneRoot.position.copy(LOCAL_CENTER);
  sceneRoot.visible = false;
  group.add(sceneRoot);

  let sceneHandle = null;
  let sceneName = null;
  let reveal = 0;
  let pendingReveal = 0;
  let loadToken = 0;

  function clearScene() {
    loadToken++;
    if (sceneHandle) {
      clearGroup(sceneRoot);
      sceneHandle = null;
      sceneName = null;
      reveal = 0;
      sceneRoot.visible = false;
      sceneRoot.scale.setScalar(1);
      sceneRoot.rotation.set(0, 0, 0);
      sceneRoot.position.copy(LOCAL_CENTER);
    }
  }

  function applyReveal() {
    if (!sceneHandle) return;
    reveal = clamp(pendingReveal);
    if (reveal <= 0.001) {
      sceneRoot.visible = false;
      return;
    }
    sceneRoot.visible = true;
    const s = 0.14 + 0.86 * easeOutBack(reveal, 0.85);
    sceneRoot.scale.setScalar(Math.max(0.02, s));
    sceneRoot.position.set(0, LOCAL_CENTER.y + (1 - easeOutCubic(reveal)) * -0.07, 0);
    sceneRoot.rotation.y = (1 - easeOutCubic(reveal)) * -0.4;
  }

  async function prepareScene(name) {
    clearScene();
    pendingReveal = 0;
    const token = loadToken;
    let module = null;
    try {
      module = await loadScene(name);
    } catch (error) {
      console.error('Scene module could not load', error);
      return;
    }
    if (!module || token !== loadToken) return;
    sceneHandle = module.create({ mats, quality, mobile });
    sceneName = name;
    sceneRoot.add(sceneHandle.group);
    applyReveal();
  }

  function setSceneReveal(p) {
    pendingReveal = clamp(p);
    if (!sceneHandle) return;
    applyReveal();
  }

  function setEngraving(name) {
    if (name !== engravedName) {
      engravedName = name;
      drawEngraving(name);
    }
  }

  function setEngravingReveal(opacity) {
    engraveMat.opacity = clamp(opacity);
    engraveMesh.visible = engraveMat.opacity > 0.002;
  }

  function reset() {
    clearScene();
    pendingReveal = 0;
    setEngraving(null);
    setEngravingReveal(0);
    snow.setStorm(0);
    snow.setBrightness(1.16);
    lightPool.material.opacity = 0.07;
  }

  function setSceneGlow(amount) {
    lightPool.material.opacity = 0.07 + 0.035 * amount;
  }

  function getPlateAnchorWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    return plate.localToWorld(target.set(0, 0.0, 0.045)).clone();
  }

  function getPlateRightWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    return plate.localToWorld(target.set(0.54, 0, 0.045)).clone();
  }

  function getPlateUpWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    return plate.localToWorld(target.set(0, 0.145, 0.045)).clone();
  }

  function update(time, dt) {
    snow.advance(dt);
    snow.update(time);
    if (sceneHandle && sceneRoot.visible) {
      sceneHandle.update?.(time, dt, reveal);
    }
  }

  return {
    group,
    glass,
    glassMat,
    setGlassWake,
    plate,
    snow,
    get centerWorld() { return CENTER.clone(); },
    get sceneName() { return sceneName; },
    get reveal() { return reveal; },
    prepareScene,
    clearScene,
    setSceneReveal,
    setEngraving,
    setEngravingReveal,
    setSceneGlow,
    reset,
    update,
    getPlateAnchorWorld,
    getPlateRightWorld,
    getPlateUpWorld
  };
}
