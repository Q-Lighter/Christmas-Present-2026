// Grandma: placeholder scene (fill in later).
import * as THREE from 'three';
import { snowHill, block, glowOrb, halo } from './helpers.js';

export default function createGrandma(ctx) {
  const g = new THREE.Group();
  g.name = 'scene-grandma';

  g.add(snowHill({ radius: 0.26, height: 0.075 }));

  // a tiny knitted heart on a little gift box, with a warm glow
  const box = block(0.16, 0.1, 0.14, 0x7d1c2b, { roughness: 0.7 });
  box.position.set(0, 0.085, 0);
  box.rotation.y = 0.4;
  const lid = block(0.175, 0.03, 0.155, 0x9a2739, { roughness: 0.65 });
  lid.position.set(0, 0.148, 0);
  lid.rotation.y = 0.4;
  g.add(box, lid);

  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xc2455a, roughness: 0.45, metalness: 0.0, emissive: 0x4a0d18, emissiveIntensity: 0.6,
  });
  const heart = new THREE.Group();
  const lobeGeo = new THREE.SphereGeometry(0.032, 20, 16);
  const lobeL = new THREE.Mesh(lobeGeo, heartMat);
  lobeL.position.set(-0.024, 0.02, 0);
  const lobeR = new THREE.Mesh(lobeGeo, heartMat);
  lobeR.position.set(0.024, 0.02, 0);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.07, 20), heartMat);
  tip.rotation.z = Math.PI;
  tip.position.set(0, -0.03, 0);
  tip.scale.z = 0.55;
  lobeL.scale.z = 0.6;
  lobeR.scale.z = 0.6;
  heart.add(lobeL, lobeR, tip);
  heart.position.set(0, 0.235, 0.01);
  heart.rotation.y = -0.5;
  heart.rotation.z = -0.12;
  g.add(heart);

  g.add(glowOrb(0.018, [2.6, 1.5, 1.0], 0.0, 0.31, 0.02));
  g.add(halo(ctx.glowTex, [0.95, 0.42, 0.3], 0.24, 0.0, 0.26, 0.02, 0.36));

  return g;
}
