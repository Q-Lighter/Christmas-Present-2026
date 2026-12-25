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

export function createTable({ mats, quality = {} }) {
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
  addDecal2(-0.84, 1.52, 0.72, 0.5);
  mergeStaticMeshes(decalGroup);

  // The table is static now that the candles are gone.
  function update() {}

  return { group, update };
}
