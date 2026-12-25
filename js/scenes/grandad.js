// Grandad: placeholder scene (fill in later).
import * as THREE from 'three';
import { snowHill, block, glowOrb, halo } from './helpers.js';

export default function createGrandad(ctx) {
  const g = new THREE.Group();
  g.name = 'scene-grandad';

  g.add(snowHill({ radius: 0.26, height: 0.075 }));

  // a little wing-back armchair with a glowing reading lamp
  const chair = new THREE.Group();
  const leather = 0x3d5a44;
  const seat = block(0.17, 0.06, 0.15, leather, { roughness: 0.55 });
  seat.position.set(0, 0.085, 0.01);
  const back = block(0.17, 0.2, 0.05, leather, { roughness: 0.55 });
  back.position.set(0, 0.185, -0.065);
  const armL = block(0.045, 0.11, 0.15, leather, { roughness: 0.55 });
  armL.position.set(-0.085, 0.13, 0.01);
  const armR = armL.clone();
  armR.position.x = 0.085;
  chair.add(seat, back, armL, armR);
  chair.position.set(-0.045, 0.01, 0.0);
  chair.rotation.y = 0.35;
  g.add(chair);

  // lamp
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.008, 0.13, 8),
    new THREE.MeshStandardMaterial({ color: 0x7a5a2c, roughness: 0.4, metalness: 0.8 })
  );
  post.position.set(0.115, 0.115, 0.02);
  g.add(post);
  g.add(glowOrb(0.03, [2.4, 1.6, 0.7], 0.115, 0.2, 0.02));
  g.add(halo(ctx.glowTex, [0.9, 0.55, 0.22], 0.28, 0.115, 0.2, 0.02, 0.4));

  return g;
}
