import * as THREE from 'three';
import { addMound, createMiniPine, glowMat, rbox, snowMat, std } from './common.js';

/**
 * PLACEHOLDER scene for Harry — fill this module with the finished
 * character scene later. For now it is a tiny sled and winter star vignette.
 */
export default {
  id: 'harry',
  label: 'Harry',
  placeholder: true,

  create() {
    const group = new THREE.Group();
    const snow = snowMat();
    addMound(group, snow, { w: 0.97, h: 0.34, d: 0.8, y: -0.53 });

    const pine = createMiniPine(0.37, 0x1f4232);
    pine.position.set(-0.34, -0.425, -0.03);
    group.add(pine);

    /* ---------- Sled ---------- */
    const sled = new THREE.Group();
    sled.position.set(0.075, -0.325, 0.075);
    sled.rotation.set(0, -0.48, -0.13);

    const sledRed = new THREE.MeshPhysicalMaterial({
      color: 0xd42b36,
      roughness: 0.34,
      metalness: 0.22,
      clearcoat: 0.72,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1.05
    });
    const slatWood = std(0x9f5a2b, { roughness: 0.5, envMapIntensity: 0.72 });

    const runnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.135, 0.026, 0),
      new THREE.Vector3(-0.12, -0.018, 0),
      new THREE.Vector3(-0.06, -0.052, 0),
      new THREE.Vector3(0.08, -0.055, 0),
      new THREE.Vector3(0.165, -0.03, 0),
      new THREE.Vector3(0.208, 0.035, 0),
      new THREE.Vector3(0.22, 0.14, 0)
    ]);
    const runnerGeo = new THREE.TubeGeometry(runnerCurve, 32, 0.013, 8, false);

    for (const side of [-1, 1]) {
      const runner = new THREE.Mesh(runnerGeo, sledRed);
      runner.position.z = side * 0.098;
      sled.add(runner);

      // Uprights connecting runners to the seat.
      for (const ux of [-0.085, 0.085]) {
        const post = new THREE.Mesh(rbox(0.028, 0.12, 0.028, 0.01, 2), sledRed);
        post.position.set(ux, 0.018, side * 0.098);
        sled.add(post);
      }
    }

    for (const sz of [-0.098, 0, 0.098]) {
      const slat = new THREE.Mesh(rbox(0.235, 0.03, 0.088, 0.014, 3), slatWood);
      slat.position.set(-0.015, 0.082, sz);
      sled.add(slat);
    }

    // Cross braces.
    for (const ux of [-0.085, 0.085]) {
      const brace = new THREE.Mesh(rbox(0.03, 0.032, 0.23, 0.012, 2), sledRed);
      brace.position.set(ux, 0.032, 0);
      sled.add(brace);
    }

    // A coil of rope on the front for pulling.
    const rope = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.009, 8, 22),
      std(0xc9b08a, { roughness: 0.85 })
    );
    rope.position.set(0.225, 0.085, 0.0);
    rope.rotation.set(0.25, 0.15, 0.4);
    sled.add(rope);

    group.add(sled);

    /* ---------- Glowing winter star ---------- */
    const starShape = new THREE.Shape();
    const starPoints = 5;
    for (let i = 0; i < starPoints * 2; i++) {
      const a = (i / (starPoints * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 1 : 0.45;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
      curveSegments: 2
    });
    starGeo.center();
    const starMat = glowMat(1.0, 2.1, 3.25);
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(-0.205, 0.235, 0.03);
    star.scale.setScalar(0.09);
    group.add(star);

    function update(time) {
      const pulse = 0.86 + 0.14 * Math.sin(time * 2.3);
      star.rotation.y = 0.45 * Math.sin(time * 0.65);
      star.position.y = 0.235 + 0.022 * Math.sin(time * 1.1 + 0.4);
      star.scale.setScalar(0.09 * (0.96 + 0.06 * pulse));
      starMat.color.setRGB(1.0 * pulse, 2.1 * pulse, 3.25 * pulse);
    }

    return { group, update };
  }
};
