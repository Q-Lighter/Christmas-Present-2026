import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { snowPillowGeometry } from './utils/geometry.js';
import { TAU, mulberry32 } from './utils/math.js';

const BACK_Z = -8.0;
const FIRE_X = -1.33;

function rbox(w, h, d, radius = 0.04, segments = 3) {
  return new RoundedBoxGeometry(w, h, d, segments, radius);
}

function makeWavyCurtain(width, height, side) {
  const geometry = new THREE.PlaneGeometry(width, height, 16, 30);
  const pos = geometry.attributes.position;
  const halfW = width * 0.5;
  const halfH = height * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const xn = pos.getX(i) / halfW;
    const yn = pos.getY(i) / halfH;
    const pinch = 1 - 0.44 * Math.exp(-Math.pow((yn + 0.46) / 0.17, 2));
    const phase = side < 0 ? 0.4 : 1.35;
    pos.setX(i, xn * halfW * pinch);
    pos.setZ(i, Math.sin(xn * Math.PI * 2.7 + phase) * 0.052 * pinch + Math.sin(yn * 4.0 + phase) * 0.014);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function makeFirTierGeometry(radius, height, seed) {
  const geometry = new THREE.ConeGeometry(radius, height, 24, 6, true);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (y + height * 0.5) / height; // 0 at bottom, 1 at tip
    const angle = Math.atan2(z, x);
    const jag = 0.84 + 0.2 * Math.sin(angle * 7 + seed) + 0.08 * Math.sin(angle * 13 + seed * 2 + t * 5);
    pos.setX(i, x * jag);
    pos.setZ(i, z * jag);
    pos.setY(i, y - (1 - t) * 0.09 * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildStocking(mats, bodyMat, cuffMat) {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(-0.15, 0.34);
  shape.lineTo(0.15, 0.34);
  shape.lineTo(0.145, 0.08);
  shape.quadraticCurveTo(0.135, -0.08, 0.225, -0.15);
  shape.quadraticCurveTo(0.365, -0.225, 0.345, -0.315);
  shape.quadraticCurveTo(0.31, -0.405, 0.17, -0.372);
  shape.lineTo(-0.075, -0.31);
  shape.quadraticCurveTo(-0.16, -0.292, -0.153, -0.17);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.034,
    bevelSize: 0.034,
    bevelSegments: 4,
    curveSegments: 16,
    steps: 1
  });
  bodyGeo.translate(0, -0.34, -0.0425);

  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const cuff = new THREE.Mesh(rbox(0.385, 0.15, 0.165, 0.05, 4), cuffMat);
  cuff.position.set(0, -0.055, -0.012);
  cuff.castShadow = true;
  group.add(cuff);

  // Little hanging loop over the hook.
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.011, 8, 20), mats.brass);
  loop.position.set(0.02, 0.035, -0.02);
  group.add(loop);

  return group;
}

export function createRoom({ mats, quality = {} }) {
  const group = new THREE.Group();
  const mobile = Boolean(quality.mobile);
  const random = mulberry32(99117);

  /* ---------------- Cabin shell ---------------- */

  // The wall, floor and logs run far wider than the 9:16 portrait frame so
  // the blurred room on wide screens continues into the sides instead of
  // ending in dark bands.
  const WALL_W = 44;
  const chinking = new THREE.Mesh(
    new THREE.PlaneGeometry(WALL_W + 0.1, 7.2),
    mats.plaster
  );
  chinking.position.set(0, 3.45, BACK_Z - 0.26);
  group.add(chinking);

  const logGeometry = new THREE.CylinderGeometry(0.33, 0.33, WALL_W, 28, 1, false);
  logGeometry.rotateZ(Math.PI / 2);

  let row = 0;
  for (let y = 0.3; y < 6.45; y += 0.565, row++) {
    const log = new THREE.Mesh(logGeometry, mats.log);
    log.position.set((row % 2 ? 0.12 : -0.08), y, BACK_Z + (row % 2 ? 0.018 : -0.014));
    log.rotation.x = (row % 4) * 0.85;
    log.receiveShadow = true;
    group.add(log);
  }

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W + 4, 26), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.015, -1.5);
  floor.receiveShadow = true;
  group.add(floor);

  // Upright posts and a heavy cross beam frame the top corners.
  for (const side of [-1, 1]) {
    for (const px of [3.06, 12.4, 21.4]) {
      const post = new THREE.Mesh(rbox(0.38, 6.8, 0.42, 0.05, 3), mats.beam);
      post.position.set(side * px, 3.4, -7.4);
      post.receiveShadow = true;
      group.add(post);
    }
  }
  const crossBeam = new THREE.Mesh(rbox(WALL_W, 0.38, 0.46, 0.055, 3), mats.beam);
  crossBeam.position.set(0, 5.9, -7.36);
  group.add(crossBeam);

  /* ---------------- Frosted dawn window ---------------- */

  const wx = 1.76;
  const wy = 4.3;
  const ww = 1.44;
  const wh = 1.9;

  const dawn = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, wh),
    new THREE.MeshBasicMaterial({
      map: mats.textures.dawnMap,
      color: new THREE.Color().setRGB(1.26, 1.24, 1.34),
      fog: false,
      toneMapped: false
    })
  );
  dawn.position.set(wx, wy, -7.57);
  group.add(dawn);

  const frameZ = -7.44;
  const frameDepth = 0.26;
  const frameMat = mats.beam;
  const frameParts = [
    [ww + 0.25, 0.13, frameDepth, wx, wy + wh / 2 + 0.065, frameZ],
    [ww + 0.25, 0.13, frameDepth, wx, wy - wh / 2 - 0.065, frameZ],
    [0.13, wh + 0.01, frameDepth, wx - ww / 2 - 0.065, wy, frameZ],
    [0.13, wh + 0.01, frameDepth, wx + ww / 2 + 0.065, wy, frameZ]
  ];
  for (const [w, h, d, x, y, z] of frameParts) {
    const bar = new THREE.Mesh(rbox(w, h, d, 0.035, 3), frameMat);
    bar.position.set(x, y, z);
    bar.castShadow = true;
    group.add(bar);
  }
  // Mullions: two columns, three rows.
  const vBar = new THREE.Mesh(rbox(0.05, wh, 0.075, 0.02, 2), frameMat);
  vBar.position.set(wx, wy, frameZ + 0.05);
  group.add(vBar);
  for (const offset of [-0.34, 0.34]) {
    const hBar = new THREE.Mesh(rbox(ww, 0.05, 0.075, 0.02, 2), frameMat);
    hBar.position.set(wx, wy + offset, frameZ + 0.05);
    group.add(hBar);
  }

  const sill = new THREE.Mesh(rbox(ww + 0.42, 0.095, 0.4, 0.035, 3), frameMat);
  sill.position.set(wx, wy - wh / 2 - 0.16, -7.3);
  sill.castShadow = true;
  sill.receiveShadow = true;
  group.add(sill);

  // A little snow gathered on the sill.
  const sillSnow = new THREE.Mesh(snowPillowGeometry(0.62, 0.085, 0.17, 2), mats.snow);
  sillSnow.position.set(wx - 0.27, wy - wh / 2 - 0.1, -7.2);
  sillSnow.rotation.y = 0.08;
  group.add(sillSnow);

  // Curtains, pinched by brass tiebacks.
  const rodY = wy + wh / 2 + 0.22;
  const curtainHeight = wh + 0.3;
  const curtainY = wy + 0.08;
  const curtainX = ww / 2 + 0.2;
  for (const side of [-1, 1]) {
    const curtain = new THREE.Mesh(makeWavyCurtain(0.36, curtainHeight, side), mats.curtain);
    curtain.position.set(wx + side * curtainX, curtainY, -7.24);
    curtain.castShadow = false;
    group.add(curtain);

    const tieY = curtainY - curtainHeight * 0.23;
    const tie = new THREE.Mesh(rbox(0.16, 0.065, 0.13, 0.03, 3), mats.brass);
    tie.position.set(wx + side * (curtainX - 0.04), tieY, -7.2);
    group.add(tie);
  }

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.38, 16), mats.brass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(wx, rodY, -7.24);
  group.add(rod);
  for (const side of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), mats.brass);
    finial.position.set(wx + side * 1.21, rodY, -7.24);
    group.add(finial);
  }

  /* ---------------- Stone fireplace ---------------- */

  const soot = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.55), mats.soot);
  soot.position.set(FIRE_X, 1.28, -7.62);
  group.add(soot);

  // Stacked stone pillars.
  const stoneGeoA = rbox(0.37, 0.275, 0.42, 0.045, 3);
  const stoneGeoB = rbox(0.4, 0.275, 0.43, 0.05, 3);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const geo = i % 2 ? stoneGeoB : stoneGeoA;
      const stone = new THREE.Mesh(geo, mats.stones[Math.floor(random() * mats.stones.length)]);
      stone.position.set(
        FIRE_X + side * 0.755 + (i % 2 ? side * 0.012 : 0),
        0.33 + i * 0.325,
        -7.41 + (i % 2 ? 0.012 : -0.008)
      );
      stone.rotation.y = (random() - 0.5) * 0.035;
      stone.receiveShadow = true;
      group.add(stone);
    }
  }

  // Arch voussoirs.
  const archCx = FIRE_X;
  const archCy = 1.64;
  const archMid = 0.615;
  const archCount = 7;
  for (let i = 0; i < archCount; i++) {
    const a = ((i + 0.5) / archCount) * Math.PI;
    const block = new THREE.Mesh(rbox(0.295, 0.265, 0.43, 0.045, 3), mats.stones[(i + 1) % mats.stones.length]);
    block.position.set(
      archCx + Math.cos(a) * archMid,
      archCy + Math.sin(a) * archMid,
      -7.4 + (i % 2 ? 0.01 : -0.01)
    );
    block.rotation.z = a - Math.PI / 2;
    block.receiveShadow = true;
    group.add(block);
  }
  // Slightly proud keystone.
  const keystone = new THREE.Mesh(rbox(0.31, 0.3, 0.47, 0.05, 3), mats.stones[3]);
  keystone.position.set(archCx, archCy + archMid + 0.012, -7.37);
  group.add(keystone);

  // Long mantel shelf, with corbels beneath.
  const mantel = new THREE.Mesh(rbox(24, 0.2, 0.62, 0.055, 4), mats.beam);
  mantel.position.set(0.02, 2.95, -7.16);
  mantel.castShadow = true;
  mantel.receiveShadow = true;
  group.add(mantel);

  for (const x of [-2.54, -0.09]) {
    const corbel = new THREE.Mesh(rbox(0.18, 0.36, 0.3, 0.04, 3), mats.beam);
    corbel.position.set(x, 2.68, -7.42);
    group.add(corbel);
  }

  // Charred logs.
  const fireLogMat = new THREE.MeshStandardMaterial({
    color: 0x1d110c,
    roughness: 0.96,
    metalness: 0,
    bumpMap: mats.textures.noiseBump,
    bumpScale: 0.07
  });
  const fireLogGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.8, 12);
  fireLogGeo.rotateZ(Math.PI / 2);
  const fireLogs = [
    [FIRE_X - 0.02, 0.25, -7.3, 0.25, 0.12, 0.0],
    [FIRE_X + 0.05, 0.36, -7.34, -0.22, -0.16, 0.02],
    [FIRE_X - 0.1, 0.31, -7.22, 0.56, 0.07, -0.08]
  ];
  for (const [x, y, z, ry, rz, rx] of fireLogs) {
    const log = new THREE.Mesh(fireLogGeo, fireLogMat);
    log.position.set(x, y, z);
    log.rotation.set(rx, ry, rz);
    group.add(log);
  }

  // Glowing embers.
  const emberCount = mobile ? 9 : 14;
  const embers = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.034, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    emberCount
  );
  const dummy = new THREE.Object3D();
  const emberColor = new THREE.Color();
  for (let i = 0; i < emberCount; i++) {
    dummy.position.set(FIRE_X - 0.34 + random() * 0.7, 0.2 + random() * 0.14, -7.3 + random() * 0.2);
    const s = 0.6 + random() * 1.15;
    dummy.scale.set(s, s * 0.7, s);
    dummy.rotation.set(random() * TAU, random() * TAU, 0);
    dummy.updateMatrix();
    embers.setMatrixAt(i, dummy.matrix);
    emberColor.setRGB(2.5 + random() * 1.5, 0.55 + random() * 0.6, 0.12 + random() * 0.16);
    embers.setColorAt(i, emberColor);
  }
  embers.instanceMatrix.needsUpdate = true;
  if (embers.instanceColor) embers.instanceColor.needsUpdate = true;
  group.add(embers);

  // Layered additive flames.
  const flames = [];
  const flameSpecs = [
    [FIRE_X - 0.2, 0.48, -7.2, 0.34, 0.76],
    [FIRE_X - 0.07, 0.58, -7.17, 0.44, 0.95],
    [FIRE_X + 0.08, 0.52, -7.2, 0.37, 0.82],
    [FIRE_X + 0.21, 0.45, -7.22, 0.27, 0.62],
    [FIRE_X - 0.01, 0.43, -7.12, 0.3, 0.64]
  ];
  flameSpecs.forEach(([x, y, z, w, h], i) => {
    const mat = new THREE.SpriteMaterial({
      map: mats.textures.flame,
      color: i === 4 ? 0xffdf9e : 0xffc47a,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(w, h, 1);
    sprite.userData.base = { x, y, w, h, phase: i * 1.73 };
    group.add(sprite);
    flames.push(sprite);
  });

  const fireHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: mats.textures.glow,
    color: 0xff8a3c,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }));
  fireHalo.position.set(FIRE_X, 0.55, -7.06);
  fireHalo.scale.set(2.3, 1.85, 1);
  group.add(fireHalo);

  /* ---------------- Garland along the mantel ---------------- */

  const garlandPts = [];
  for (let i = 0; i <= 30; i++) {
    const x = -11.6 + (i / 30) * 23.2;
    garlandPts.push(new THREE.Vector3(x, 3.02 + 0.06 * Math.sin(i * 1.9 + 0.4), -6.92));
  }
  const curve = new THREE.CatmullRomCurve3(garlandPts);

  const needleGeo = new THREE.ConeGeometry(0.05, 0.34, 5);
  needleGeo.translate(0, 0.17, 0);
  const garlandCount = mobile ? 260 : 760;
  const garland = new THREE.InstancedMesh(needleGeo, mats.pine, garlandCount);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const green = new THREE.Color();
  const greens = [0x14291b, 0x1c3725, 0x254430, 0x102218];

  for (let i = 0; i < garlandCount; i++) {
    const t = random();
    const p = curve.getPointAt(t);
    dummy.position.set(p.x + (random() - 0.5) * 0.3, p.y + (random() - 0.5) * 0.2, p.z + (random() - 0.5) * 0.18);
    dir.set((random() - 0.5) * 1.3, -0.35 + (random() - 0.5) * 1.1, 0.45 + random() * 0.75).normalize();
    dummy.quaternion.setFromUnitVectors(up, dir);
    const s = 0.7 + random() * 0.65;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    garland.setMatrixAt(i, dummy.matrix);
    green.setHex(greens[Math.floor(random() * greens.length)]);
    garland.setColorAt(i, green);
  }
  garland.instanceMatrix.needsUpdate = true;
  if (garland.instanceColor) garland.instanceColor.needsUpdate = true;
  group.add(garland);

  // Pinecones.
  const CONE_COUNT = 44;
  const garlandCones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), mats.pinecone, CONE_COUNT);
  for (let i = 0; i < CONE_COUNT; i++) {
    const p = curve.getPointAt((i + 0.5) / CONE_COUNT);
    dummy.position.set(p.x + (random() - 0.5) * 0.34, p.y - 0.02 + (random() - 0.5) * 0.12, -6.84 + random() * 0.06);
    dummy.quaternion.setFromEuler(new THREE.Euler(random() * 2, random() * 3, random() * 2));
    const s = 0.7 + random() * 0.55;
    dummy.scale.set(s, s * 1.15, s);
    dummy.updateMatrix();
    garlandCones.setMatrixAt(i, dummy.matrix);
  }
  garlandCones.instanceMatrix.needsUpdate = true;
  group.add(garlandCones);

  // Red berries.
  const BERRY_COUNT = 84;
  const garlandBerries = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 10, 8), mats.berryRed, BERRY_COUNT);
  for (let i = 0; i < BERRY_COUNT; i++) {
    const p = curve.getPointAt(random());
    dummy.position.set(p.x + (random() - 0.5) * 0.36, p.y + (random() - 0.5) * 0.2, -6.83 + random() * 0.08);
    dummy.quaternion.identity();
    dummy.scale.setScalar(0.7 + random() * 0.65);
    dummy.updateMatrix();
    garlandBerries.setMatrixAt(i, dummy.matrix);
  }
  garlandBerries.instanceMatrix.needsUpdate = true;
  group.add(garlandBerries);

  // Tiny warm fairy lights.
  const fairyCount = mobile ? 48 : 70;
  const fairyLights = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.027, 9, 7),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    fairyCount
  );
  for (let i = 0; i < fairyCount; i++) {
    const p = curve.getPointAt((i + 0.35) / fairyCount);
    dummy.position.set(p.x + (random() - 0.5) * 0.22, p.y + 0.03 + (random() - 0.5) * 0.13, -6.8 + random() * 0.05);
    dummy.quaternion.identity();
    dummy.scale.setScalar(0.85 + random() * 0.5);
    dummy.updateMatrix();
    fairyLights.setMatrixAt(i, dummy.matrix);
    const b = 0.85 + random() * 0.35;
    emberColor.setRGB(3.1 * b, 1.72 * b, 0.66 * b);
    fairyLights.setColorAt(i, emberColor);
  }
  fairyLights.instanceMatrix.needsUpdate = true;
  if (fairyLights.instanceColor) fairyLights.instanceColor.needsUpdate = true;
  group.add(fairyLights);

  /* ---------------- Wreath above the mantel ---------------- */

  const wreath = new THREE.Group();
  wreath.position.set(-0.14, 4.22, -7.2);
  wreath.scale.setScalar(1.04);

  const wreathCore = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.108, 16, 64), mats.pineCore);
  wreath.add(wreathCore);

  const wreathNeedleGeo = new THREE.ConeGeometry(0.044, 0.3, 5);
  wreathNeedleGeo.translate(0, 0.15, 0);
  const wreathCount = mobile ? 78 : 118;
  const wreathNeedles = new THREE.InstancedMesh(wreathNeedleGeo, mats.pine, wreathCount);
  for (let i = 0; i < wreathCount; i++) {
    const a = random() * TAU;
    const rr = 0.38 + (random() - 0.5) * 0.24;
    dummy.position.set(Math.cos(a) * rr, Math.sin(a) * rr, (random() - 0.5) * 0.17);
    dir.set(Math.cos(a) * 0.75 + (random() - 0.5) * 0.9, Math.sin(a) * 0.75 + (random() - 0.5) * 0.9, 0.55 + random() * 0.55).normalize();
    dummy.quaternion.setFromUnitVectors(up, dir);
    const s = 0.65 + random() * 0.65;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    wreathNeedles.setMatrixAt(i, dummy.matrix);
    green.setHex(greens[Math.floor(random() * greens.length)]);
    wreathNeedles.setColorAt(i, green);
  }
  wreathNeedles.instanceMatrix.needsUpdate = true;
  if (wreathNeedles.instanceColor) wreathNeedles.instanceColor.needsUpdate = true;
  wreath.add(wreathNeedles);

  const wreathBerries = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 10, 8), mats.berryRed, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + random() * 0.35;
    const rr = 0.38 + (random() - 0.5) * 0.25;
    dummy.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.11 + random() * 0.04);
    dummy.quaternion.identity();
    dummy.scale.setScalar(0.8 + random() * 0.45);
    dummy.updateMatrix();
    wreathBerries.setMatrixAt(i, dummy.matrix);
  }
  wreathBerries.instanceMatrix.needsUpdate = true;
  wreath.add(wreathBerries);

  const wreathLights = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.027, 9, 7),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    10
  );
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3;
    dummy.position.set(Math.cos(a) * 0.39, Math.sin(a) * 0.39, 0.155);
    dummy.quaternion.identity();
    dummy.scale.setScalar(0.9 + random() * 0.35);
    dummy.updateMatrix();
    wreathLights.setMatrixAt(i, dummy.matrix);
    const b = 0.85 + random() * 0.3;
    emberColor.setRGB(3.0 * b, 1.65 * b, 0.62 * b);
    wreathLights.setColorAt(i, emberColor);
  }
  wreathLights.instanceMatrix.needsUpdate = true;
  if (wreathLights.instanceColor) wreathLights.instanceColor.needsUpdate = true;
  wreath.add(wreathLights);

  // Baubles.
  const baubleSpecs = [
    [0.36, 0.45, 0.13, 0.074, mats.gold],
    [-0.38, 0.42, 0.12, 0.066, mats.berryRed],
    [0.36, -0.46, 0.13, 0.068, mats.gold],
    [-0.34, -0.44, 0.14, 0.06, mats.berryRed]
  ];
  for (const [bx, by, bz, br, bm] of baubleSpecs) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(br, 22, 16), bm);
    ball.position.set(bx, by, bz);
    wreath.add(ball);
  }

  // Satin wine bow at the bottom.
  const bow = new THREE.Group();
  bow.position.set(0, -0.48, 0.12);
  const loopGeo = new THREE.TorusGeometry(0.105, 0.038, 8, 22, Math.PI * 1.35);
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(loopGeo, mats.satinWine);
    loop.position.set(side * 0.09, 0.015, 0.01);
    loop.rotation.set(0.15, side * 0.25, side > 0 ? 0.35 : Math.PI - 0.35);
    bow.add(loop);

    const tail = new THREE.Mesh(rbox(0.075, 0.34, 0.022, 0.02, 2), mats.satinWine);
    tail.position.set(side * 0.07, -0.18, 0.0);
    tail.rotation.z = side * 0.25;
    bow.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), mats.satinWine);
  knot.scale.set(1, 0.85, 0.7);
  bow.add(knot);
  wreath.add(bow);
  group.add(wreath);

  // Side wreaths for the wide-screen room (seen only in the blurred backdrop).
  for (const [wx, wy, ws] of [[-7.4, 4.25, 1.12], [8.3, 4.25, 1.16], [-13.6, 4.2, 1.0], [14.4, 4.2, 1.0]]) {
    const sideWreath = wreath.clone();
    sideWreath.position.set(wx, wy, -7.2);
    sideWreath.scale.setScalar(ws);
    group.add(sideWreath);
  }

  /* ---------------- Stockings on the mantel ---------------- */

  const stockingRed = buildStocking(mats, mats.velvetRed, mats.velvetCream);
  stockingRed.position.set(-2.38, 2.94, -6.88);
  stockingRed.rotation.z = 0.035;
  group.add(stockingRed);

  const stockingCream = buildStocking(mats, mats.velvetCream, mats.velvetRed);
  stockingCream.position.set(1.43, 2.94, -6.88);
  stockingCream.rotation.z = -0.03;
  group.add(stockingCream);

  // Small brass hooks for the loops.
  for (const [hx, hy] of [[-2.36, 2.985], [1.45, 2.985]]) {
    const hook = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), mats.brass);
    hook.position.set(hx, hy, -6.86);
    group.add(hook);
  }

  /* ---------------- Snow-dusted Christmas tree, right ---------------- */

  const tree = new THREE.Group();
  tree.position.set(2.84, 0, -6.38);
  const treeMat = mats.pineCore.clone();
  treeMat.color.setHex(0x16291d);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.21, 1.25, 14), mats.bark);
  trunk.position.y = 0.6;
  tree.add(trunk);

  const tiers = [
    [1.16, 1.36, 1.46, 1],
    [1.0, 1.28, 2.02, 2],
    [0.84, 1.16, 2.58, 3],
    [0.67, 1.06, 3.12, 4],
    [0.49, 0.94, 3.64, 5],
    [0.33, 0.82, 4.12, 6]
  ];
  for (const [radius, height, y, seed] of tiers) {
    const tier = new THREE.Mesh(makeFirTierGeometry(radius, height, seed), treeMat);
    tier.position.y = y;
    tree.add(tier);
  }

  // Ornaments across the tree.
  const ornMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.8,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.05
  });
  const treeOrnaments = new THREE.InstancedMesh(new THREE.SphereGeometry(0.058, 16, 12), ornMat, 24);
  const ornColors = [0xb4282c, 0xd8ad5b, 0xe8d8bd, 0x9d2226, 0xc59745];
  for (let i = 0; i < 24; i++) {
    const [radius, height, y] = tiers[i % tiers.length];
    const a = random() * TAU;
    const rr = radius * (0.62 + random() * 0.28);
    dummy.position.set(Math.cos(a) * rr, y - height * 0.12 - random() * 0.12, Math.sin(a) * rr);
    dummy.quaternion.identity();
    dummy.scale.setScalar(0.8 + random() * 0.45);
    dummy.updateMatrix();
    treeOrnaments.setMatrixAt(i, dummy.matrix);
    emberColor.setHex(ornColors[Math.floor(random() * ornColors.length)]);
    treeOrnaments.setColorAt(i, emberColor);
  }
  treeOrnaments.instanceMatrix.needsUpdate = true;
  if (treeOrnaments.instanceColor) treeOrnaments.instanceColor.needsUpdate = true;
  tree.add(treeOrnaments);

  const treeLights = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.028, 9, 7),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    26
  );
  for (let i = 0; i < 26; i++) {
    const [radius, height, y] = tiers[i % tiers.length];
    const a = random() * TAU;
    const rr = radius * (0.35 + random() * 0.5);
    dummy.position.set(Math.cos(a) * rr, y - height * 0.1 - random() * 0.2, Math.sin(a) * rr + 0.03);
    dummy.quaternion.identity();
    dummy.scale.setScalar(0.85 + random() * 0.45);
    dummy.updateMatrix();
    treeLights.setMatrixAt(i, dummy.matrix);
    const b = 0.85 + random() * 0.35;
    emberColor.setRGB(3.15 * b, 1.75 * b, 0.68 * b);
    treeLights.setColorAt(i, emberColor);
  }
  treeLights.instanceMatrix.needsUpdate = true;
  if (treeLights.instanceColor) treeLights.instanceColor.needsUpdate = true;
  tree.add(treeLights);

  // Soft snow resting on the boughs.
  const snowGeo = snowPillowGeometry(0.36, 0.09, 0.2, 2);
  const snowSpots = [
    [0.61, 1.28, 0.52, 0.35], [-0.55, 1.7, 0.62, -0.4], [0.42, 2.42, 0.56, 0.2],
    [-0.36, 2.95, 0.3, -0.3], [0.27, 3.46, 0.4, 0.25], [-0.18, 3.92, 0.25, -0.2],
    [0.2, 1.02, 0.66, 0.1], [-0.32, 1.1, 0.48, 0.55]
  ];
  for (const [sx, sy, sz, ry] of snowSpots) {
    const cap = new THREE.Mesh(snowGeo, mats.snow);
    cap.position.set(sx, sy, sz);
    cap.rotation.set(0.04, ry, -0.05);
    tree.add(cap);
  }

  group.add(tree);

  // More snow-dusted trees fill the room on the far left and right.
  for (const [tx, tz, ts, ry] of [[-6.9, -6.2, 1.24, 0.9], [8.7, -6.3, 1.38, 2.1], [-13.4, -6.4, 1.55, 3.7], [15.1, -6.4, 1.5, 5.0]]) {
    const extra = tree.clone();
    extra.position.set(tx, 0, tz);
    extra.scale.setScalar(ts);
    extra.rotation.y = ry;
    group.add(extra);
  }

  // Extra stockings spread along the long mantel so the wide sides have
  // festive detail to blur, not empty wall.
  for (const [sx, kind, flip] of [[-6.6, 0, 1], [6.2, 1, -1], [-10.1, 1, 1], [10.8, 0, -1], [-14.2, 0, 1], [15.0, 1, -1]]) {
    const sock = (kind === 0 ? stockingRed : stockingCream).clone();
    sock.position.set(sx, 2.94, -6.88);
    sock.rotation.z = 0.03 * flip;
    sock.scale.x = flip;
    group.add(sock);
  }

  /* ---------------- Wide-side dressing: warm lit windows and fill lights ---------------- */

  for (const [wx, wy, ww, wh] of [[-7.5, 4.25, 1.9, 2.2], [8.2, 4.25, 1.9, 2.2], [-11.2, 4.25, 1.9, 2.2], [11.9, 4.25, 1.9, 2.2], [-14.6, 4.2, 1.9, 2.2], [15.3, 4.2, 1.9, 2.2]]) {
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(ww, wh),
      new THREE.MeshBasicMaterial({
        map: mats.textures.dawnMap,
        color: new THREE.Color().setRGB(1.22, 1.08, 0.98),
        fog: false,
        toneMapped: false
      })
    );
    glow.position.set(wx, wy, -7.57);
    group.add(glow);

    const frameZ = -7.44;
    const frameDepth = 0.26;
    const bars = [
      [ww + 0.3, 0.15, frameDepth, wx, wy + wh / 2 + 0.075, frameZ],
      [ww + 0.3, 0.15, frameDepth, wx, wy - wh / 2 - 0.075, frameZ],
      [0.15, wh + 0.02, frameDepth, wx - ww / 2 - 0.075, wy, frameZ],
      [0.15, wh + 0.02, frameDepth, wx + ww / 2 + 0.075, wy, frameZ],
      [0.06, wh, 0.085, wx, wy, frameZ + 0.05],
      [ww, 0.06, 0.085, wx, wy, frameZ + 0.05]
    ];
    for (const [bw, bh, bd, bx, by, bz] of bars) {
      const bar = new THREE.Mesh(rbox(bw, bh, bd, 0.04, 3), mats.beam);
      bar.position.set(bx, by, bz);
      group.add(bar);
    }
    const sideSill = new THREE.Mesh(rbox(ww + 0.5, 0.11, 0.44, 0.04, 3), mats.beam);
    sideSill.position.set(wx, wy - wh / 2 - 0.18, -7.3);
    group.add(sideSill);
  }

  // Warm practical fills so the far sides of the cabin are lit in the bake.
  for (const [lx, ly, lz, intensity, color] of [
    [-4.2, 3.5, -5.8, 22, 0xffb36d],
    [5.0, 3.5, -5.8, 22, 0xffb36d],
    [-7.6, 3.5, -5.6, 34, 0xffb36d],
    [8.3, 3.5, -5.6, 34, 0xffb36d],
    [-11.4, 3.6, -5.4, 38, 0xffa35e],
    [12.0, 3.6, -5.4, 38, 0xffa35e],
    [-15.0, 3.6, -4.8, 36, 0xffa35e],
    [15.6, 3.6, -4.8, 36, 0xffa35e]
  ]) {
    const fill = new THREE.PointLight(color, intensity, 16, 2);
    fill.position.set(lx, ly, lz);
    group.add(fill);
  }

  /* ---------------- Animation ---------------- */

  function update(time) {
    for (const flame of flames) {
      const base = flame.userData.base;
      const t = time * 6.4 + base.phase;
      const flick = 0.86 + 0.12 * Math.sin(t) + 0.07 * Math.sin(t * 2.27 + 0.8) + 0.04 * Math.sin(t * 4.1 + 2.0);
      flame.scale.set(base.w * (0.9 + 0.14 * flick), base.h * flick, 1);
      flame.position.x = base.x + Math.sin(t * 0.83) * 0.022;
      flame.position.y = base.y + (flick - 0.9) * 0.1;
      flame.material.opacity = 0.6 + 0.22 * flick;
      flame.material.rotation = Math.sin(t * 0.6) * 0.06;
    }
    fireHalo.material.opacity = 0.18 + 0.05 * Math.sin(time * 5.6) + 0.025 * Math.sin(time * 11.3 + 1.0);
  }

  return { group, update };
}
