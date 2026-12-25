// Harry: placeholder scene (fill in later).
import * as THREE from 'three';
import { snowHill, glowOrb, halo } from './helpers.js';

export default function createHarry(ctx) {
  const g = new THREE.Group();
  g.name = 'scene-harry';

  g.add(snowHill({ radius: 0.26, height: 0.075 }));

  // a little Christmas tree with a bright star
  const greens = [0x17482a, 0x1d5732, 0x25663b];
  const tiers = [
    { r: 0.145, h: 0.15, y: 0.13 },
    { r: 0.115, h: 0.14, y: 0.22 },
    { r: 0.085, h: 0.13, y: 0.3 },
  ];
  tiers.forEach((t, i) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(t.r, t.h, 22, 1),
      new THREE.MeshStandardMaterial({ color: greens[i], roughness: 0.75, metalness: 0.0 })
    );
    cone.position.set(-0.03, t.y, 0.0);
    g.add(cone);
  });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.028, 0.07, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.9 })
  );
  trunk.position.set(-0.03, 0.055, 0);
  g.add(trunk);

  // tiny baubles
  const baubleGeo = new THREE.SphereGeometry(0.014, 12, 10);
  const baublePos = [[0.045, 0.15, 0.065], [-0.09, 0.19, 0.06], [0.03, 0.25, 0.05], [-0.055, 0.3, 0.045], [0.06, 0.2, -0.05]];
  const baubleCols = [0xb3202a, 0xd9a441, 0x2f6fc0, 0xb3202a, 0xd9a441];
  baublePos.forEach((p, i) => {
    const b = new THREE.Mesh(
      baubleGeo,
      new THREE.MeshStandardMaterial({ color: baubleCols[i], roughness: 0.25, metalness: 0.35, emissive: baubleCols[i], emissiveIntensity: 0.25 })
    );
    b.position.set(p[0], p[1], p[2]);
    g.add(b);
  });

  // star
  g.add(glowOrb(0.028, [2.8, 2.0, 0.8], -0.03, 0.385, 0.0));
  g.add(halo(ctx.glowTex, [1.0, 0.75, 0.3], 0.28, -0.03, 0.385, 0.0, 0.42));

  // little gift
  const gift = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.055, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x2f5fa8, roughness: 0.6 })
  );
  gift.position.set(0.125, 0.105, 0.075);
  gift.rotation.y = 0.5;
  g.add(gift);

  return g;
}
