import * as THREE from 'three';

/**
 * A tiny procedural "photo studio" rendered to a PMREM cube map.
 * It gives the glass, brass and polished wood soft cabin-like reflections.
 */
export function createEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070504);

  const addPanel = (rgb, position, width, height) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.lookAt(0, 0.7, 0);
    envScene.add(mesh);
  };

  // Soft warm key, upper front-left.
  addPanel([5.2, 3.6, 2.2], [-4.5, 5.2, 4.8], 5.2, 4.2);
  // Cool early-morning window light, right.
  addPanel([1.4, 2.15, 4.4], [5.4, 3.2, -1.8], 3.2, 4.4);
  // Low ember glow from the fireplace, left.
  addPanel([3.2, 1.05, 0.32], [-5.2, 0.7, -1.2], 2.6, 2.0);
  // Long warm fairy-light strip overhead.
  addPanel([2.9, 1.8, 0.78], [0.2, 6.2, 1.6], 7.5, 0.65);
  // One small crisp glint panel for the glass and brass highlights.
  addPanel([6.4, 5.3, 4.0], [1.9, 2.8, 6.0], 0.7, 1.05);
  // Gentle warm bounce behind the viewer.
  addPanel([1.25, 0.92, 0.62], [-1.2, 2.2, 7.5], 5.2, 3.4);
  // Warm bounce from below.
  addPanel([0.36, 0.2, 0.11], [0, -3.4, 0.8], 10, 10);

  const renderTarget = pmrem.fromScene(envScene, 0.035, 0.1, 30);

  envScene.traverse((object) => {
    if (object.isMesh) {
      object.geometry.dispose();
      object.material.dispose();
    }
  });
  pmrem.dispose();

  return renderTarget.texture;
}
