import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, mulberry32 } from './utils/math.js';
import { mergeStaticMeshes } from './utils/merge.js';

function clonePlankMaterial(base, index) {
  const m = base.clone();
  for (const key of ['map', 'roughnessMap', 'bumpMap']) {
    const t = base[key].clone();
    t.repeat.set(2.15, 1);
    t.offset.set(index * 0.211 + 0.07, index * 0.137);
    t.needsUpdate = true;
    m[key] = t;
  }
  return m;
}

function buildCandle({ mats, x, z, height, radius, phase }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Turned brass chamberstick.
  const holder = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0.0, 0.0], [0.17, 0.0], [0.18, 0.016], [0.158, 0.038], [0.076, 0.052],
        [0.044, 0.085], [0.036, 0.13], [0.07, 0.155], [0.125, 0.17],
        [0.132, 0.19], [0.11, 0.205], [0.0, 0.205]
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      40
    ),
    mats.brass
  );
  holder.castShadow = true;
  holder.receiveShadow = true;
  group.add(holder);

  const waxMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf0e1c8,
    roughness: 0.56,
    metalness: 0,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xfff1db),
    sheenRoughness: 0.5,
    clearcoat: 0.32,
    clearcoatRoughness: 0.5,
    emissive: new THREE.Color(0xff8c44),
    emissiveIntensity: 0.028,
    envMapIntensity: 0.55
  });

  const wax = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius, height, 28, 4, false),
    waxMaterial
  );
  wax.position.y = 0.2 + height * 0.5;
  wax.castShadow = true;
  wax.receiveShadow = true;
  group.add(wax);

  // Softly melted, uneven crown.
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.93, 24, 10, 0, TAU, 0, Math.PI * 0.5),
    waxMaterial
  );
  crown.scale.set(1, 0.26, 1);
  crown.position.y = 0.2 + height - 0.008;
  group.add(crown);

  const wick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.011, 0.1, 6),
    new THREE.MeshStandardMaterial({ color: 0x1a110b, roughness: 0.9 })
  );
  wick.position.y = 0.2 + height + 0.04;
  group.add(wick);

  const flameY = 0.2 + height + 0.14;

  const flameMat = new THREE.SpriteMaterial({
    map: mats.textures.flame,
    color: 0xffe8c8,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const flame = new THREE.Sprite(flameMat);
  flame.position.set(0, flameY, 0.0);
  flame.scale.set(0.155, 0.26, 1);
  group.add(flame);

  const core = new THREE.Sprite(flameMat.clone());
  core.material.color.setHex(0xfff4dc);
  core.material.opacity = 0.5;
  core.position.set(0, flameY - 0.008, 0.012);
  core.scale.set(0.06, 0.135, 1);
  group.add(core);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: mats.textures.glow,
    color: 0xff9a52,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }));
  halo.position.set(0, flameY + 0.02, -0.01);
  halo.scale.set(0.5, 0.5, 1);
  group.add(halo);

  return { group, flame, core, halo, baseY: 0.2 + height, phase };
}

export function createTable({ mats, quality = {}, lights }) {
  const group = new THREE.Group();
  const mobile = Boolean(quality.mobile);

  // Four thick, bevelled walnut planks. Front to back, grain along X.
  const plankDepth = 1.925;
  const plankCenters = [-1.625, 0.325, 2.275, 4.225];
  const plankGeometry = new RoundedBoxGeometry(12, 0.16, plankDepth, 3, 0.028);

  plankCenters.forEach((z, index) => {
    const material = clonePlankMaterial(mats.table, index);
    const plank = new THREE.Mesh(plankGeometry, material);
    plank.position.set(0, -0.08, z);
    plank.receiveShadow = true;
    plank.castShadow = false;
    group.add(plank);
  });

  // Dark backing below the seams.
  const backing = new THREE.Mesh(
    new THREE.PlaneGeometry(12.1, 7.85),
    new THREE.MeshBasicMaterial({ color: 0x080403 })
  );
  backing.rotation.x = -Math.PI / 2;
  backing.position.set(0, -0.095, 1.3);
  group.add(backing);

  /* ---------- Candles ---------- */

  const candleL = buildCandle({ mats, x: -1.46, z: 1.42, height: 0.78, radius: 0.105, phase: 0.3 });
  const candleR = buildCandle({ mats, x: 1.5, z: 1.98, height: 0.47, radius: 0.083, phase: 1.6 });
  group.add(candleL.group, candleR.group);

  lights.candleL.position.set(-1.46, candleL.baseY + 0.22, 1.46);
  lights.candleR.position.set(1.5, candleR.baseY + 0.2, 2.01);

  const candles = [candleL, candleR];

  /* ---------- Pine sprig, pinecones and berries on the table ---------- */

  const random = mulberry32(4242);
  const sprig = new THREE.Group();
  const needleGeo = new THREE.ConeGeometry(0.016, 0.28, 5);
  needleGeo.translate(0, 0.14, 0);
  const needleCount = mobile ? 34 : 46;
  const needles = new THREE.InstancedMesh(needleGeo, mats.pine, needleCount);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const col = new THREE.Color();
  const palette = [0x1a3325, 0x244430, 0x2c4d35, 0x183022];

  for (let i = 0; i < needleCount; i++) {
    const angle = random() * TAU;
    const len = 0.04 + random() * 0.13;
    dummy.position.set(Math.cos(angle) * len, 0.035 + random() * 0.028, Math.sin(angle) * len * 0.75 + 0.1);
    dir.set(Math.cos(angle), 0.12 + random() * 0.3, Math.sin(angle) * 0.75 + 0.18).normalize();
    dummy.quaternion.setFromUnitVectors(up, dir);
    const s = 0.72 + random() * 0.6;
    dummy.scale.set(s * 0.85, s, s * 0.85);
    dummy.updateMatrix();
    needles.setMatrixAt(i, dummy.matrix);
    col.setHex(palette[Math.floor(random() * palette.length)]);
    needles.setColorAt(i, col);
  }
  needles.instanceMatrix.needsUpdate = true;
  if (needles.instanceColor) needles.instanceColor.needsUpdate = true;
  sprig.add(needles);

  const coneGeo = new THREE.IcosahedronGeometry(0.072, 2);
  for (let i = 0; i < 2; i++) {
    const cone = new THREE.Mesh(coneGeo, mats.pinecone);
    cone.scale.set(0.95, 0.82, 1.25);
    cone.position.set(-0.02 + i * 0.14, 0.064, 0.09 + i * 0.05);
    cone.rotation.set(0.3, i * 1.3, 0.2);
    cone.castShadow = true;
    sprig.add(cone);
  }

  const berryGeo = new THREE.SphereGeometry(0.03, 12, 10);
  for (let i = 0; i < 6; i++) {
    const berry = new THREE.Mesh(berryGeo, mats.berryRed);
    berry.position.set(-0.14 + random() * 0.32, 0.05 + random() * 0.03, 0.02 + random() * 0.22);
    sprig.add(berry);
  }

  sprig.position.set(-0.86, 0.005, 1.42);
  sprig.rotation.y = 0.45;
  mergeStaticMeshes(sprig);
  group.add(sprig);

  // Soft baked contact shadows under the props. These keep the table grounded
  // on phones, where live shadow-map sampling is switched off.
  const decalMat = new THREE.MeshBasicMaterial({
    map: mats.textures.contactShadow,
    transparent: true,
    opacity: 0.5,
    color: 0x000000,
    depthWrite: false,
    toneMapped: false
  });
  const decalGroup = new THREE.Group();
  group.add(decalGroup);
  const addDecal2 = (x, z, w, d) => {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(w, d), decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(x, 0.003, z);
    decal.renderOrder = 1;
    decalGroup.add(decal);
  };
  addDecal2(-1.46, 1.44, 0.62, 0.6);
  addDecal2(1.5, 2.0, 0.52, 0.5);
  addDecal2(-0.84, 1.52, 0.72, 0.5);
  mergeStaticMeshes(decalGroup);

  function update(time) {
    for (const c of candles) {
      const t = time * 9 + c.phase * 3.1;
      const flicker = 0.88 + 0.1 * Math.sin(t) + 0.06 * Math.sin(t * 2.3 + 1.1) + 0.04 * Math.sin(t * 3.7);
      const lean = 0.035 * Math.sin(t * 0.7 + 1.2);
      c.flame.scale.set(0.155 * (0.92 + 0.12 * flicker), 0.26 * flicker, 1);
      c.flame.material.rotation = lean;
      c.flame.material.opacity = 0.68 + 0.12 * flicker;
      c.core.scale.set(0.06 * (0.95 + 0.1 * flicker), 0.135 * flicker, 1);
      c.halo.material.opacity = 0.1 + 0.05 * flicker;
      c.halo.scale.setScalar(0.5 + 0.05 * flicker);
    }
  }

  return { group, update, candles };
}
