import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lathe, snowPillowGeometry } from '../utils/geometry.js';

export function rbox(w, h, d, radius = 0.03, segments = 3) {
  return new RoundedBoxGeometry(w, h, d, segments, radius);
}

export function std(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0,
    envMapIntensity: 0.68,
    ...options
  });
}

export function glowMat(r, g, b) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(r, g, b),
    toneMapped: false
  });
}

export function snowMat(options = {}) {
  return new THREE.MeshStandardMaterial({
    color: 0xf2f6ff,
    roughness: 0.86,
    metalness: 0,
    emissive: new THREE.Color(0x33415f),
    emissiveIntensity: 0.42,
    envMapIntensity: 0.62,
    ...options
  });
}

/** Soft subdivided snow mound that fills the bottom of the globe. */
export function addMound(parent, snowMaterial, options = {}) {
  const { w = 0.94, h = 0.28, d = 0.8, x = 0, y = -0.55, z = 0, rx = 0, ry = 0, rz = 0 } = options;
  const mound = new THREE.Mesh(snowPillowGeometry(w, h, d, 2), snowMaterial);
  mound.position.set(x, y, z);
  mound.rotation.set(rx, ry, rz);
  parent.add(mound);
  return mound;
}

/** Small tapered teardrop flame with a hot core, built from a lathe profile. */
export function createFlame(scale = 1) {
  const group = new THREE.Group();

  const outerGeo = lathe(
    [
      [0.0, 0.0], [0.027, 0.015], [0.04, 0.055], [0.034, 0.1],
      [0.02, 0.148], [0.007, 0.19], [0.0, 0.215]
    ],
    14
  );
  const outerMat = glowMat(2.9, 1.3, 0.34);
  const outer = new THREE.Mesh(outerGeo, outerMat);
  group.add(outer);

  const innerGeo = lathe(
    [
      [0.0, 0.0], [0.014, 0.014], [0.022, 0.045], [0.014, 0.086],
      [0.005, 0.122], [0.0, 0.142]
    ],
    12
  );
  const innerMat = glowMat(3.6, 2.95, 1.3);
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.y = 0.012;
  group.add(inner);

  group.scale.setScalar(scale);
  group.userData.outerMat = outerMat;
  group.userData.innerMat = innerMat;
  group.userData.baseColors = {
    outer: [2.9, 1.3, 0.34],
    inner: [3.6, 2.95, 1.3]
  };
  return group;
}

/** A tiny snow-dusted fir for the placeholder vignettes. */
export function createMiniPine(height = 0.36, color = 0x1a3828) {
  const group = new THREE.Group();
  const foliage = std(color, { roughness: 0.88, envMapIntensity: 0.5 });
  const bark = std(0x3a2417, { roughness: 0.95 });
  const snow = snowMat();

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(height * 0.05, height * 0.065, height * 0.24, 10), bark);
  trunk.position.y = height * 0.12;
  group.add(trunk);

  const tiers = [
    [0.34, 0.44, 0.28],
    [0.265, 0.42, 0.48],
    [0.185, 0.38, 0.68],
    [0.105, 0.34, 0.86]
  ];
  tiers.forEach(([r, h, y], i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * height, h * height, 16, 3), foliage);
    cone.position.y = height * y;
    cone.rotation.y = i * 0.9;
    group.add(cone);
  });

  // A little snow on two branches.
  const snowGeo = snowPillowGeometry(0.1, 0.028, 0.06, 2);
  const capA = new THREE.Mesh(snowGeo, snow);
  capA.position.set(-height * 0.15, height * 0.25, height * 0.075);
  capA.rotation.z = 0.25;
  group.add(capA);
  const capB = new THREE.Mesh(snowGeo, snow);
  capB.position.set(height * 0.1, height * 0.5, height * 0.08);
  capB.rotation.z = -0.22;
  capB.scale.setScalar(0.8);
  group.add(capB);
  const capC = new THREE.Mesh(snowGeo, snow);
  capC.position.set(-height * 0.02, height * 0.99, 0);
  capC.scale.set(0.5, 0.9, 0.5);
  group.add(capC);

  return group;
}
