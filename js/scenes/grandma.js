import * as THREE from 'three';
import { snowPillowGeometry } from '../utils/geometry.js';
import { addMound, createMiniPine, glowMat, rbox, snowMat, std } from './common.js';

/**
 * PLACEHOLDER scene for Grandma — fill this module with the finished
 * character scene later. For now it is a tiny snow-covered cottage vignette.
 */
export default {
  id: 'grandma',
  label: 'Grandma',
  placeholder: true,

  create() {
    const group = new THREE.Group();
    const snow = snowMat();
    addMound(group, snow, { w: 0.95, h: 0.28, d: 0.8, y: -0.55 });

    const house = new THREE.Group();
    house.position.set(0.035, -0.44, -0.02);

    const plasterMat = std(0xecd9b9, { roughness: 0.9, envMapIntensity: 0.68 });
    const roofMat = std(0x7c2826, { roughness: 0.7, envMapIntensity: 0.62 });
    const woodMat = std(0x5a331b, { roughness: 0.6 });
    const brickMat = std(0x7b4a36, { roughness: 0.88 });

    const walls = new THREE.Mesh(rbox(0.46, 0.3, 0.3, 0.05, 4), plasterMat);
    walls.position.y = 0.15;
    house.add(walls);

    // Gable ends behind the roof.
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.23, 0);
    gableShape.lineTo(0.23, 0);
    gableShape.lineTo(0, 0.2);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.29, bevelEnabled: false });
    gableGeo.translate(0, 0, -0.145);
    const gable = new THREE.Mesh(gableGeo, plasterMat);
    gable.position.y = 0.3;
    house.add(gable);

    for (const side of [-1, 1]) {
      const slab = new THREE.Mesh(rbox(0.32, 0.062, 0.37, 0.022, 3), roofMat);
      slab.position.set(side * 0.112, 0.36, 0);
      slab.rotation.z = -side * 0.66;
      house.add(slab);
    }

    // Thick, soft, subdivided snow on the roof.
    const roofSnow = new THREE.Mesh(snowPillowGeometry(0.43, 0.09, 0.4, 2), snow);
    roofSnow.position.set(0, 0.465, 0);
    house.add(roofSnow);
    const roofSnowB = new THREE.Mesh(snowPillowGeometry(0.2, 0.07, 0.36, 2), snow);
    roofSnowB.position.set(-0.085, 0.43, 0.02);
    roofSnowB.rotation.z = 0.32;
    house.add(roofSnowB);

    // Chimney with a snow cap.
    const chimney = new THREE.Mesh(rbox(0.078, 0.24, 0.078, 0.018, 3), brickMat);
    chimney.position.set(-0.135, 0.5, -0.085);
    house.add(chimney);
    const chimneySnow = new THREE.Mesh(snowPillowGeometry(0.115, 0.05, 0.11, 2), snow);
    chimneySnow.position.set(-0.135, 0.63, -0.085);
    house.add(chimneySnow);

    // Door and a tiny wreath.
    const door = new THREE.Mesh(rbox(0.088, 0.17, 0.032, 0.014, 3), woodMat);
    door.position.set(-0.095, 0.088, 0.156);
    house.add(door);
    const doorWreath = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.012, 8, 20), std(0x1b3d2a, { roughness: 0.9 }));
    doorWreath.position.set(-0.095, 0.135, 0.177);
    house.add(doorWreath);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), std(0xd2a553, { metalness: 0.95, roughness: 0.25 }));
    knob.position.set(-0.064, 0.084, 0.176);
    house.add(knob);

    // Warm glowing windows.
    const windowMats = [];
    for (const wx of [0.032, 0.142]) {
      const frame = new THREE.Mesh(rbox(0.09, 0.108, 0.024, 0.012, 2), woodMat);
      frame.position.set(wx, 0.17, 0.153);
      house.add(frame);

      const glow = glowMat(2.75, 1.5, 0.55);
      windowMats.push(glow);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.08), glow);
      pane.position.set(wx, 0.17, 0.1665);
      house.add(pane);

      const muntinV = new THREE.Mesh(rbox(0.009, 0.082, 0.008, 0.003, 1), woodMat);
      muntinV.position.set(wx, 0.17, 0.169);
      house.add(muntinV);
      const muntinH = new THREE.Mesh(rbox(0.064, 0.009, 0.008, 0.003, 1), woodMat);
      muntinH.position.set(wx, 0.17, 0.169);
      house.add(muntinH);
    }

    // Snow drift against the front wall.
    const drift = new THREE.Mesh(snowPillowGeometry(0.36, 0.09, 0.15, 2), snow);
    drift.position.set(0.045, 0.0, 0.155);
    house.add(drift);

    group.add(house);

    const pine = createMiniPine(0.34, 0x214735);
    pine.position.set(-0.35, -0.425, 0.04);
    group.add(pine);

    function update(time) {
      windowMats.forEach((mat, i) => {
        const f = 0.9 + 0.08 * Math.sin(time * 2.1 + i * 1.7) + 0.035 * Math.sin(time * 6.3 + i * 2.2);
        mat.color.setRGB(2.75 * f, 1.5 * f, 0.55 * f);
      });
    }

    return { group, update };
  }
};
