import * as THREE from 'three';

/**
 * A tiny procedural "photo studio" rendered to a PMREM cube map.
 * It gives the glass, brass and polished wood warm cabin-like reflections.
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

  // Big warm key softbox, upper front-left.
  addPanel([8.2, 5.6, 3.4], [-4.5, 5.2, 4.8], 5.2, 4.2);
  // Cool early-morning window light, right.
  addPanel([1.7, 2.6, 5.2], [5.4, 3.2, -1.8], 3.2, 4.4);
  // Low ember glow from the fireplace, left.
  addPanel([4.2, 1.35, 0.4], [-5.2, 0.7, -1.2], 2.6, 2.0);
  // Long warm fairy-light strip overhead.
  addPanel([4.4, 2.7, 1.15], [0.2, 6.2, 1.6], 7.5, 0.65);
  // A small crisp glint in front for the glass highlight.
  addPanel([9.0, 7.4, 5.4], [1.9, 2.8, 6.0], 0.9, 1.3);
  // Secondary tiny warm beads.
  addPanel([5.5, 3.0, 1.1], [-2.5, 2.4, 5.8], 0.35, 0.35);
  addPanel([4.8, 2.6, 1.0], [3.2, 4.5, 4.2], 0.3, 0.3);
  // Big soft warm panel behind the viewer, so front-facing brass glows.
  addPanel([1.85, 1.38, 0.92], [-1.2, 2.2, 7.5], 5.2, 3.4);
  // Warm bounce from below.
  addPanel([0.42, 0.24, 0.13], [0, -3.4, 0.8], 10, 10);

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
