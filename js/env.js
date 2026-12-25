// Procedural HDR environment: cosy cabin probe (warm fire glow, cool window, dim ceiling).
import * as THREE from 'three';

export function buildEnvironment(renderer) {
  const envScene = new THREE.Scene();

  // gradient shell
  const shellGeo = new THREE.SphereGeometry(12, 32, 20);
  const pos = shellGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color().setRGB(0.05, 0.075, 0.14);
  const cMid = new THREE.Color().setRGB(0.13, 0.08, 0.05);
  const cBot = new THREE.Color().setRGB(0.025, 0.018, 0.012);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 12;
    if (y > 0) tmp.copy(cMid).lerp(cTop, Math.min(1, y * 1.6));
    else tmp.copy(cMid).lerp(cBot, Math.min(1, -y * 2.2));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  shellGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const shell = new THREE.Mesh(
    shellGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })
  );
  envScene.add(shell);

  // emissive panels: [position, scale, colour (HDR), lookAt origin]
  const panels = [
    { p: [-4.2, 0.6, -4.5], s: [2.6, 2.0, 1], c: [5.0, 1.9, 0.55] },   // fireplace glow
    { p: [4.6, 1.2, -4.2], s: [1.8, 2.2, 1], c: [0.75, 1.05, 1.9] },    // cool dawn window
    { p: [0.2, 5.6, 0.5], s: [4.5, 0.9, 1], c: [1.5, 1.05, 0.62] },     // warm overhead wash
    { p: [0.0, 1.4, 6.0], s: [4.0, 2.4, 1], c: [0.42, 0.32, 0.23] },    // soft front fill
    { p: [4.8, 0.4, 3.4], s: [1.2, 1.4, 1], c: [0.9, 0.6, 0.3] },       // low warm kicker (right)
  ];
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  for (const { p, s, c } of panels) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c[0], c[1], c[2]), side: THREE.DoubleSide });
    mat.color.multiplyScalar(3.2);
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.set(p[0], p[1], p[2]);
    mesh.scale.set(s[0], s[1], s[2]);
    mesh.lookAt(0, 1, 0);
    envScene.add(mesh);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromScene(envScene, 0.035, 0.1, 50);
  pmrem.dispose();
  shellGeo.dispose();
  planeGeo.dispose();
  envScene.traverse((o) => {
    if (o.isMesh && o.material && o.material.dispose) o.material.dispose();
  });

  return target.texture;
}
