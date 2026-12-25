// Log cabin room: log wall, ceiling beams, floor, fireplace with flickering fire,
// dawn window, wreath, stockings, garlands and fairy lights. All procedural.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeWood, makeStone, makeSkyTexture, makeGlowSprite, mulberry32 } from './textures.js';

export const ROOM = { floorY: -1.6, backZ: -2.72, ceilY: 2.78 };

function rbox(w, h, d, seg = 3, r = 0.03) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

const FIRE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FIRE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uSeed;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  float t = uTime * 1.3 + uSeed * 7.0;
  float n = fbm(vec2(uv.x * 3.2 + uSeed * 3.0, uv.y * 2.3 - t * 1.65));
  float n2 = fbm(vec2(uv.x * 6.5 - uSeed, uv.y * 5.2 - t * 2.5));
  float x = (uv.x - 0.5) * 2.0 + (n - 0.5) * 0.6 * (0.35 + uv.y);
  float width = mix(0.92, 0.05, pow(clamp(uv.y, 0.0, 1.0), 0.82));
  float body = smoothstep(width, width * 0.32, abs(x));
  float top = smoothstep(1.0, 0.68, uv.y + (n2 - 0.5) * 0.42);
  float base = smoothstep(0.0, 0.07, uv.y);
  float mask = body * top * base * (0.5 + 0.8 * n);

  float core = clamp(1.0 - abs(x) / max(width, 0.001), 0.0, 1.0) * (1.0 - uv.y * 0.55);
  vec3 col = mix(vec3(0.95, 0.2, 0.03), vec3(1.0, 0.58, 0.14), smoothstep(0.05, 0.5, uv.y * (0.55 + n)));
  col = mix(col, vec3(1.0, 0.9, 0.6), smoothstep(0.25, 0.85, core) * 0.85);
  mask = clamp(mask, 0.0, 1.0);
  gl_FragColor = vec4(col * mask * 1.7, 1.0);
}
`;

function fireMaterial(seed) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed } },
    vertexShader: FIRE_VERT,
    fragmentShader: FIRE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function buildRoom(scene, env) {
  const group = new THREE.Group();
  group.name = 'room';
  const rnd = mulberry32(20261224);
  const aniso = env.aniso || 4;
  const { floorY, backZ, ceilY } = ROOM;

  /* ---------------- textures / materials ---------------- */

  const logWood = makeWood({
    seed: 21, size: 384, base: [122, 84, 52], dark: [44, 27, 15], hi: [182, 136, 88],
    rings: 4, stretch: 1.2, contrast: 1.05, roughBase: 0.62, roughSpan: 0.2, aniso, name: 'log-wood',
  });
  logWood.map.repeat.set(2, 1.4);
  logWood.roughnessMap.repeat.set(2, 1.4);
  logWood.bumpMap.repeat.set(2, 1.4);
  const logMat = new THREE.MeshStandardMaterial({
    map: logWood.map, roughnessMap: logWood.roughnessMap, bumpMap: logWood.bumpMap,
    bumpScale: 0.035, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.35,
  });

  const darkWood = makeWood({
    seed: 33, size: 384, base: [62, 40, 24], dark: [22, 13, 7], hi: [104, 70, 40],
    rings: 5, stretch: 1.4, roughBase: 0.55, roughSpan: 0.25, aniso, name: 'dark-wood',
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: darkWood.map, roughnessMap: darkWood.roughnessMap, bumpMap: darkWood.bumpMap,
    bumpScale: 0.02, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.4,
  });
  darkWoodMat.map.repeat.set(1.5, 1.5);

  const stone = makeStone({ seed: 5, size: 384, aniso });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stone.map, bumpMap: stone.bumpMap, bumpScale: 0.05, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.3,
  });
  const stoneMatDark = stoneMat.clone();
  stoneMatDark.color = new THREE.Color(0x8f877f);
  const stoneMatWarm = stoneMat.clone();
  stoneMatWarm.color = new THREE.Color(0xc9b39b);

  const greenMat = new THREE.MeshStandardMaterial({ color: 0x17361d, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.35 });
  const greenMat2 = new THREE.MeshStandardMaterial({ color: 0x1f4526, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.35 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xb0141c, roughness: 0.32, metalness: 0.0, envMapIntensity: 0.8 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x8c1418, roughness: 0.85, metalness: 0.0 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: 0.9, metalness: 0.0 });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xdfe8ff, roughness: 0.85, metalness: 0.0, emissive: 0x243250, emissiveIntensity: 0.55,
  });
  const glowTex = makeGlowSprite(128);
  const bulbWarm = new THREE.Color().setRGB(3.6, 2.25, 0.85);
  const bulbGold = new THREE.Color().setRGB(3.9, 2.7, 1.25);
  const bulbCool = new THREE.Color().setRGB(1.15, 1.6, 3.0);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbGeo = new THREE.SphereGeometry(0.021, 10, 8);
  const fairy = []; // {pos, colour}

  /* ---------------- floor, ceiling ---------------- */

  const floor = mesh(new THREE.PlaneGeometry(8, 8), darkWoodMat, 0, floorY, 0.4);
  floor.rotation.x = -Math.PI / 2;
  darkWoodMat.map.repeat.set(3, 3);
  group.add(floor);

  const rug = mesh(rbox(2.4, 0.03, 1.4, 2, 0.012), new THREE.MeshStandardMaterial({ color: 0x571b1b, roughness: 0.96 }), 0.1, floorY + 0.02, -1.6);
  group.add(rug);

  const ceilMat = new THREE.MeshStandardMaterial({
    map: logWood.map, bumpMap: logWood.bumpMap, bumpScale: 0.02, roughness: 0.9, color: 0x7d6c5c, envMapIntensity: 0.25,
  });
  const ceiling = mesh(new THREE.PlaneGeometry(5.6, 3.6), ceilMat, 0, ceilY, -1.0);
  ceiling.rotation.x = Math.PI / 2;
  group.add(ceiling);

  const beamGeo = rbox(0.2, 0.2, 3.6, 3, 0.03);
  for (const bx of [-1.85, -0.95, -0.05, 0.85, 1.75]) {
    group.add(mesh(beamGeo, logMat, bx, ceilY - 0.1, -1.0));
  }

  /* ---------------- rich walnut table (top at y = 0) ---------------- */

  const tableWood = makeWood({
    seed: 11, size: 512, base: [104, 66, 40], dark: [50, 30, 18], hi: [152, 104, 66],
    rings: 4, stretch: 0.8, contrast: 0.72, roughBase: 0.34, roughSpan: 0.24, aniso, name: 'table-wood',
  });
  tableWood.map.repeat.set(1.0, 2.0);
  tableWood.map.offset.set(0.17, 0.0);
  tableWood.roughnessMap.repeat.set(1.0, 2.0);
  tableWood.roughnessMap.offset.set(0.17, 0.0);
  tableWood.bumpMap.repeat.set(1.0, 2.0);
  tableWood.bumpMap.offset.set(0.17, 0.0);
  const tableMat = new THREE.MeshPhysicalMaterial({
    map: tableWood.map, roughnessMap: tableWood.roughnessMap, bumpMap: tableWood.bumpMap, bumpScale: 0.022,
    roughness: 1.0, metalness: 0.0, clearcoat: 0.38, clearcoatRoughness: 0.26, envMapIntensity: 0.62,
    specularIntensity: 0.7,
  });
  const plankGeo = rbox(0.66, 0.14, 3.7, 6, 0.032);
  const plankXs = [-0.996, -0.33, 0.336, 1.002];
  plankXs.forEach((x, i) => {
    const plank = new THREE.Mesh(plankGeo, tableMat);
    plank.position.set(x, -0.07 + (i % 2 ? 0.0015 : -0.0015), 0.75);
    plank.rotation.y = (i % 2 ? Math.PI : 0) + (rnd() - 0.5) * 0.004;
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  });
  const legMat = tableMat;
  for (const [lx, lz] of [[-1.16, -0.86], [1.16, -0.86], [-1.16, 0.8], [1.16, 0.8]]) {
    const leg = mesh(rbox(0.13, 1.46, 0.13, 3, 0.03), legMat, lx, -0.87, lz);
    group.add(leg);
  }
  group.add(mesh(rbox(2.42, 0.15, 0.09, 3, 0.03), legMat, 0, -0.16, -0.9));
  group.add(mesh(rbox(0.09, 0.15, 1.74, 3, 0.03), legMat, -1.17, -0.16, -0.02));
  group.add(mesh(rbox(0.09, 0.15, 1.74, 3, 0.03), legMat, 1.17, -0.16, -0.02));

  /* ---------------- log back wall ---------------- */

  const backing = mesh(new THREE.PlaneGeometry(6.2, 5.0), new THREE.MeshBasicMaterial({ color: 0x070504 }), 0, 0.6, backZ - 0.17);
  group.add(backing);

  const LOG_R = 0.118;
  const LOG_N = 22;
  const logGeo = new THREE.CylinderGeometry(LOG_R, LOG_R, 5.2, 18, 1);
  const logs = new THREE.InstancedMesh(logGeo, logMat, LOG_N);
  const qRoll = new THREE.Quaternion();
  const qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const qY = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  for (let k = 0; k < LOG_N; k++) {
    const y = floorY + LOG_R + k * (LOG_R * 1.68);
    qY.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    qRoll.copy(qZ).multiply(qY);
    const rr = 0.93 + rnd() * 0.12;
    sc.set(rr, 1.0 + (rnd() - 0.5) * 0.02, rr);
    pos.set((rnd() - 0.5) * 0.05, y, backZ - 0.01 + (rnd() - 0.5) * 0.02);
    m4.compose(pos, qRoll, sc);
    logs.setMatrixAt(k, m4);
  }
  logs.instanceMatrix.needsUpdate = true;
  logs.receiveShadow = true;
  logs.frustumCulled = false;
  group.add(logs);

  /* ---------------- fireplace ---------------- */

  const FPX = -0.95;
  const fp = new THREE.Group();
  fp.name = 'fireplace';

  // stone piers
  const pierXs = [-1.5, -0.4];
  for (const px of pierXs) {
    const rows = 9;
    const rowH = 0.26;
    for (let r = 0; r < rows; r++) {
      const h = rowH - 0.008;
      const w = 0.3 + rnd() * 0.07;
      const geo = rbox(w, h, 0.34, 3, 0.035);
      const mat = rnd() > 0.6 ? stoneMatDark : rnd() > 0.5 ? stoneMatWarm : stoneMat;
      const y = floorY + rowH * (r + 0.5);
      const x = px + (rnd() - 0.5) * 0.03;
      const z = -2.55 + (rnd() - 0.5) * 0.03;
      fp.add(mesh(geo, mat, x, y, z));
    }
  }
  // lintel + mantel
  fp.add(mesh(rbox(1.66, 0.26, 0.4, 4, 0.045), stoneMatWarm, FPX, 0.84, -2.53));
  fp.add(mesh(rbox(1.78, 0.085, 0.38, 4, 0.028), darkWoodMat, FPX, 1.012, -2.4));

  // firebox
  const fireboxMat = new THREE.MeshStandardMaterial({ color: 0x0a0706, roughness: 0.96, metalness: 0.0 });
  const fireBack = mesh(new THREE.PlaneGeometry(1.1, 2.4), fireboxMat, FPX, -0.4, backZ + 0.02);
  fp.add(fireBack);

  // charred logs
  const charMat = new THREE.MeshStandardMaterial({
    color: 0x1c130c, roughness: 0.95, metalness: 0.0, emissive: 0xff4a12, emissiveIntensity: 0.22,
  });
  const logG = new THREE.CylinderGeometry(0.055, 0.055, 0.52, 10, 1);
  const fireLogs = [
    [FPX - 0.1, -0.31, -2.46, 0.22, 1.25],
    [FPX + 0.11, -0.29, -2.5, -0.18, 1.3],
    [FPX + 0.02, -0.22, -2.42, 0.04, 1.55],
  ];
  for (const [x, y, z, rz, ry] of fireLogs) {
    const l = mesh(logG, charMat, x, y, z);
    l.rotation.set(0.2, ry, Math.PI / 2 + rz);
    fp.add(l);
  }

  // fire planes
  const fireMats = [];
  const fireGeo = new THREE.PlaneGeometry(0.6, 0.98);
  const firePlanes = [
    [FPX - 0.1, -0.02, -2.45, 0.5, 0.11],
    [FPX + 0.01, 0.0, -2.42, 0.0, 0.73],
    [FPX + 0.1, -0.03, -2.46, -0.48, 0.31],
  ];
  for (const [x, y, z, ry, seed] of firePlanes) {
    const mat = fireMaterial(seed);
    fireMats.push(mat);
    const p = mesh(fireGeo, mat, x, y, z);
    p.rotation.y = ry;
    p.renderOrder = 3;
    fp.add(p);
  }

  // fire glow sprite
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex, color: new THREE.Color().setRGB(1.0, 0.42, 0.16),
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.24,
  });
  const fireGlow = new THREE.Sprite(glowMat);
  fireGlow.position.set(FPX, 0.05, -2.28);
  fireGlow.scale.set(1.55, 1.35, 1);
  fireGlow.renderOrder = 4;
  fp.add(fireGlow);

  // embers / sparks
  const SPARKS = 26;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkState = [];
  for (let i = 0; i < SPARKS; i++) {
    sparkState.push({
      x: FPX + (rnd() - 0.5) * 0.4,
      z: -2.44 + (rnd() - 0.2) * 0.08,
      y: -0.4 + rnd() * 0.85,
      v: 0.16 + rnd() * 0.28,
      ph: rnd() * 6.28,
      wob: 0.6 + rnd() * 1.4,
    });
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: glowTex, color: new THREE.Color().setRGB(2.6, 1.1, 0.35), size: 0.04, sizeAttenuation: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 5;
  fp.add(sparks);

  // fire light
  const fireLight = new THREE.PointLight(0xff7c33, 2.0, 12, 2);
  fireLight.position.set(FPX, 0.1, -2.1);
  fp.add(fireLight);

  group.add(fp);

  /* ---------------- mantel garland, stockings, fairy lights ---------------- */

  // needles along the mantel front edge
  const needleGeo = new THREE.ConeGeometry(0.03, 0.17, 5);
  const needleCount = 110;
  const needles = new THREE.InstancedMesh(needleGeo, greenMat, needleCount);
  const eul = new THREE.Euler();
  const quat = new THREE.Quaternion();
  for (let i = 0; i < needleCount; i++) {
    const u = i / (needleCount - 1);
    const x = -1.72 + u * 1.56 + (rnd() - 0.5) * 0.04;
    const droop = Math.sin(u * Math.PI) * 0.045;
    const y = 1.035 - droop + (rnd() - 0.5) * 0.06;
    const z = -2.235 + (rnd() - 0.5) * 0.07;
    eul.set((rnd() - 0.5) * 2.0, rnd() * Math.PI * 2, (rnd() - 0.5) * 2.0 + 0.35);
    quat.setFromEuler(eul);
    m4.compose(pos.set(x, y, z), quat, sc.set(0.8 + rnd() * 0.7, 0.8 + rnd() * 0.8, 0.8 + rnd() * 0.7));
    needles.setMatrixAt(i, m4);
  }
  needles.instanceMatrix.needsUpdate = true;
  needles.frustumCulled = false;
  group.add(needles);

  // mantel bulbs + berries
  for (let i = 0; i < 13; i++) {
    const u = (i + 0.5) / 13;
    const x = -1.7 + u * 1.52 + (rnd() - 0.5) * 0.03;
    const y = 1.0 - Math.sin(u * Math.PI) * 0.042 + (rnd() - 0.5) * 0.03;
    fairy.push({ p: [x, y, -2.185 + (rnd() - 0.5) * 0.03], c: rnd() > 0.8 ? bulbGold : bulbWarm, s: 0.9 + rnd() * 0.35 });
  }
  const berryGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const berries = new THREE.InstancedMesh(berryGeo, berryMat, 12);
  for (let i = 0; i < 12; i++) {
    const u = (i + 0.5) / 12;
    m4.makeTranslation(-1.7 + u * 1.52, 1.02 - Math.sin(u * Math.PI) * 0.035 + (rnd() - 0.5) * 0.03, -2.2 + (rnd() - 0.5) * 0.03);
    berries.setMatrixAt(i, m4);
  }
  berries.frustumCulled = false;
  group.add(berries);

  // stockings
  function makeStocking(color, x) {
    const s = new THREE.Group();
    const m = color === 'cream' ? creamMat : new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
    s.add(mesh(rbox(0.16, 0.06, 0.065, 3, 0.022), creamMat, 0, 0, 0));
    s.add(mesh(rbox(0.12, 0.2, 0.055, 3, 0.022), m, 0, -0.125, 0));
    s.add(mesh(rbox(0.18, 0.095, 0.055, 3, 0.025), m, 0.03, -0.24, 0));
    s.position.set(x, 0.955, -2.255);
    s.rotation.z = (rnd() - 0.5) * 0.08;
    return s;
  }
  group.add(makeStocking(0x8c1418, -1.48));
  group.add(makeStocking(0x1d4a27, -1.18));
  group.add(makeStocking(0xb8863e, -0.84));

  /* ---------------- window ---------------- */

  const wx = 1.05;
  const wy = 0.84;
  const win = new THREE.Group();
  win.name = 'window';

  const skyMat = new THREE.MeshBasicMaterial({ map: makeSkyTexture(256, 320) });
  skyMat.color.setRGB(1.42, 1.48, 1.68);
  win.add(mesh(new THREE.PlaneGeometry(0.8, 0.9), skyMat, wx, wy, -2.645));

  const frameMat = darkWoodMat;
  win.add(mesh(rbox(0.98, 0.08, 0.15, 3, 0.025), frameMat, wx, wy + 0.49, -2.6));
  win.add(mesh(rbox(0.98, 0.08, 0.15, 3, 0.025), frameMat, wx, wy - 0.49, -2.6));
  win.add(mesh(rbox(0.08, 1.05, 0.15, 3, 0.025), frameMat, wx - 0.45, wy, -2.6));
  win.add(mesh(rbox(0.08, 1.05, 0.15, 3, 0.025), frameMat, wx + 0.45, wy, -2.6));
  win.add(mesh(rbox(0.036, 0.92, 0.06, 2, 0.01), frameMat, wx, wy, -2.61));
  win.add(mesh(rbox(0.84, 0.036, 0.06, 2, 0.01), frameMat, wx, wy, -2.61));
  win.add(mesh(rbox(0.84, 0.036, 0.06, 2, 0.01), frameMat, wx, wy + 0.23, -2.61));
  // sill + snow
  win.add(mesh(rbox(1.08, 0.065, 0.22, 4, 0.022), frameMat, wx, wy - 0.56, -2.55));
  const lumpGeo = new THREE.SphereGeometry(0.07, 12, 8);
  for (const [lx, ls] of [[-0.38, 1.3], [-0.16, 0.95], [0.2, 1.5], [0.42, 0.9]]) {
    const lump = mesh(lumpGeo, snowMat, wx + lx, wy - 0.5, -2.53);
    lump.scale.set(ls, 0.42, 1.0);
    win.add(lump);
  }
  group.add(win);

  // bulbs along the window top
  for (let i = 0; i < 7; i++) {
    const u = (i + 0.5) / 7;
    fairy.push({ p: [wx - 0.48 + u * 0.96, wy + 0.545 + Math.sin(u * Math.PI * 2) * 0.012, -2.52], c: rnd() > 0.55 ? bulbWarm : (rnd() > 0.5 ? bulbGold : bulbCool), s: 0.85 + rnd() * 0.3 });
  }

  /* ---------------- wreath ---------------- */

  const wreath = new THREE.Group();
  wreath.name = 'wreath';
  const ring = mesh(new THREE.TorusGeometry(0.225, 0.07, 12, 40), greenMat2, 0, 0, 0);
  wreath.add(ring);
  const wlNeedles = new THREE.InstancedMesh(needleGeo, greenMat, 46);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 0.225 + (rnd() - 0.5) * 0.12;
    eul.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
    quat.setFromEuler(eul);
    m4.compose(pos.set(Math.cos(a) * rr, Math.sin(a) * rr, (rnd() - 0.5) * 0.09), quat, sc.set(0.7 + rnd() * 0.6, 0.7 + rnd() * 0.6, 0.7 + rnd() * 0.6));
    wlNeedles.setMatrixAt(i, m4);
  }
  wlNeedles.frustumCulled = false;
  wreath.add(wlNeedles);
  const wlBerries = new THREE.InstancedMesh(berryGeo, berryMat, 14);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.3;
    m4.makeTranslation(Math.cos(a) * 0.235, Math.sin(a) * 0.235, 0.075 + (rnd() - 0.5) * 0.02);
    wlBerries.setMatrixAt(i, m4);
  }
  wlBerries.frustumCulled = false;
  wreath.add(wlBerries);
  // bow
  const bowL = mesh(rbox(0.17, 0.1, 0.045, 3, 0.02), redMat, -0.09, -0.265, 0.06);
  bowL.rotation.z = 0.42;
  const bowR = mesh(rbox(0.17, 0.1, 0.045, 3, 0.02), redMat, 0.09, -0.265, 0.06);
  bowR.rotation.z = -0.42;
  const knot = mesh(rbox(0.07, 0.07, 0.06, 3, 0.025), redMat, 0, -0.255, 0.075);
  wreath.add(bowL, bowR, knot);
  wreath.position.set(0.03, 2.08, -2.58);
  group.add(wreath);

  /* ---------------- fairy light bulbs (one instanced mesh) ---------------- */

  const fairyMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, fairy.length);
  const col = new THREE.Color();
  fairy.forEach((f, i) => {
    m4.compose(pos.set(f.p[0], f.p[1], f.p[2]), quat.identity(), sc.setScalar(f.s));
    fairyMesh.setMatrixAt(i, m4);
    fairyMesh.setColorAt(i, col.copy(f.c));
  });
  fairyMesh.instanceMatrix.needsUpdate = true;
  if (fairyMesh.instanceColor) fairyMesh.instanceColor.needsUpdate = true;
  fairyMesh.frustumCulled = false;
  group.add(fairyMesh);

  /* ---------------- ambient cool dawn light from the window ---------------- */

  const dawn = new THREE.DirectionalLight(0x93b0ff, 0.5);
  dawn.position.set(2.4, 2.0, -1.4);
  dawn.target.position.set(-0.1, 0.3, 0.6);
  group.add(dawn, dawn.target);

  scene.add(group);

  /* ---------------- update ---------------- */

  function update(dt, t) {
    for (const m of fireMats) m.uniforms.uTime.value = t;
    const n = 0.5 * Math.sin(t * 9.3) + 0.3 * Math.sin(t * 17.7 + 1.3) + 0.2 * Math.sin(t * 5.1 + 0.4);
    const n2 = 0.6 * Math.sin(t * 12.1 + 0.6) + 0.4 * Math.sin(t * 23.3);
    fireLight.intensity = 2.0 * (0.86 + 0.11 * n + 0.05 * n2);
    fireLight.position.x = FPX + 0.035 * Math.sin(t * 7.1);
    fireLight.position.y = 0.1 + 0.03 * Math.sin(t * 11.3 + 0.7);
    glowMat.opacity = 0.22 + 0.04 * n;
    const gs = 1.5 + 0.08 * n;
    fireGlow.scale.set(gs, gs * 0.88, 1);

    for (let i = 0; i < SPARKS; i++) {
      const s = sparkState[i];
      s.y += s.v * dt;
      if (s.y > 0.5) {
        s.y = -0.42 + rnd() * 0.05;
        s.x = FPX + (rnd() - 0.5) * 0.42;
        s.z = -2.44 + (rnd() - 0.2) * 0.08;
      }
      sparkPos[i * 3] = s.x + Math.sin(t * s.wob * 2.2 + s.ph) * 0.035 * (s.y + 0.45);
      sparkPos[i * 3 + 1] = s.y;
      sparkPos[i * 3 + 2] = s.z;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  }

  return { group, update, fireLight, fireGlow };
}
