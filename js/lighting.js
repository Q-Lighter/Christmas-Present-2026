import * as THREE from 'three';

/**
 * Night-time practical lights. The room is dark: a dim fireplace, a faint
 * mantel glow and a low cool rim, while the light inside the snowglobe is the
 * main source. The globe point light is switched up for the room bake so the
 * cabin visibly catches its glow.
 */
export function createLighting(scene, quality = {}) {
  const mobile = Boolean(quality.mobile);

  const hemi = new THREE.HemisphereLight(0x7f93bb, 0x1a0f0a, 0.09);
  scene.add(hemi);

  // Soft, cool night key: just enough to shape the table and letter.
  const key = new THREE.SpotLight(0xcfdcff, 24, 0, 0.6, 0.94, 2.0);
  key.position.set(-3.2, 6.2, 6.6);
  key.target.position.set(0.1, 0.72, 0.85);
  key.castShadow = true;
  const shadowSize = mobile ? 768 : 1536;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 26;
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 2.4;
  scene.add(key);
  scene.add(key.target);

  // Faint moonlit rim from the window behind.
  const dawn = new THREE.SpotLight(0x9db8ff, 7, 0, 0.64, 1.0, 2.0);
  dawn.position.set(2.25, 4.6, -5.7);
  dawn.target.position.set(-0.25, 1.55, 1.1);
  scene.add(dawn);
  scene.add(dawn.target);

  // The hearth is dark embers now, not the room's main light.
  const fire = new THREE.PointLight(0xff8640, 6.2, 11, 2);
  fire.position.set(-1.33, 0.92, -6.45);
  scene.add(fire);

  const mantel = new THREE.PointLight(0xffb36d, 1.1, 7, 2);
  mantel.position.set(0.15, 3.42, -6.25);
  scene.add(mantel);

  // Main light: a warm glow from inside the snowglobe. Placed by the
  // snowglobe controller around the glass centre.
  const globe = new THREE.PointLight(0xffd9ae, 10, 11, 2);
  globe.position.set(0, 1.70, 0.52);
  scene.add(globe);

  const bases = {
    key: 24,
    dawn: 7,
    fire: 6.2,
    mantel: 1.1,
    globe: 10
  };

  return {
    hemi,
    key,
    dawn,
    fire,
    mantel,
    globe,
    bases,
    update(time) {
      // Slow fireplace breathing with small ember jitter.
      const f =
        0.84 +
        0.08 * Math.sin(time * 7.3) +
        0.05 * Math.sin(time * 12.9 + 1.7) +
        0.03 * Math.sin(time * 21.1 + 0.4);
      fire.intensity = bases.fire * f;

      // Garland fairy lights breathe a little.
      mantel.intensity = bases.mantel * (0.95 + 0.05 * Math.sin(time * 1.6 + 0.5));
    }
  };
}
