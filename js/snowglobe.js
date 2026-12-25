import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import { createSnow } from './snow.js';
import { lathe } from './utils/geometry.js';
import { clamp, easeOutBack, easeOutCubic } from './utils/math.js';

const CENTER = new THREE.Vector3(...CONFIG.globe.center); // world
const LOCAL_CENTER = new THREE.Vector3(0, CONFIG.globe.center[1], 0);
const GLOBE_RADIUS = CONFIG.globe.radius;
const TAU = Math.PI * 2;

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

export function createSnowglobe({ mats, quality = {}, lights, scenes }) {
  const mobile = Boolean(quality.mobile);
  const group = new THREE.Group();
  group.position.set(...CONFIG.globe.world);

  /* ---------------- Turned wooden plinth ---------------- */

  const plinthProfile = [
    [0.0, 0.0], [1.02, 0.0], [1.11, 0.016], [1.155, 0.05], [1.16, 0.118],
    [1.125, 0.156], [1.01, 0.178], [0.955, 0.2], [0.925, 0.24], [0.9, 0.285],
    [0.878, 0.335], [0.862, 0.42], [0.878, 0.455], [0.915, 0.485], [0.92, 0.52],
    [0.892, 0.548], [0.845, 0.568], [0.83, 0.6], [0.858, 0.638], [0.872, 0.678],
    [0.868, 0.716], [0.835, 0.746], [0.77, 0.764], [0.66, 0.768], [0.0, 0.768]
  ];
  const base = new THREE.Mesh(lathe(plinthProfile, mobile ? 72 : 104), mats.plinth);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Decorative brass bands on the turned wood.
  const bandSpecs = [
    [0.918, 0.022, 0.512],
    [0.868, 0.025, 0.69],
    [0.86, 0.018, 0.19]
  ];
  for (const [radius, tube, y] of bandSpecs) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 96), mats.brass);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    group.add(band);
  }

  /* ---------------- Glowing brass cradle ---------------- */

  const cradleProfile = [
    [0.0, 0.766], [0.75, 0.766], [0.742, 0.782], [0.69, 0.796], [0.635, 0.812],
    [0.585, 0.834], [0.54, 0.858], [0.495, 0.88], [0.45, 0.896], [0.41, 0.905],
    [0.388, 0.916], [0.405, 0.928], [0.435, 0.922]
  ];
  const cradle = new THREE.Mesh(lathe(cradleProfile, mobile ? 64 : 96), mats.brass);
  cradle.castShadow = false;
  cradle.receiveShadow = true;
  group.add(cradle);

  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.03, 12, 96), mats.brass);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.922;
  group.add(lip);

  // Focal ring of warm LED beads around the top ledge.
  const beadCount = mobile ? 14 : 18;
  const beads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.024, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    beadCount
  );
  const dummy = new THREE.Object3D();
  const beadColor = new THREE.Color();
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * TAU;
    dummy.position.set(Math.cos(a) * 0.765, 0.782, Math.sin(a) * 0.765);
    dummy.quaternion.identity();
    dummy.scale.setScalar(0.9 + rnd() * 0.25);
    dummy.updateMatrix();
    beads.setMatrixAt(i, dummy.matrix);
    const b = 0.88 + rnd() * 0.28;
    beadColor.setRGB(2.8 * b, 1.52 * b, 0.6 * b);
    beads.setColorAt(i, beadColor);
  }
  beads.instanceMatrix.needsUpdate = true;
  if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
  group.add(beads);

  /* ---------------- Nameplate ---------------- */

  const plate = new THREE.Group();
  plate.position.set(0, 0.335, 0.878);
  plate.rotation.x = -0.105;
  group.add(plate);

  const plateMesh = new THREE.Mesh(
    new RoundedBoxGeometry(1.04, 0.265, 0.036, 4, 0.03),
    mats.antiqueBrass
  );
  plateMesh.castShadow = true;
  plateMesh.receiveShadow = true;
  plate.add(plateMesh);

  // Four small rivets.
  const rivetGeo = new THREE.SphereGeometry(0.016, 10, 8);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const rivet = new THREE.Mesh(rivetGeo, mats.brass);
      rivet.position.set(sx * 0.47, sy * 0.1, 0.021);
      plate.add(rivet);
    }
  }

  // Engraving texture (transparent except for the lettering).
  const engraveCanvas = document.createElement('canvas');
  engraveCanvas.width = 1024;
  engraveCanvas.height = 232;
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
  const engraveMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.213), engraveMat);
  engraveMesh.position.set(0, 0, 0.0225);
  engraveMesh.renderOrder = 6;
  plate.add(engraveMesh);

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

    let fontSize = 128;
    const family = '"Cinzel", "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${fontSize}px ${family}`;
    const maxWidth = w * 0.83;
    let width = ctx.measureText(name).width;
    if (width > maxWidth) {
      fontSize = Math.floor(fontSize * (maxWidth / width));
      ctx.font = `600 ${fontSize}px ${family}`;
      width = ctx.measureText(name).width;
    }

    // Subtle stamped highlight, then deep engraved ink.
    ctx.fillStyle = 'rgba(255, 236, 194, 0.34)';
    ctx.fillText(name, w / 2 + 1.5, h / 2 + 4.5);
    ctx.fillStyle = 'rgba(27, 13, 7, 0.95)';
    ctx.fillText(name, w / 2, h / 2 + 2);

    // Hairline rules either side, like a hand-cut brass plate.
    const margin = 30;
    const halfText = width / 2;
    const leftEdge = w / 2 - Math.min(halfText + 44, w * 0.44);
    const rightEdge = w / 2 + Math.min(halfText + 44, w * 0.44);
    if (leftEdge > margin) {
      ctx.strokeStyle = 'rgba(40, 22, 10, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(leftEdge, h / 2 + 20);
      ctx.lineTo(w / 2 - halfText - 22, h / 2 + 20);
      ctx.moveTo(w / 2 + halfText + 22, h / 2 + 20);
      ctx.lineTo(rightEdge, h / 2 + 20);
      ctx.stroke();
    }
    engraveTexture.needsUpdate = true;
  }

  /* ---------------- Glass globe ---------------- */

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6fbff,
    metalness: 0,
    roughness: 0.022,
    transmission: 1,
    thickness: 0.3,
    ior: 1.48,
    attenuationColor: new THREE.Color(0xc6dcee),
    attenuationDistance: 4.6,
    clearcoat: 1,
    clearcoatRoughness: 0.025,
    envMapIntensity: 2.4,
    specularIntensity: 1,
    depthWrite: false
  });
  const glassGeo = new THREE.SphereGeometry(GLOBE_RADIUS, mobile ? 64 : 96, mobile ? 44 : 64);
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.copy(LOCAL_CENTER);
  glass.renderOrder = 10;
  glass.castShadow = false;
  glass.receiveShadow = false;
  group.add(glass);

  // A thin additive Fresnel shell draws the crisp glass rim and softbox glint.
  const rimMat = new THREE.ShaderMaterial({
    uniforms: {
      uCool: { value: new THREE.Color(0xbfd8ff) },
      uWarm: { value: new THREE.Color(0xffe8c8) },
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
        float fresnel = pow(1.0 - ndv, 3.4);

        // Two studio softboxes: key upper-left, dawn window upper-right.
        vec3 L1 = normalize(vec3(-0.5, 0.72, 0.66));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 170.0);
        float halo1 = pow(max(dot(N, H1), 0.0), 24.0) * 0.12;

        vec3 L2 = normalize(vec3(0.74, 0.28, 0.55));
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 90.0) * 0.45;

        float topRim = smoothstep(0.0, 0.9, N.y) * fresnel * 0.5;
        vec3 col = mix(uCool, uWarm, clamp(fresnel * 0.7 + spec1, 0.0, 1.0)) * (fresnel * 0.3 + topRim * 0.25);
        col += vec3(1.0, 0.95, 0.86) * (spec1 * 1.75 + halo1 + spec2);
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
  glassRim.scale.setScalar(1.006);
  glassRim.renderOrder = 12;
  group.add(glassRim);

  // Soft halo behind/around the glass: the globe's lights are the focal point.
  const globeGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: mats.textures.glow,
    color: 0xffb466,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }));
  globeGlow.position.set(0, 1.9, -0.48);
  globeGlow.scale.set(3.7, 3.7, 1);
  globeGlow.renderOrder = 4;
  group.add(globeGlow);

  /* ---------------- Snow ---------------- */

  const snow = createSnow({
    count: mobile ? 560 : 1020,
    radius: 0.975,
    texture: mats.textures.snow,
    pixelScale: 1900,
    maxPoint: mobile ? 16 : 20,
    size: mobile ? 0.95 : 1.0
  });
  snow.points.position.copy(LOCAL_CENTER);
  group.add(snow.points);

  /* ---------------- Grounding shadows and warm light pool ---------------- */

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 2.75),
    new THREE.MeshBasicMaterial({
      map: mats.textures.contactShadow,
      transparent: true,
      opacity: 0.8,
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
    new THREE.PlaneGeometry(4.2, 3.7),
    new THREE.MeshBasicMaterial({
      map: mats.textures.glow,
      transparent: true,
      opacity: 0.17,
      color: new THREE.Color().setRGB(1.0, 0.58, 0.26),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  );
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.set(0, 0.0055, 0.28);
  lightPool.renderOrder = 3;
  group.add(lightPool);

  /* ---------------- Scene slot ---------------- */

  const sceneRoot = new THREE.Group();
  sceneRoot.position.copy(LOCAL_CENTER);
  sceneRoot.visible = false;
  group.add(sceneRoot);

  let sceneHandle = null;
  let sceneName = null;
  let reveal = 0;

  function clearScene() {
    if (sceneHandle) {
      clearGroup(sceneRoot);
      sceneHandle = null;
      sceneName = null;
      reveal = 0;
      sceneRoot.visible = false;
    }
  }

  function prepareScene(name) {
    clearScene();
    const module = scenes[name];
    if (!module) return;
    sceneHandle = module.create({ mats });
    sceneRoot.add(sceneHandle.group);
    sceneName = name;
    reveal = 0;
    sceneRoot.visible = false;
  }

  function setSceneReveal(p) {
    if (!sceneHandle) return;
    reveal = clamp(p);
    if (reveal <= 0.001) {
      sceneRoot.visible = false;
      return;
    }
    sceneRoot.visible = true;
    const s = 0.14 + 0.86 * easeOutBack(reveal, 0.85);
    sceneHandle.group.scale.setScalar(Math.max(0.02, s) * 1.16);
    sceneHandle.group.position.y = (1 - easeOutCubic(reveal)) * -0.07;
    sceneHandle.group.rotation.y = (1 - easeOutCubic(reveal)) * -0.4;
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
    setEngraving(null);
    setEngravingReveal(0);
    snow.setStorm(0);
    snow.setBrightness(1.36);
    globeGlow.material.opacity = 0.25;
    lightPool.material.opacity = 0.17;
  }

  function setSceneGlow(amount) {
    // amount 0..1: calm locked state to fully awakened scene.
    globeGlow.material.opacity = 0.25 + 0.12 * amount;
    lightPool.material.opacity = 0.17 + 0.07 * amount;
  }

  function getPlateAnchorWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    // Slightly in front of the engraved face.
    return plate.localToWorld(target.set(0, 0.0, 0.04)).clone();
  }

  function getPlateRightWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    return plate.localToWorld(target.set(0.53, 0, 0.04)).clone();
  }

  function getPlateUpWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    return plate.localToWorld(target.set(0, 0.145, 0.04)).clone();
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
    plate,
    snow,
    globeGlow,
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
