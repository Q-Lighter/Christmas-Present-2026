import * as THREE from 'three';
import { snowPillowGeometry } from '../utils/geometry.js';
import { addMound, createFlame, createMiniPine, rbox, snowMat, std } from './common.js';

/**
 * PLACEHOLDER scene for Mum — fill this module with the finished
 * character scene later. For now it is a tiny candlelit snow vignette.
 */
export default {
  id: 'mum',
  label: 'Mum',
  placeholder: true,

  create() {
    const group = new THREE.Group();
    const snow = snowMat();
    addMound(group, snow, { w: 0.95, h: 0.28, d: 0.8, y: -0.55 });

    const waxMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7e7cd,
      roughness: 0.5,
      metalness: 0,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xfff1db),
      sheenRoughness: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.5,
      emissive: new THREE.Color(0xff8d45),
      emissiveIntensity: 0.17,
      envMapIntensity: 0.7
    });
    const brass = std(0xd0a45d, { metalness: 0.95, roughness: 0.28, envMapIntensity: 1.3 });
    const wickMat = std(0x1a110b, { roughness: 0.9 });

    const candleSpecs = [
      [-0.19, 0.085, 0.225, 0.046, 0.2],
      [-0.055, 0.0, 0.31, 0.052, 1.4],
      [0.085, 0.095, 0.17, 0.043, 2.6]
    ];

    const flames = [];

    candleSpecs.forEach(([x, z, height, radius, phase], index) => {
      const candle = new THREE.Group();
      candle.position.set(x, -0.425, z);

      const dish = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.55, radius * 1.7, 0.016, 20), brass);
      dish.position.y = 0.008;
      candle.add(dish);

      const wax = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius, height, 22, 4), waxMat);
      wax.position.y = 0.016 + height / 2;
      candle.add(wax);

      const crown = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.95, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), waxMat);
      crown.scale.y = 0.24;
      crown.position.y = 0.016 + height - 0.005;
      candle.add(crown);

      const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0075, 0.06, 6), wickMat);
      wick.position.y = 0.016 + height + 0.022;
      candle.add(wick);

      const flame = createFlame(0.78 + index * 0.05);
      flame.position.y = 0.016 + height + 0.03;
      flame.userData.phase = phase;
      flame.userData.baseScale = 0.78 + index * 0.05;
      candle.add(flame);
      flames.push(flame);

      group.add(candle);
    });

    const pine = createMiniPine(0.36, 0x214735);
    pine.position.set(0.295, -0.425, -0.03);
    group.add(pine);

    // Rose-gold baubles resting in the snow.
    const roseGold = new THREE.MeshStandardMaterial({
      color: 0xe3ad8d,
      metalness: 0.9,
      roughness: 0.2,
      envMapIntensity: 1.8
    });
    const baubleA = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), roseGold);
    baubleA.position.set(0.23, -0.375, 0.17);
    group.add(baubleA);
    const baubleB = new THREE.Mesh(new THREE.SphereGeometry(0.033, 18, 12), roseGold);
    baubleB.position.set(0.305, -0.382, 0.115);
    group.add(baubleB);

    // A little snow drift at the front.
    const drift = new THREE.Mesh(snowPillowGeometry(0.42, 0.07, 0.14, 2), snow);
    drift.position.set(-0.01, -0.402, 0.19);
    group.add(drift);

    function update(time) {
      for (const flame of flames) {
        const phase = flame.userData.phase;
        const t = time * 8.5 + phase * 2.2;
        const flick = 0.88 + 0.1 * Math.sin(t) + 0.06 * Math.sin(t * 2.3 + 0.6) + 0.04 * Math.sin(t * 3.7);
        const base = flame.userData.baseScale;
        flame.scale.set(base * (0.94 + 0.1 * flick), base * flick, base * (0.94 + 0.1 * flick));
        flame.position.x = 0.004 * Math.sin(t * 0.8 + phase);
        const { outer, inner } = flame.userData.baseColors;
        flame.userData.outerMat.color.setRGB(outer[0] * flick, outer[1] * flick, outer[2] * flick);
        flame.userData.innerMat.color.setRGB(inner[0] * flick, inner[1] * flick, inner[2] * flick);
      }
    }

    return { group, update };
  }
};
