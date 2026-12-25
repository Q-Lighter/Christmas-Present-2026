import * as THREE from 'three';

/**
 * A small set of practical lights: one static-shadow warm key, a cool dawn
 * rim, the fire, the two table candles and the cool light inside the globe.
 * The mantel light is only needed while the room is baked.
 */
export function createLighting(scene, quality = {}) {
  const mobile = Boolean(quality.mobile);

  const hemi = new THREE.HemisphereLight(0x9eb1d4, 0x2a1710, 0.34);
  scene.add(hemi);

  const key = new THREE.SpotLight(0xffe2c9, 158, 0, 0.58, 0.94, 2.0);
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

  const dawn = new THREE.SpotLight(0xa9c5ff, 46, 0, 0.64, 1.0, 2.0);
  dawn.position.set(2.25, 4.6, -5.7);
  dawn.target.position.set(-0.25, 1.55, 1.1);
  scene.add(dawn);
  scene.add(dawn.target);

  const fire = new THREE.PointLight(0xff8640, 19, 12, 2);
  fire.position.set(-1.33, 0.92, -6.45);
  scene.add(fire);

  const mantel = new THREE.PointLight(0xffb36d, 5.5, 8, 2);
  mantel.position.set(0.15, 3.42, -6.25);
  scene.add(mantel);

  const candleL = new THREE.PointLight(0xffaa5c, 1.15, 3.8, 2);
  candleL.position.set(-1.48, 1.14, 1.5);
  scene.add(candleL);

  const candleR = new THREE.PointLight(0xffaa5c, 0.8, 3.2, 2);
  candleR.position.set(1.48, 0.86, 2.0);
  // Phones skip the weaker right-hand candle light; its flame and baked
  // contact shadow still show.
  if (!mobile) scene.add(candleR);

  // Cool light inside the snowglobe, placed by the snowglobe controller.
  const globe = new THREE.PointLight(0xbfd9ff, 1.5, 5.2, 2);
  globe.position.set(0, 1.68, 0.48);
  scene.add(globe);

  const bases = {
    key: 158,
    dawn: 46,
    fire: 19,
    mantel: 5.5,
    candleL: 1.15,
    candleR: 0.8
  };

  return {
    hemi,
    key,
    dawn,
    fire,
    mantel,
    candleL,
    candleR,
    globe,
    bases,
    update(time) {
      // Slow, faint fireplace breathing with small flame jitter.
      const f =
        0.84 +
        0.08 * Math.sin(time * 7.3) +
        0.05 * Math.sin(time * 12.9 + 1.7) +
        0.03 * Math.sin(time * 21.1 + 0.4);
      fire.intensity = bases.fire * f;

      // Garland fairy lights breathe a little.
      mantel.intensity = bases.mantel * (0.95 + 0.05 * Math.sin(time * 1.6 + 0.5));

      // Candles have their own quick, small flutter.
      candleL.intensity = bases.candleL * (0.86 + 0.09 * Math.sin(time * 8.7 + 0.3) + 0.05 * Math.sin(time * 16.1 + 2.0));
      candleR.intensity = bases.candleR * (0.86 + 0.09 * Math.sin(time * 9.6 + 1.8) + 0.05 * Math.sin(time * 17.7 + 0.6));
    }
  };
}
