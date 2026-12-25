import * as THREE from 'three';
import { snowPillowGeometry } from '../utils/geometry.js';
import { addMound, glowMat, rbox, snowMat, std } from './common.js';

/**
 * PLACEHOLDER scene for Grandad — fill this module with the finished
 * character scene later. For now it is a tiny fireside armchair vignette.
 */
export default {
  id: 'grandad',
  label: 'Grandad',
  placeholder: true,

  create() {
    const group = new THREE.Group();
    const snow = snowMat();
    addMound(group, snow, { w: 0.95, h: 0.28, d: 0.8, y: -0.55 });

    /* ---------- Cosy armchair ---------- */
    const chair = new THREE.Group();
    chair.position.set(0.04, -0.42, -0.04);

    const velvet = new THREE.MeshPhysicalMaterial({
      color: 0x2f6b52,
      roughness: 0.8,
      metalness: 0,
      sheen: 1,
      sheenColor: new THREE.Color(0xb6dcc2),
      sheenRoughness: 0.5,
      envMapIntensity: 0.8
    });
    const darkWood = std(0x4f2c17, { roughness: 0.5, envMapIntensity: 0.7 });
    const linen = std(0xf0dfc0, { roughness: 0.88, envMapIntensity: 0.8 });

    const seat = new THREE.Mesh(snowPillowGeometry(0.42, 0.17, 0.4, 2), velvet);
    seat.position.set(0, 0.18, 0.05);
    chair.add(seat);

    const back = new THREE.Mesh(snowPillowGeometry(0.45, 0.5, 0.16, 2), velvet);
    back.position.set(0, 0.44, -0.145);
    back.rotation.x = -0.12;
    chair.add(back);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(snowPillowGeometry(0.13, 0.24, 0.42, 2), velvet);
      arm.position.set(side * 0.23, 0.31, 0.015);
      chair.add(arm);

      // Rolled arm fronts.
      const roll = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), velvet);
      roll.scale.set(0.95, 1, 1.05);
      roll.position.set(side * 0.23, 0.31, 0.215);
      chair.add(roll);

      for (const front of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.016, 0.12, 8), darkWood);
        leg.position.set(side * 0.18, 0.055, front * 0.15);
        chair.add(leg);
      }
    }

    const cushion = new THREE.Mesh(snowPillowGeometry(0.19, 0.13, 0.075, 2), linen);
    cushion.position.set(0.035, 0.32, 0.03);
    cushion.rotation.set(-0.28, 0.15, 0.14);
    chair.add(cushion);

    // Snow dusting the top of the chair back.
    const backSnow = new THREE.Mesh(snowPillowGeometry(0.3, 0.07, 0.13, 2), snow);
    backSnow.position.set(-0.015, 0.685, -0.12);
    backSnow.rotation.x = -0.12;
    chair.add(backSnow);

    group.add(chair);

    /* ---------- Warm lantern ---------- */
    const lantern = new THREE.Group();
    lantern.position.set(-0.315, -0.435, 0.17);
    const brass = std(0xc99b55, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.2 });

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.026, 18), brass);
    foot.position.y = 0.013;
    lantern.add(foot);

    const orbMat = glowMat(2.85, 1.38, 0.48);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 14), orbMat);
    orb.position.y = 0.118;
    lantern.add(orb);

    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.012, 8, 28), brass);
    cage.rotation.x = Math.PI / 2;
    cage.position.y = 0.118;
    lantern.add(cage);
    const cage2 = new THREE.Mesh(new THREE.TorusGeometry(0.073, 0.009, 8, 28), brass);
    cage2.position.y = 0.118;
    lantern.add(cage2);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.065, 20), brass);
    cap.position.y = 0.205;
    lantern.add(cap);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.009, 8, 20, Math.PI), brass);
    handle.position.y = 0.245;
    lantern.add(handle);

    group.add(lantern);

    /* ---------- Books by the chair ---------- */
    const bookA = new THREE.Mesh(rbox(0.17, 0.034, 0.12, 0.014, 2), std(0x7c2a2f, { roughness: 0.65 }));
    bookA.position.set(0.25, -0.365, 0.19);
    bookA.rotation.y = 0.35;
    group.add(bookA);
    const bookB = new THREE.Mesh(rbox(0.155, 0.03, 0.11, 0.014, 2), std(0x223b30, { roughness: 0.72 }));
    bookB.position.set(0.245, -0.333, 0.185);
    bookB.rotation.y = 0.12;
    group.add(bookB);

    function update(time) {
      const pulse = 1 + 0.06 * Math.sin(time * 2.2) + 0.025 * Math.sin(time * 5.1 + 0.7);
      orb.scale.setScalar(pulse);
      orbMat.color.setRGB(2.85 * pulse, 1.38 * pulse, 0.48 * pulse);
    }

    return { group, update };
  }
};
