// Small shared building blocks for the snowglobe scenes.
// Everything must fit inside the globe: keep |x|, |z| under 0.27 and height under 0.36.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Soft snow mound that hides the scene base. */
export function snowHill({ radius = 0.26, height = 0.075, color = 0xe9f0ff } = {}) {
  const geo = new THREE.SphereGeometry(radius, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.92, metalness: 0, emissive: 0x2a3a5e, emissiveIntensity: 0.16,
  });
  const m = new THREE.Mesh(geo, mat);
  m.scale.y = height / radius;
  m.receiveShadow = false;
  return m;
}

/** Soft beveled block. */
export function block(w, h, d, color, opts = {}) {
  const geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * (opts.bevel ?? 0.18));
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: opts.roughness ?? 0.6, metalness: opts.metalness ?? 0.0,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 0.0,
  });
  return new THREE.Mesh(geo, mat);
}

/** Small glowing orb (emissive, picked up by bloom). */
export function glowOrb(radius, rgb, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0x000000, roughness: 0.4, metalness: 0,
      emissive: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]), emissiveIntensity: 1.0,
    })
  );
  m.position.set(x, y, z);
  return m;
}

/** Warm halo sprite around a light source. */
export function halo(map, rgb, scale, x = 0, y = 0, z = 0, opacity = 0.6) {
  const mat = new THREE.SpriteMaterial({
    map, color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity,
  });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(scale, scale, 1);
  s.renderOrder = 12;
  return s;
}
