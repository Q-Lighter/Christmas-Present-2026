// Mum: placeholder scene (fill in later).
import * as THREE from 'three';
import { snowHill, block, glowOrb, halo } from './helpers.js';

export default function createMum(ctx) {
  const g = new THREE.Group();
  g.name = 'scene-mum';

  g.add(snowHill({ radius: 0.26, height: 0.075 }));

  // a little lantern with a candle and a sprig of holly
  const brass = new THREE.MeshStandardMaterial({ color: 0xb98b3c, roughness: 0.3, metalness: 0.9 });
  const base = block(0.13, 0.03, 0.13, 0xb98b3c, { roughness: 0.3, metalness: 0.9 });
  base.position.set(0, 0.085, 0);
  const cap = block(0.14, 0.028, 0.14, 0xb98b3c, { roughness: 0.3, metalness: 0.9 });
  cap.position.set(0, 0.27, 0);
  g.add(base, cap);

  // corner posts
  const postGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8);
  for (const [px, pz] of [[-0.055, -0.055], [0.055, -0.055], [-0.055, 0.055], [0.055, 0.055]]) {
    const p = new THREE.Mesh(postGeo, brass);
    p.position.set(px, 0.18, pz);
    g.add(p);
  }
  // glowing inner glass block
  g.add(glowOrb(0.046, [2.6, 1.7, 0.75], 0.0, 0.175, 0.0));
  g.add(halo(ctx.glowTex, [1.0, 0.62, 0.26], 0.36, 0.0, 0.175, 0.0, 0.42));

  // holly sprig
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1c4a29, roughness: 0.6 });
  const leafGeo = new THREE.SphereGeometry(0.03, 14, 10);
  for (const [a, s] of [[-0.9, 0.9], [0.9, 0.9], [-0.35, 0.7], [0.35, 0.7]]) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.scale.set(1.5, 0.28, 0.8);
    leaf.position.set(Math.sin(a) * 0.05, 0.075, 0.085 + Math.cos(a) * 0.012);
    leaf.rotation.set(0, a * 0.5, a * 0.9);
    g.add(leaf);
  }
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xb0141c, roughness: 0.3 });
  for (const [bx, bz] of [[-0.018, 0.1], [0.018, 0.104], [0.0, 0.09]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), berryMat);
    b.position.set(bx, 0.085, bz);
    g.add(b);
  }

  return g;
}
